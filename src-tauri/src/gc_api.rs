use crate::models::{
    AuthCookies, PlayerProfileBundle, RankedEligibilityResponse, SearchPlayersRequest,
};
use reqwest::header::{
    HeaderMap, HeaderValue, ACCEPT, ACCEPT_LANGUAGE, COOKIE, ORIGIN, REFERER, USER_AGENT,
};
use serde_json::Value;

const DEFAULT_USER_AGENT: &str =
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

fn build_client(cookies: &AuthCookies) -> Result<reqwest::Client, String> {
    let mut headers = HeaderMap::new();
    headers.insert(ACCEPT, HeaderValue::from_static("application/json, text/plain, */*"));
    headers.insert(
        ACCEPT_LANGUAGE,
        HeaderValue::from_static("pt-BR,pt;q=0.9,en-US;q=0.8,en;q=0.7"),
    );
    headers.insert(
        ORIGIN,
        HeaderValue::from_static("https://gamersclub.com.br"),
    );
    headers.insert(
        REFERER,
        HeaderValue::from_static("https://gamersclub.com.br/"),
    );
    headers.insert(
        "X-Requested-With",
        HeaderValue::from_static("XMLHttpRequest"),
    );

    let ua = cookies
        .user_agent
        .as_deref()
        .filter(|s| !s.is_empty())
        .unwrap_or(DEFAULT_USER_AGENT);
    let ua_header = HeaderValue::from_str(ua)
        .map_err(|e| format!("User-Agent inválido: {e}"))?;
    headers.insert(USER_AGENT, ua_header);

    let cookie_header = HeaderValue::from_str(&cookies.cookie_header)
        .map_err(|e| format!("Cookie header inválido: {e}"))?;
    headers.insert(COOKIE, cookie_header);

    reqwest::Client::builder()
        .default_headers(headers)
        .build()
        .map_err(|e| format!("Erro ao inicializar cliente HTTP: {e}"))
}

pub async fn fetch_ranked_eligibility(
    cookies: &AuthCookies,
) -> Result<RankedEligibilityResponse, String> {
    let client = build_client(cookies)?;
    let url = "https://gamersclub.com.br/api/player/ranked-eligibility";

    let resp = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Falha na requisição GET {url}: {e}"))?;

    let status = resp.status();
    let final_url = resp.url().to_string();
    let content_type = resp
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("-")
        .to_string();
    let body = resp
        .text()
        .await
        .map_err(|e| format!("Erro ao ler resposta de ranked-eligibility: {e}"))?;

    if !status.is_success() {
        return Err(format!(
            "GET {final_url} retornou HTTP {}: {}",
            status.as_u16(),
            body.chars().take(300).collect::<String>()
        ));
    }

    serde_json::from_str::<RankedEligibilityResponse>(&body).map_err(|e| {
        format!(
            "Erro ao decodificar JSON de ranked-eligibility: {e} | HTTP {} | URL: {final_url} | Content-Type: {content_type} | Body len: {} | Body: {}",
            status.as_u16(),
            body.len(),
            body.chars().take(300).collect::<String>()
        )
    })
}

pub async fn fetch_player_card(
    cookies: &AuthCookies,
    player_id: &str,
) -> Result<Value, String> {
    let client = build_client(cookies)?;
    let url = format!("https://gamersclub.com.br/api/player-card/{player_id}");

    let resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| format!("Falha na requisição GET {url}: {e}"))?;

    let status = resp.status();
    let body = resp
        .text()
        .await
        .map_err(|e| format!("Erro ao ler resposta de player-card: {e}"))?;

    if !status.is_success() {
        return Err(format!(
            "GET {url} retornou HTTP {}: {}",
            status.as_u16(),
            body.chars().take(300).collect::<String>()
        ));
    }

    serde_json::from_str::<Value>(&body).map_err(|e| {
        format!(
            "Erro ao decodificar JSON de player-card: {e} | Body: {}",
            body.chars().take(300).collect::<String>()
        )
    })
}

