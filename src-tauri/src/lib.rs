mod auth;
mod gc_api;
mod models;

use auth::{clear_gamersclub_cookies, open_steam_login_window, sync_active_cdp_cookies};
use gc_api::{fetch_full_player_profile, fetch_player_card, fetch_ranked_eligibility};
use models::{AppState, AuthCookies, PlayerProfileBundle, RankedEligibilityResponse};
use serde_json::Value;
use tauri::{AppHandle, Emitter, State};

#[tauri::command]
fn start_steam_login(app: AppHandle) -> Result<(), String> {
    open_steam_login_window(app)
}

#[tauri::command]
async fn sync_login_window_cookies(app: AppHandle) -> Result<AuthCookies, String> {
    let cookies = sync_active_cdp_cookies(&app).await?;
    if cookies.gclubsess.is_some() {
        let _ = app.emit("auth:success", cookies.clone());
    }
    Ok(cookies)
}

#[tauri::command]
fn get_session_cookies(state: State<'_, AppState>) -> Result<Option<AuthCookies>, String> {
    let guard = state
        .auth
        .lock()
        .map_err(|_| "Falha ao acessar estado da sessão".to_string())?;
    Ok(guard.clone())
}

#[tauri::command]
fn set_manual_cookies(
    cookie_header: String,
    state: State<'_, AppState>,
) -> Result<AuthCookies, String> {
    let trimmed = cookie_header.trim().to_string();
    if trimmed.is_empty() {
        return Err("Cookie header não pode ser vazio.".to_string());
    }

    let cookies = AuthCookies {
        cookie_header: trimmed,
        gclubsess: None,
        ory_kratos_session: None,
        cf_clearance: None,
        user_agent: None,
    };

    let mut guard = state
        .auth
        .lock()
        .map_err(|_| "Falha ao acessar estado da sessão".to_string())?;
    *guard = Some(cookies.clone());
    Ok(cookies)
}

#[tauri::command]
fn logout_session(state: State<'_, AppState>) -> Result<(), String> {
    let mut guard = state
        .auth
        .lock()
        .map_err(|_| "Falha ao limpar sessão".to_string())?;
    *guard = None;
    Ok(())
}

#[tauri::command]
async fn clear_gc_cookies(app: AppHandle) -> Result<usize, String> {
    clear_gamersclub_cookies(&app).await
}

#[tauri::command]
async fn get_ranked_eligibility(
    state: State<'_, AppState>,
) -> Result<RankedEligibilityResponse, String> {
    let cookies = {
        let guard = state
            .auth
            .lock()
            .map_err(|_| "Falha ao ler sessão".to_string())?;
        guard
            .clone()
            .ok_or_else(|| "Usuário não autenticado. Faça login com a Steam primeiro.".to_string())?
    };

    fetch_ranked_eligibility(&cookies).await
}

#[tauri::command]
async fn get_player_card(
    player_id: String,
    state: State<'_, AppState>,
) -> Result<Value, String> {
    let cookies = {
        let guard = state
            .auth
            .lock()
            .map_err(|_| "Falha ao ler sessão".to_string())?;
        guard
            .clone()
            .ok_or_else(|| "Usuário não autenticado. Faça login com a Steam primeiro.".to_string())?
    };

    fetch_player_card(&cookies, &player_id).await
}

#[tauri::command]
async fn fetch_player_profile(
    state: State<'_, AppState>,
) -> Result<PlayerProfileBundle, String> {
    let cookies = {
        let guard = state
            .auth
            .lock()
            .map_err(|_| "Falha ao ler sessão".to_string())?;
        guard
            .clone()
            .ok_or_else(|| "Usuário não autenticado. Faça login com a Steam primeiro.".to_string())?
    };

    fetch_full_player_profile(&cookies).await
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            start_steam_login,
            sync_login_window_cookies,
            get_session_cookies,
            set_manual_cookies,
            logout_session,
            clear_gc_cookies,
            get_ranked_eligibility,
            get_player_card,
            fetch_player_profile,
        ])
        .run(tauri::generate_context!())
        .expect("erro ao executar aplicação Tauri");
}
