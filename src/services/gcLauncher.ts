import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import type {
  AuthCookies,
  AuthStatusEvent,
  BoxHistoryFilterResponse,
  BoxHistoryResponse,
  JoinRoomResponse,
  LobbyListResponse,
  PersistedSession,
  PlayerCard,
  PlayerProfileBundle,
  RankedEligibilityResponse,
  SearchPlayersRequest,
} from "../types/gc";

export async function startSteamLogin(): Promise<void> {
  return invoke("start_steam_login");
}

export async function syncLoginWindowCookies(): Promise<AuthCookies> {
  return invoke("sync_login_window_cookies");
}

export async function restoreSession(): Promise<PersistedSession | null> {
  return invoke("restore_session");
}

export async function getSessionCookies(): Promise<AuthCookies | null> {
  return invoke("get_session_cookies");
}

export async function setManualCookies(cookieHeader: string): Promise<AuthCookies> {
  return invoke("set_manual_cookies", { cookieHeader });
}

export async function logoutSession(): Promise<void> {
  return invoke("logout_session");
}

export async function clearGcCookies(): Promise<number> {
  return invoke("clear_gc_cookies");
}

export async function getRankedEligibility(): Promise<RankedEligibilityResponse> {
  return invoke("get_ranked_eligibility");
}

export async function getPlayerCard(playerId: string): Promise<PlayerCard> {
  return invoke("get_player_card", { playerId });
}

export async function searchPlayers(
  payload: SearchPlayersRequest
): Promise<Record<string, unknown>> {
  return invoke("search_players_cmd", { payload });
}

export async function getBoxHistory(playerId: string): Promise<BoxHistoryResponse> {
  return invoke("get_box_history", { playerId });
}

export async function getBoxHistoryByMonth(
  playerId: string,
  month: string
): Promise<BoxHistoryFilterResponse> {
  return invoke("get_box_history_by_month", { playerId, month });
}

export async function listLobbyRooms(region = 27): Promise<LobbyListResponse> {
  return invoke("list_lobby_rooms", { region });
}

export async function joinLobbyRoom(
  lobbyId: string,
  password?: string
): Promise<JoinRoomResponse> {
  return invoke("join_lobby_room_cmd", {
    lobbyId,
    password: password ?? null,
  });
}

export async function getWebsocketToken(): Promise<Record<string, unknown>> {
  return invoke("get_websocket_token");
}

export async function fetchPlayerProfile(): Promise<PlayerProfileBundle> {
  return invoke("fetch_player_profile");
}

export function onAuthStatus(
  handler: (event: AuthStatusEvent) => void
): Promise<UnlistenFn> {
  return listen<AuthStatusEvent>("auth:status", (e) => handler(e.payload));
}

export function onAuthSuccess(
  handler: (cookies: AuthCookies) => void
): Promise<UnlistenFn> {
  return listen<AuthCookies>("auth:success", (e) => handler(e.payload));
}