pub async fn search_players(
    cookies: &AuthCookies,
    payload: &SearchPlayersRequest,
) -> Result<Value, String> {
    let client = build_client(cookies)?;
    let url = "https://gamersclub.com.br/api/search/players";

    let resp = client
        .post(url)
        .header(REFERER, "https://gamersclub.com.br/discover")
        .json(payload)
        .send()
        .await
        .map_err(|e| format!("Falha na requisição POST {url}: {e}"))?;

    let status = resp.status();
    let final_url = resp.url().to_string();
    let body = resp
        .text()
        .await
        .map_err(|e| format!("Erro ao ler resposta de search/players: {e}"))?;

    if !status.is_success() {
        return Err(format!(
            "POST {final_url} retornou HTTP {}: {}",
            status.as_u16(),
            body.chars().take(300).collect::<String>()
        ));
    }

    serde_json::from_str::<Value>(&body).map_err(|e| {
        format!(
            "Erro ao decodificar JSON de search/players: {e} | Body len: {} | Body: {}",
            body.len(),
            body.chars().take(300).collect::<String>()
        )
    })
}

async fn get_json_endpoint(cookies: &AuthCookies, url: &str, label: &str) -> Result<Value, String> {
    let client = build_client(cookies)?;
    let resp = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("Falha na requisição GET {url}: {e}"))?;

    let status = resp.status();
    let final_url = resp.url().to_string();
    let body = resp
        .text()
        .await
        .map_err(|e| format!("Erro ao ler resposta de {label}: {e}"))?;

    if !status.is_success() {
        return Err(format!(
            "GET {final_url} retornou HTTP {}: {}",
            status.as_u16(),
            body.chars().take(300).collect::<String>()
        ));
    }

    serde_json::from_str::<Value>(&body).map_err(|e| {
        format!(
            "Erro ao decodificar JSON de {label}: {e} | Body len: {} | Body: {}",
            body.len(),
            body.chars().take(300).collect::<String>()
        )
    })
}

pub async fn fetch_box_history(cookies: &AuthCookies, player_id: &str) -> Result<Value, String> {
    let url = format!("https://gamersclub.com.br/api/box/history/{player_id}");
    get_json_endpoint(cookies, &url, "box/history").await
}

pub async fn fetch_box_history_by_month(
    cookies: &AuthCookies,
    player_id: &str,
    month: &str,
) -> Result<Value, String> {
    let url = format!("https://gamersclub.com.br/api/box/historyFilterDate/{player_id}/{month}");
    get_json_endpoint(cookies, &url, "box/historyFilterDate").await
}

pub async fn fetch_lobby_rooms(cookies: &AuthCookies, region: u32) -> Result<Value, String> {
    let url = format!("https://gamersclub.com.br/lobbyBeta/listRooms?region={region}");
    get_json_endpoint(cookies, &url, "lobbyBeta/listRooms").await
}

pub async fn fetch_websocket_token(cookies: &AuthCookies) -> Result<Value, String> {
    let url = "https://gamersclub.com.br/api/v1/websocket/token";
    get_json_endpoint(cookies, url, "api/v1/websocket/token").await
}

pub async fn join_lobby_room(
    cookies: &AuthCookies,
    lobby_id: &str,
    password: Option<&str>,
) -> Result<Value, String> {
    let client = build_client(cookies)?;
    let url = "https://gamersclub.com.br/lobbyBeta/joinRoom";

    let mut params: Vec<(&str, &str)> = vec![("lobbyid", lobby_id)];
    if let Some(pwd) = password.filter(|s| !s.is_empty()) {
        params.push(("password", pwd));
    }

    let resp = client
        .post(url)
        .header(REFERER, "https://gamersclub.com.br/lobby")
        .form(&params)
        .send()
        .await
        .map_err(|e| format!("Falha na requisição POST {url}: {e}"))?;

    let status = resp.status();
    let final_url = resp.url().to_string();
    let body = resp
        .text()
        .await
        .map_err(|e| format!("Erro ao ler resposta de joinRoom: {e}"))?;

    if !status.is_success() {
        return Err(format!(
            "POST {final_url} retornou HTTP {}: {}",
            status.as_u16(),
            body.chars().take(300).collect::<String>()
        ));
    }

    serde_json::from_str::<Value>(&body).map_err(|e| {
        format!(
            "Erro ao decodificar JSON de joinRoom: {e} | Body len: {} | Body: {}",
            body.len(),
            body.chars().take(300).collect::<String>()
        )
    })
}

pub async fn fetch_full_player_profile(
    cookies: &AuthCookies,
) -> Result<PlayerProfileBundle, String> {
    let ranked_eligibility = fetch_ranked_eligibility(cookies).await?;
    let player_id = ranked_eligibility.data.player.id.clone();

    if player_id.trim().is_empty() {
        return Err("Player ID retornado por ranked-eligibility está vazio.".to_string());
    }

    let player_card = fetch_player_card(cookies, &player_id).await?;

    Ok(PlayerProfileBundle {
        player_id,
        ranked_eligibility,
        player_card,
    })
}
