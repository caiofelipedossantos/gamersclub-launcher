mod auth;
mod gc_api;
mod models;
mod storage;

use auth::{clear_gamersclub_cookies, open_steam_login_window, sync_active_cdp_cookies};
use gc_api::{
    fetch_box_history, fetch_box_history_by_month, fetch_full_player_profile, fetch_lobby_rooms,
    fetch_player_card, fetch_ranked_eligibility, fetch_websocket_token, join_lobby_room,
    search_players,
};
use models::{
    AppState, AuthCookies, PlayerProfileBundle, RankedEligibilityResponse, SearchPlayersRequest,
};
use serde_json::Value;
use storage::{
    delete_persisted_session, load_persisted_session, save_persisted_session, PersistedSession,
};
use tauri::{AppHandle, Emitter, Manager, State};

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
fn restore_session(state: State<'_, AppState>) -> Result<Option<PersistedSession>, String> {
    let auth = state
        .auth
        .lock()
        .map_err(|_| "Falha ao acessar estado da sessão".to_string())?
        .clone();
    let cached_profile = state
        .cached_profile
        .lock()
        .map_err(|_| "Falha ao acessar cache do jogador".to_string())?
        .clone();

    Ok(auth.map(|cookies| PersistedSession {
        cookies,
        cached_profile,
    }))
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
    app: AppHandle,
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
    let _ = save_persisted_session(&app, &cookies, None);
    Ok(cookies)
}

#[tauri::command]
fn logout_session(app: AppHandle, state: State<'_, AppState>) -> Result<(), String> {
    if let Ok(mut guard) = state.auth.lock() {
        *guard = None;
    }
    if let Ok(mut guard) = state.cached_profile.lock() {
        *guard = None;
    }
    let _ = delete_persisted_session(&app);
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
async fn search_players_cmd(
    payload: SearchPlayersRequest,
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

    search_players(&cookies, &payload).await
}

#[tauri::command]
async fn get_box_history(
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

    fetch_box_history(&cookies, &player_id).await
}

#[tauri::command]
async fn get_box_history_by_month(
    player_id: String,
    month: String,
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

    fetch_box_history_by_month(&cookies, &player_id, &month).await
}

#[tauri::command]
async fn list_lobby_rooms(
    region: Option<u32>,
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

    fetch_lobby_rooms(&cookies, region.unwrap_or(27)).await
}

#[tauri::command]
async fn join_lobby_room_cmd(
    lobby_id: String,
    password: Option<String>,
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

    join_lobby_room(&cookies, &lobby_id, password.as_deref()).await
}

#[tauri::command]
async fn get_websocket_token(state: State<'_, AppState>) -> Result<Value, String> {
    let cookies = {
        let guard = state
            .auth
            .lock()
            .map_err(|_| "Falha ao ler sessão".to_string())?;
        guard
            .clone()
            .ok_or_else(|| "Usuário não autenticado. Faça login com a Steam primeiro.".to_string())?
    };

    fetch_websocket_token(&cookies).await
}

#[tauri::command]
async fn fetch_player_profile(
    app: AppHandle,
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

    let bundle = fetch_full_player_profile(&cookies).await?;
    if let Ok(mut guard) = state.cached_profile.lock() {
        *guard = Some(bundle.clone());
    }
    let _ = save_persisted_session(&app, &cookies, Some(&bundle));
    Ok(bundle)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .manage(AppState::default())
        .setup(|app| {
            if let Some(persisted) = load_persisted_session(app.handle()) {
                let state = app.state::<AppState>();
                if let Ok(mut guard) = state.auth.lock() {
                    *guard = Some(persisted.cookies);
                }
                if let Ok(mut guard) = state.cached_profile.lock() {
                    *guard = persisted.cached_profile;
                };
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            start_steam_login,
            sync_login_window_cookies,
            restore_session,
            get_session_cookies,
            set_manual_cookies,
            logout_session,
            clear_gc_cookies,
            get_ranked_eligibility,
            get_player_card,
            search_players_cmd,
            get_box_history,
            get_box_history_by_month,
            list_lobby_rooms,
            join_lobby_room_cmd,
            get_websocket_token,
            fetch_player_profile,
        ])
        .run(tauri::generate_context!())
        .expect("erro ao executar aplicação Tauri");
}
