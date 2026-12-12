use crate::models::{AppState, AuthCookies, AuthStatusEvent};
use crate::storage::{delete_persisted_session, save_persisted_session};
use futures_util::{SinkExt, StreamExt};
use serde::Deserialize;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::net::TcpListener;
use std::path::PathBuf;
use std::process::{Child, Command};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter, Manager};
use tokio_tungstenite::{connect_async, tungstenite::Message};

const GC_LOGIN_ENTRY_URL: &str = "https://gamersclub.com.br/auth?redirect=/lobby";

static ACTIVE_CDP_PORT: Mutex<Option<u16>> = Mutex::new(None);

#[derive(Debug, Deserialize)]
struct CdpVersion {
    #[serde(rename = "User-Agent")]
    user_agent: Option<String>,
    #[serde(rename = "webSocketDebuggerUrl")]
    ws_url: Option<String>,
}

#[derive(Debug, Deserialize)]
struct CdpTarget {
    #[serde(rename = "type")]
    target_type: Option<String>,
    url: Option<String>,
    #[serde(rename = "webSocketDebuggerUrl")]
    ws_url: Option<String>,
}

#[derive(Debug, Deserialize)]
struct CdpCookie {
    name: String,
    value: String,
    domain: String,
}

fn emit_status(app: &AppHandle, stage: &str, message: impl Into<String>, url: Option<String>) {
    let _ = app.emit(
        "auth:status",
        AuthStatusEvent {
            stage: stage.to_string(),
            message: message.into(),
            url,
        },
    );
}

fn find_free_port() -> Result<u16, String> {
    let listener =
        TcpListener::bind("127.0.0.1:0").map_err(|e| format!("Falha ao alocar porta: {e}"))?;
    let port = listener
        .local_addr()
        .map_err(|e| format!("Falha ao ler porta local: {e}"))?
        .port();
    Ok(port)
}

fn find_chromium_binary() -> Option<PathBuf> {
    #[cfg(target_os = "linux")]
    let candidates = [
        "/usr/bin/google-chrome-stable",
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        "/usr/bin/brave-browser",
        "/usr/bin/microsoft-edge",
        "/snap/bin/chromium",
    ];

    #[cfg(target_os = "macos")]
    let candidates = [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
    ];

    #[cfg(target_os = "windows")]
    let candidates = [
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
        r"C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe",
    ];

    candidates
        .iter()
        .map(PathBuf::from)
        .find(|p| p.exists())
}

async fn cdp_send(ws_url: &str, method: &str, params: Value) -> Result<Value, String> {
    let (mut ws, _) = connect_async(ws_url)
        .await
        .map_err(|e| format!("Erro ao conectar CDP WebSocket: {e}"))?;

    let req = json!({
        "id": 1,
        "method": method,
        "params": params
    });

    ws.send(Message::Text(req.to_string()))
        .await
        .map_err(|e| format!("Erro ao enviar comando CDP {method}: {e}"))?;

    while let Some(msg) = ws.next().await {
        let msg = msg.map_err(|e| format!("Erro ao ler resposta CDP: {e}"))?;
        if let Message::Text(text) = msg {
            if let Ok(parsed) = serde_json::from_str::<Value>(&text) {
                if parsed.get("id").and_then(|v| v.as_u64()) == Some(1) {
                    if let Some(err) = parsed.get("error") {
                        return Err(format!("Erro CDP {method}: {err}"));
                    }
                    return Ok(parsed.get("result").cloned().unwrap_or(Value::Null));
                }
            }
        }
    }

    Err(format!("Conexão CDP encerrada antes da resposta de {method}"))
}

