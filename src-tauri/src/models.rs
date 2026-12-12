use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct AuthCookies {
    pub cookie_header: String,
    pub gclubsess: Option<String>,
    pub ory_kratos_session: Option<String>,
    pub cf_clearance: Option<String>,
    pub user_agent: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerInfo {
    pub id: String,
    pub prime: Option<bool>,
    pub verified: Option<bool>,
    pub wins: Option<u64>,
    pub level: Option<u32>,
    pub subscriber: Option<bool>,
    pub medals: Option<Vec<u64>>,
    pub steam_time_in_months: Option<u64>,
    pub cs_playtime_in_hours: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RankedEligibilityData {
    pub player: PlayerInfo,
    pub rankeds: Vec<Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RankedEligibilityResponse {
    pub status: Option<u16>,
    pub data: RankedEligibilityData,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PlayerProfileBundle {
    pub player_id: String,
    pub ranked_eligibility: RankedEligibilityResponse,
    pub player_card: Value,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchPlayersRequest {
    #[serde(rename = "perPage")]
    pub per_page: u32,
    pub page: u32,
    pub keyword: String,
    pub role: String,
    pub badge: String,
    pub medal: String,
    pub min_level: u32,
    pub max_level: u32,
    pub is_available: Option<bool>,
    pub is_banned: bool,
    pub is_official: bool,
    pub gender: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthStatusEvent {
    pub stage: String,
    pub message: String,
    pub url: Option<String>,
}

pub struct AppState {
    pub auth: Mutex<Option<AuthCookies>>,
    pub cached_profile: Mutex<Option<PlayerProfileBundle>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            auth: Mutex::new(None),
            cached_profile: Mutex::new(None),
        }
    }
}
