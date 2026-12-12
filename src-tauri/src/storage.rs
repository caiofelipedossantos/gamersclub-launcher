use crate::models::{AuthCookies, PlayerProfileBundle};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PersistedSession {
    pub cookies: AuthCookies,
    pub cached_profile: Option<PlayerProfileBundle>,
}

pub fn session_file_path(app: &AppHandle) -> PathBuf {
    app.path()
        .app_local_data_dir()
        .unwrap_or_else(|_| std::env::temp_dir().join("gchub-launcher"))
        .join("session.json")
}

pub fn load_persisted_session(app: &AppHandle) -> Option<PersistedSession> {
    let path = session_file_path(app);
    let content = std::fs::read_to_string(path).ok()?;
    serde_json::from_str::<PersistedSession>(&content).ok()
}

pub fn save_persisted_session(
    app: &AppHandle,
    cookies: &AuthCookies,
    cached_profile: Option<&PlayerProfileBundle>,
) -> Result<(), String> {
    let path = session_file_path(app);
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)
            .map_err(|e| format!("Falha ao criar diretório da sessão: {e}"))?;
    }

    let payload = PersistedSession {
        cookies: cookies.clone(),
        cached_profile: cached_profile.cloned(),
    };

    let json = serde_json::to_string_pretty(&payload)
        .map_err(|e| format!("Falha ao serializar sessão: {e}"))?;

    std::fs::write(&path, json).map_err(|e| format!("Falha ao salvar session.json: {e}"))
}

pub fn delete_persisted_session(app: &AppHandle) -> Result<(), String> {
    let path = session_file_path(app);
    if path.exists() {
        std::fs::remove_file(&path)
            .map_err(|e| format!("Falha ao remover session.json: {e}"))?;
    }
    Ok(())
}