pub async fn fetch_cdp_cookies(port: u16) -> Result<(AuthCookies, Option<String>, Option<String>), String> {
    let client = reqwest::Client::new();

    let version: CdpVersion = client
        .get(format!("http://127.0.0.1:{port}/json/version"))
        .send()
        .await
        .map_err(|e| format!("CDP /json/version indisponível: {e}"))?
        .json()
        .await
        .map_err(|e| format!("Erro ao ler /json/version: {e}"))?;

    let targets: Vec<CdpTarget> = client
        .get(format!("http://127.0.0.1:{port}/json/list"))
        .send()
        .await
        .map_err(|e| format!("CDP /json/list indisponível: {e}"))?
        .json()
        .await
        .map_err(|e| format!("Erro ao ler /json/list: {e}"))?;

    let page_target = targets
        .into_iter()
        .find(|t| t.target_type.as_deref() == Some("page"));

    let current_url = page_target.as_ref().and_then(|t| t.url.clone());
    let page_ws = page_target
        .as_ref()
        .and_then(|t| t.ws_url.clone())
        .or(version.ws_url);

    let ws_url = page_ws.ok_or_else(|| "Nenhum webSocketDebuggerUrl encontrado".to_string())?;
    let result = cdp_send(&ws_url, "Network.getAllCookies", json!({})).await?;

    let raw_cookies: Vec<CdpCookie> = serde_json::from_value(
        result.get("cookies").cloned().unwrap_or_else(|| json!([])),
    )
    .map_err(|e| format!("Erro ao decodificar cookies CDP: {e}"))?;

    let mut cookie_map: HashMap<String, String> = HashMap::new();
    let mut gclubsess = None;
    let mut ory_kratos_session = None;
    let mut cf_clearance = None;

    for c in raw_cookies {
        let domain = c.domain.trim_start_matches('.');
        let is_gc_br = domain == "gamersclub.com.br" || domain.ends_with(".gamersclub.com.br");
        let is_gc_gg = domain == "gamersclub.gg" || domain.ends_with(".gamersclub.gg");
        if !is_gc_br && !is_gc_gg {
            continue;
        }

        if c.name == "gclubsess" && is_gc_br && !c.value.is_empty() {
            gclubsess = Some(c.value.clone());
        } else if c.name == "ory_kratos_session" && !c.value.is_empty() {
            ory_kratos_session = Some(c.value.clone());
        } else if c.name == "cf_clearance" && is_gc_br && !c.value.is_empty() {
            cf_clearance = Some(c.value.clone());
        }

        if is_gc_br {
            cookie_map.insert(c.name, c.value);
        }
    }

    let cookie_header = cookie_map
        .into_iter()
        .map(|(k, v)| format!("{k}={v}"))
        .collect::<Vec<_>>()
        .join("; ");

    Ok((
        AuthCookies {
            cookie_header,
            gclubsess,
            ory_kratos_session,
            cf_clearance,
            user_agent: version.user_agent,
        },
        current_url,
        page_target.and_then(|t| t.ws_url),
    ))
}

pub async fn sync_active_cdp_cookies(app: &AppHandle) -> Result<AuthCookies, String> {
    let port = ACTIVE_CDP_PORT
        .lock()
        .map_err(|_| "Erro de lock CDP".to_string())?
        .ok_or_else(|| "Nenhuma sessão de navegador de login ativa no momento.".to_string())?;

    let (cookies, _, _) = fetch_cdp_cookies(port).await?;
    if cookies.gclubsess.is_none() && cookies.ory_kratos_session.is_none() {
        return Err("Cookies gclubsess / ory_kratos_session ainda não encontrados.".to_string());
    }

    if let Some(state) = app.try_state::<AppState>() {
        if let Ok(mut guard) = state.auth.lock() {
            *guard = Some(cookies.clone());
        }
    }

    Ok(cookies)
}

pub async fn clear_gamersclub_cookies(app: &AppHandle) -> Result<usize, String> {
    // Limpa a sessão em memória e o arquivo persistido
    if let Some(state) = app.try_state::<AppState>() {
        if let Ok(mut guard) = state.auth.lock() {
            *guard = None;
        }
        if let Ok(mut guard) = state.cached_profile.lock() {
            *guard = None;
        }
    }
    let _ = delete_persisted_session(app);

    // Se já houver um Chrome aberto pelo launcher, limpa via CDP Network.clearBrowserCookies
    let active_port = ACTIVE_CDP_PORT
        .lock()
        .map_err(|_| "Erro de lock CDP".to_string())?
        .as_ref()
        .copied();

    if let Some(port) = active_port {
        return clear_all_cookies_via_cdp(port).await;
    }

    // Remove o diretório de perfil do Chrome por completo (limpa todos os cookies, storage e sessões)
    let profile_dir = app
        .path()
        .app_local_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("gchub-launcher"))
        .join("chrome-login-profile");

    if profile_dir.exists() {
        std::fs::remove_dir_all(&profile_dir)
            .map_err(|e| format!("Falha ao remover perfil do Chrome: {e}"))?;
        return Ok(1);
    }

    Ok(0)
}

async fn clear_all_cookies_via_cdp(port: u16) -> Result<usize, String> {
    let client = reqwest::Client::new();
    let targets: Vec<CdpTarget> = client
        .get(format!("http://127.0.0.1:{port}/json/list"))
        .send()
        .await
        .map_err(|e| format!("CDP /json/list indisponível: {e}"))?
        .json()
        .await
        .map_err(|e| format!("Erro ao ler /json/list: {e}"))?;

    let ws_url = targets
        .into_iter()
        .find(|t| t.target_type.as_deref() == Some("page"))
        .and_then(|t| t.ws_url)
        .ok_or_else(|| "Nenhum target de página disponível no CDP.".to_string())?;

    let res = cdp_send(&ws_url, "Network.getAllCookies", json!({})).await?;
    let count = res
        .get("cookies")
        .and_then(|v| v.as_array())
        .map(|a| a.len())
        .unwrap_or(0);

    cdp_send(&ws_url, "Network.clearBrowserCookies", json!({})).await?;
    Ok(count)
}

fn spawn_chrome_app(app: &AppHandle, port: u16) -> Result<Child, String> {
    let browser = find_chromium_binary().ok_or_else(|| {
        "Nenhum navegador Chromium/Chrome encontrado no sistema para login sem bloqueio do Cloudflare.".to_string()
    })?;

    let profile_dir = app
        .path()
        .app_local_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("gchub-launcher"))
        .join("chrome-login-profile");

    std::fs::create_dir_all(&profile_dir)
        .map_err(|e| format!("Falha ao criar diretório de perfil do Chrome: {e}"))?;

    Command::new(browser)
        .arg(format!("--app={GC_LOGIN_ENTRY_URL}"))
        .arg(format!("--remote-debugging-port={port}"))
        .arg(format!("--user-data-dir={}", profile_dir.display()))
        .arg("--no-first-run")
        .arg("--no-default-browser-check")
        .arg("--window-size=1024,760")
        .spawn()
        .map_err(|e| format!("Falha ao abrir Google Chrome/Chromium: {e}"))
}

pub fn open_steam_login_window(app: AppHandle) -> Result<(), String> {
    if let Ok(guard) = ACTIVE_CDP_PORT.lock() {
        if guard.is_some() {
            emit_status(
                &app,
                "window_focused",
                "Janela do Chrome já está aberta. Conclua o login via Steam.",
                None,
            );
            return Ok(());
        }
    }

    let port = find_free_port()?;
    let mut child = spawn_chrome_app(&app, port)?;

    if let Ok(mut guard) = ACTIVE_CDP_PORT.lock() {
        *guard = Some(port);
    }

    emit_status(
        &app,
        "opening_browser",
        "Abrindo Google Chrome em gamersclub.com.br/auth?redirect=/lobby...",
        Some(GC_LOGIN_ENTRY_URL.to_string()),
    );

    tauri::async_runtime::spawn(async move {
        let mut last_url = String::new();
        let mut saw_auth_flow = false;

        loop {
            tokio::time::sleep(Duration::from_millis(300)).await;

            if let Ok(Some(_)) = child.try_wait() {
                emit_status(
                    &app,
                    "closed",
                    "Janela de login fechada antes da conclusão.",
                    None,
                );
                break;
            }

            let Ok((cookies, maybe_url, _)) = fetch_cdp_cookies(port).await else {
                continue;
            };

            let current_url = maybe_url.unwrap_or_default();
            if current_url.contains("gcid.gamersclub.gg")
                || current_url.contains("steamcommunity.com")
                || current_url.contains("steam-oidcp.gamersclub.gg")
                || current_url.contains("gamersclub.com.br/auth/gcidCallback")
            {
                saw_auth_flow = true;
            }

            if !current_url.is_empty() && current_url != last_url {
                last_url = current_url.clone();
                if current_url.contains("steamcommunity.com") {
                    emit_status(
                        &app,
                        "steam_openid",
                        "Na Steam: faça login e clique em 'Iniciar sessão'.",
                        Some(current_url.clone()),
                    );
                } else if current_url.contains("steam-oidcp.gamersclub.gg") {
                    emit_status(
                        &app,
                        "oidc_proxy",
                        "Validando retorno OpenID no proxy OIDC...",
                        Some(current_url.clone()),
                    );
                } else if current_url.contains("gcid.gamersclub.gg") {
                    emit_status(
                        &app,
                        "gcid_kratos",
                        "Autenticando no GCID (Kratos/Hydra)...",
                        Some(current_url.clone()),
                    );
                } else if current_url.contains("gamersclub.com.br/auth/gcidCallback") {
                    emit_status(
                        &app,
                        "gc_callback",
                        "Trocando código OAuth2 em /auth/gcidCallback...",
                        Some(current_url.clone()),
                    );
                } else if current_url.contains("gamersclub.com.br") {
                    emit_status(
                        &app,
                        "gc_home",
                        "Retornando para gamersclub.com.br...",
                        Some(current_url.clone()),
                    );
                }
            }

            // Conclui quando já passou pelo fluxo de auth (ou já tem ory_kratos_session)
            // e retornou para gamersclub.com.br fora das rotas /auth* com gclubsess válido.
            let is_on_gc_destination =
                current_url.contains("gamersclub.com.br") && !current_url.contains("/auth");

            if is_on_gc_destination
                && cookies.gclubsess.is_some()
                && (saw_auth_flow || cookies.ory_kratos_session.is_some())
            {
                if let Some(state) = app.try_state::<AppState>() {
                    if let Ok(mut guard) = state.auth.lock() {
                        *guard = Some(cookies.clone());
                    }
                    let cached = state
                        .cached_profile
                        .lock()
                        .ok()
                        .and_then(|g| g.clone());
                    let _ = save_persisted_session(&app, &cookies, cached.as_ref());
                }

                emit_status(
                    &app,
                    "authenticated",
                    "Login concluído! Cookies autenticados capturados.",
                    Some(current_url),
                );
                let _ = app.emit("auth:success", cookies);
                let _ = child.kill();
                let _ = child.wait();
                break;
            }
        }

        if let Ok(mut guard) = ACTIVE_CDP_PORT.lock() {
            *guard = None;
        }
    });

    Ok(())
}
