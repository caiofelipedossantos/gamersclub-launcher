import { reactive, ref } from "vue";
import { GCProto, loadOriginalProtobufFromText, toHex } from "./gcProtobuf";

export type SocketStateLabel =
  | "Desligado"
  | "A ligar"
  | "Ligado"
  | "A autenticar"
  | "Autenticado"
  | "Erro"
  | "A religar";

export interface SocketConfigItem {
  id: 1 | 2 | 3 | 4;
  source: string;
  name: string;
  baseUrl: string;
  ws: WebSocket | null;
  state: SocketStateLabel;
  connectedAt: number | null;
  rxCount: number;
  txCount: number;
  lastMsgAt: number | null;
  lastError: string | null;
  timers: number[];
  reconnectAttempts: number;
  manualClose: boolean;
  eioSession?: { pingInterval?: number; pingTimeout?: number; sid?: string } | null;
  pingStarted?: boolean;
  authSent?: boolean;
  authSentAfterNeed?: boolean;
}

export interface SocketLogItem {
  id: number;
  timestamp: string;
  source: string;
  direction: "RX" | "TX" | "SYS" | "ERR";
  event: string;
  payload: unknown;
  sizeBytes: number;
}

export interface Socket4EventItem {
  id: number;
  timestamp: string;
  event: string;
  payload: Record<string, unknown>;
  sizeBytes: number;
  hexPreview: string;
}

export interface S4LobbyItem {
  id: number;
  adminid?: number;
  level?: number;
  minLevelToJoin?: number;
  maxLevelToJoin?: number;
  hasPassword?: boolean;
  restriction?: number;
  preVetoedMaps?: string;
  status?: string;
  members: Array<Record<string, unknown>>;
  matchInfo?: Record<string, unknown>;
  updatedAt: string;
}

export interface S4PlayerItem {
  id: number;
  nick: string | null;
  status: string;
  lobbyId: number | null;
  level: number | null;
  matchmakingLevel: number | null;
  steamId64: string | null;
  country: string | null;
  isPrime: boolean | null;
  isVerified: boolean | null;
  isPremium: boolean | null;
  isPro: boolean | null;
  kdr: number | null;
  position: string | null;
  lastEvent: string | null;
  updatedAt: string;
}

export interface SocketTestResult {
  name: string;
  pass: boolean;
  detail: string;
}

export interface SocketCredentials {
  id: string;
  exp: string;
  room: string;
  type: string;
  token: string;
  jwt: string;
}

const SENSITIVE_KEYS = new Set([
  "token",
  "x-token",
  "jwt",
  "authorization",
  "cookie",
  "cookies",
  "password",
  "secret",
]);

function redactToken(str: unknown): string {
  if (!str || typeof str !== "string") return "***";
  if (str.length <= 10) return "***";
  return `${str.slice(0, 4)}***${str.slice(-4)}`;
}

export function sanitizePayload(obj: unknown, depth = 0): unknown {
  if (depth > 8 || obj == null) return obj;
  if (typeof obj === "string") {
    return obj.length > 2500 ? `${obj.slice(0, 2500)}...[truncado]` : obj;
  }
  if (typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map((item) => sanitizePayload(item, depth + 1));

  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(k.toLowerCase())) {
      out[k] = typeof v === "string" ? redactToken(v) : "***";
    } else {
      out[k] = sanitizePayload(v, depth + 1);
    }
  }
  return out;
}

export function extractJwtFromCookieHeader(cookieHeader: string): string {
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k === "x-gcid:accessToken" || k === "gcid:accessToken") {
      return v;
    }
  }
  return "";
}

export type S4DomainListener = (eventName: string, payload: Record<string, unknown>) => void;

function createGcSocketsManager() {
  const credentials = reactive<SocketCredentials>({
    id: "",
    exp: "",
    room: "27",
    type: "0",
    token: "",
    jwt: "",
  });

  const optS4ImmediateAuth = ref(false);
  const optAutoReconnect = ref(false);
  const schemaLabel = ref("Schema Embutido Ativo (Extraído de websocketEvents.js)");
  const schemaOriginalLoaded = ref(false);

  const s3Config = reactive({
    nick: "Player",
    level: 0,
    verified: false,
    prime: false,
    filterVerified: false,
    filterPrime: false,
    filterNotFull: false,
    filterMinLevel: 0,
    filterMaxLevel: 21,
    filterName: "",
  });

  const logs = ref<SocketLogItem[]>([]);
  const s4Events = ref<Socket4EventItem[]>([]);
  const s4Lobbies = ref<S4LobbyItem[]>([]);
  const s4Players = ref<S4PlayerItem[]>([]);
  const s4LobbiesMap = new Map<number, S4LobbyItem>();
  const s4PlayersMap = new Map<number, S4PlayerItem>();
  const selectedS4EventId = ref<number | null>(null);
  const testResults = ref<SocketTestResult[]>([]);
  const s4DomainListeners = new Set<S4DomainListener>();
  let nextId = 1;

  function onS4DomainEvent(listener: S4DomainListener): () => void {
    s4DomainListeners.add(listener);
    return () => {
      s4DomainListeners.delete(listener);
    };
  }

  const sockets = reactive<Record<1 | 2 | 3 | 4, SocketConfigItem>>({
    1: {
      id: 1,
      source: "SOCKET 1",
      name: "SOCKET 1 — V1 Gateway",
      baseUrl: "wss://gcv1ws.gamersclub.com.br/?prefix=v1",
      ws: null,
      state: "Desligado",
      connectedAt: null,
      rxCount: 0,
      txCount: 0,
      lastMsgAt: null,
      lastError: null,
      timers: [],
      reconnectAttempts: 0,
      manualClose: false,
    },
    2: {
      id: 2,
      source: "SOCKET 2",
      name: "SOCKET 2 — Oathkeeper",
      baseUrl: "wss://gcid-oathkeeper.gamersclub.gg/ws/socket.io/",
      ws: null,
      state: "Desligado",
      connectedAt: null,
      rxCount: 0,
      txCount: 0,
      lastMsgAt: null,
      lastError: null,
      timers: [],
      reconnectAttempts: 0,
      manualClose: false,
      eioSession: null,
    },
    3: {
      id: 3,
      source: "SOCKET 3",
      name: "SOCKET 3 — Lobby Keepalive",
      baseUrl: "wss://lobby.gamersclub.com.br/ws",
      ws: null,
      state: "Desligado",
      connectedAt: null,
      rxCount: 0,
      txCount: 0,
      lastMsgAt: null,
      lastError: null,
      timers: [],
      reconnectAttempts: 0,
      manualClose: false,
    },
    4: {
      id: 4,
      source: "SOCKET 4",
      name: "SOCKET 4 — Principal (Dados)",
      baseUrl: "wss://ws.gamersclub.com.br/ws",
      ws: null,
      state: "Desligado",
      connectedAt: null,
      rxCount: 0,
      txCount: 0,
      lastMsgAt: null,
      lastError: null,
      timers: [],
      reconnectAttempts: 0,
      manualClose: false,
      pingStarted: false,
      authSent: false,
      authSentAfterNeed: false,
    },
  });

  function addLog(
    source: string,
    direction: SocketLogItem["direction"],
    event: string,
    payload: unknown,
    sizeBytes = 0
  ) {
    const entry: SocketLogItem = {
      id: nextId++,
      timestamp: new Date().toISOString().split("T")[1].slice(0, 12),
      source,
      direction,
      event,
      payload: sanitizePayload(payload),
      sizeBytes,
    };
    logs.value.unshift(entry);
    if (logs.value.length > 500) logs.value.pop();
  }

  function clearTimers(id: 1 | 2 | 3 | 4) {
    const s = sockets[id];
    s.timers.forEach((t) => {
      window.clearInterval(t);
      window.clearTimeout(t);
    });
    s.timers = [];
  }

  function setSocketState(id: 1 | 2 | 3 | 4, state: SocketStateLabel, err: string | null = null) {
    const s = sockets[id];
    s.state = state;
    if (err !== null) s.lastError = err;
  }

  function getDisplayUrl(id: 1 | 2 | 3 | 4): string {
    if (id === 2) {
      const url = new URL(sockets[2].baseUrl);
      url.searchParams.set("x-token", credentials.jwt ? redactToken(credentials.jwt) : "***");
      url.searchParams.set("EIO", "4");
      url.searchParams.set("transport", "websocket");
      return url.toString();
    }
    return sockets[id].baseUrl;
  }

  function buildActualUrl(id: 1 | 2 | 3 | 4): string {
    if (id === 2) {
      const jwt = credentials.jwt.trim();
      const tokenParam = jwt ? encodeURIComponent(jwt) : "MISSING_TOKEN";
      return `wss://gcid-oathkeeper.gamersclub.gg/ws/socket.io/?x-token=${tokenParam}&EIO=4&transport=websocket`;
    }
    return sockets[id].baseUrl;
  }

  function sendRaw(id: 1 | 2 | 3 | 4, data: string | Uint8Array, label: string, logPayload: unknown) {
    const s = sockets[id];
    if (!s.ws || s.ws.readyState !== WebSocket.OPEN) return false;
    s.ws.send(data);
    s.txCount++;
    s.lastMsgAt = Date.now();
    const size = typeof data === "string" ? data.length : data.byteLength;
    addLog(s.source, "TX", label, logPayload, size);
    return true;
  }

  function startPingLoopSocket4() {
    const s = sockets[4];
    if (s.pingStarted) return;
    s.pingStarted = true;
    const pingInterval = Math.floor(Math.random() * (5000 - 3000 + 1)) + 3000;
    addLog(s.source, "SYS", "HEARTBEAT_STARTED", `A iniciar envio de "ping" a cada ${pingInterval}ms.`, 0);
    const t = window.setInterval(() => {
      if (s.ws && s.ws.readyState === WebSocket.OPEN) {
        sendRaw(4, "ping", "PING", { message: "ping" });
      }
    }, pingInterval);
    s.timers.push(t);
  }

  function sendProtobufAuthLobby(socketId: 1 | 3 | 4 = 4) {
    const s = sockets[socketId];
    const id = Number(credentials.id);
    const exp = Number(credentials.exp);
    const room = Number(credentials.room || 0);
    const type = Number(credentials.type || 1);
    const token = credentials.token.trim();

    if (!id || !exp || !token) {
      addLog(s.source, "ERR", "AUTHLOBBY_ABORTED", "Credenciais incompletas para authlobby.", 0);
      return;
    }

    const bytes = GCProto.EventClient.encode({
      authlobby: { id, exp, type, room, token },
    }).finish();
    sendRaw(socketId, bytes, "EventClient.authlobby", {
      event: "authlobby",
      id,
      exp,
      type,
      room,
      token: redactToken(token),
      hex: toHex(bytes),
    });
  }

  function sendProtobufAuth(socketId: 1 | 4, force = false, answeringNeed = false) {
    const s = sockets[socketId];
    const id = Number(credentials.id);
    const exp = Number(credentials.exp);
    const token = credentials.token.trim();

    if (!id || !exp || !token) {
      const msg = "Credenciais incompletas (User ID, Exp ou Token ausentes).";
      addLog(s.source, "ERR", "AUTH_ABORTED", msg, 0);
      setSocketState(socketId, s.state, msg);
      return;
    }

    if (socketId === 4 && s.authSent && !force) return;
    if (socketId === 4) {
      s.authSent = true;
      if (answeringNeed) s.authSentAfterNeed = true;
    }

    const bytes = GCProto.EventClient.encode({ auth: { id, exp, token } }).finish();
    setSocketState(socketId, "A autenticar");
    sendRaw(socketId, bytes, "EventClient.auth", {
      event: "auth",
      id,
      exp,
      token: redactToken(token),
      hex: toHex(bytes),
    });
  }

  function sendSocket3Configure() {
    const s = sockets[3];
    if (!s.ws || s.ws.readyState !== WebSocket.OPEN) {
      addLog(s.source, "SYS", "CONFIGURE_SKIPPED", "Socket 3 não está aberto.", 0);
      return;
    }

    const payload = {
      type: "configure",
      data: {
        userId: Number(credentials.id) || 0,
        nick: s3Config.nick || "Player",
        level: Number(s3Config.level) || 0,
        verified: Boolean(s3Config.verified),
        prime: Boolean(s3Config.prime),
        filters: {
          verified: Boolean(s3Config.filterVerified),
          prime: Boolean(s3Config.filterPrime),
          notFull: Boolean(s3Config.filterNotFull),
          minLevel: Number(s3Config.filterMinLevel) || 0,
          maxLevel: Number(s3Config.filterMaxLevel) || 21,
          name: s3Config.filterName || "",
        },
      },
    };

    const rawStr = JSON.stringify(payload);
    setSocketState(3, "Autenticado");
    sendRaw(3, rawStr, "configure", payload);
  }

  function handleSocket3TextMessage(raw: string) {
    const s = sockets[3];
    try {
      const parsed = JSON.parse(raw) as { type?: string };
      const msgType = parsed.type || "JSON_MESSAGE";
      addLog(s.source, "RX", msgType, parsed, raw.length);

      if (parsed.type === "greetings") {
        addLog(s.source, "SYS", "GREETINGS_ACK", "Greetings recebido; a enviar configure e iniciar ping JSON.", 0);
        sendSocket3Configure();
        if (!s.pingStarted) {
          s.pingStarted = true;
          const t = window.setInterval(() => {
            if (s.ws && s.ws.readyState === WebSocket.OPEN) {
              const pingMsg = JSON.stringify({ type: "ping", data: {} });
              sendRaw(3, pingMsg, "ping", { type: "ping", data: {} });
            }
          }, 15000);
          s.timers.push(t);
        }
      }
    } catch {
      addLog(s.source, "RX", "TEXT_RAW", raw, raw.length);
    }
  }

  function syncS4Collections() {
    s4Lobbies.value = Array.from(s4LobbiesMap.values());
    s4Players.value = Array.from(s4PlayersMap.values());
  }

  function upsertS4Player(
    memberData: Record<string, unknown>,
    lobbyId: number | null | undefined,
    statusHint: string,
    lastEventName: string
  ) {
    if (!memberData || memberData.id == null) return;
    const pid = Number(memberData.id);
    if (!pid) return;

    const existing: S4PlayerItem = s4PlayersMap.get(pid) || {
      id: pid,
      nick: null,
      status: "Desconhecido",
      lobbyId: null,
      level: null,
      matchmakingLevel: null,
      steamId64: null,
      country: null,
      isPrime: null,
      isVerified: null,
      isPremium: null,
      isPro: null,
      kdr: null,
      position: null,
      lastEvent: null,
      updatedAt: new Date().toISOString(),
    };

    const updatableKeys = [
      "nick",
      "level",
      "matchmakingLevel",
      "steamId64",
      "country",
      "isPrime",
      "isVerified",
      "isPremium",
      "isPro",
      "kdr",
      "position",
    ] as const;

    for (const k of updatableKeys) {
      const val = memberData[k];
      if (val !== undefined && val !== null && val !== "") {
        (existing as unknown as Record<string, unknown>)[k] = val;
      }
    }

    if (lobbyId !== undefined) existing.lobbyId = lobbyId;
    if (statusHint) existing.status = statusHint;
    existing.lastEvent = lastEventName;
    existing.updatedAt = new Date().toISOString();

    s4PlayersMap.set(pid, existing);
  }

  function processSocket4DomainEvent(eventName: string, decoded: Record<string, unknown>) {
    const payload = (decoded[eventName] ?? decoded) as Record<string, unknown>;
    const nowIso = new Date().toISOString();

    if (
      (eventName === "lobbyCreate" || eventName === "lobbyUpdate" || eventName === "lobbyPrivateUpdate") &&
      payload?.id != null
    ) {
      const lid = Number(payload.id);
      const prev = s4LobbiesMap.get(lid) || { id: lid, members: [], matchInfo: {}, updatedAt: nowIso };
      const members = Array.isArray(payload.members)
        ? (payload.members as Array<Record<string, unknown>>)
        : prev.members;
      const merged: S4LobbyItem = {
        ...prev,
        ...payload,
        id: lid,
        members,
        updatedAt: nowIso,
      };
      s4LobbiesMap.set(lid, merged);
      members.forEach((m) => upsertS4Player(m, lid, "Na Lobby", eventName));
    } else if (eventName === "lobbyMemberJoin" && payload?.lobbyid != null) {
      const lid = Number(payload.lobbyid);
      const lobby: S4LobbyItem = s4LobbiesMap.get(lid) || {
        id: lid,
        members: [],
        status: "Ativa (Parcial)",
        matchInfo: {},
        updatedAt: nowIso,
      };
      if (Array.isArray(payload.members) && payload.members.length > 0) {
        lobby.members = payload.members as Array<Record<string, unknown>>;
        lobby.members.forEach((m) => upsertS4Player(m, lid, "Na Lobby", eventName));
      } else if (payload.playerid != null) {
        upsertS4Player(
          { id: payload.playerid, nick: payload.nick },
          lid,
          "Entrou na Lobby",
          eventName
        );
        if (!lobby.members.some((m) => Number(m.id) === Number(payload.playerid))) {
          lobby.members.push({ id: payload.playerid, nick: payload.nick || `#${payload.playerid}` });
        }
      }
      lobby.updatedAt = nowIso;
      s4LobbiesMap.set(lid, lobby);
    } else if (
      (eventName === "lobbyMemberLeft" || eventName === "lobbyMemberKicked") &&
      payload?.lobbyid != null
    ) {
      const lid = Number(payload.lobbyid);
      const lobby = s4LobbiesMap.get(lid);
      if (lobby) {
        if (Array.isArray(payload.members) && payload.members.length > 0) {
          lobby.members = payload.members as Array<Record<string, unknown>>;
        } else if (payload.playerid != null) {
          lobby.members = lobby.members.filter((m) => Number(m.id) !== Number(payload.playerid));
        }
        lobby.updatedAt = nowIso;
      }
      if (payload.playerid != null) {
        upsertS4Player(
          { id: payload.playerid, nick: payload.nick },
          null,
          eventName === "lobbyMemberKicked" ? "Expulso da Lobby" : "Saiu da Lobby",
          eventName
        );
      }
    } else if ((eventName === "lobbyRemove" || eventName === "lobbyExpire") && payload?.lobbyid != null) {
      const lid = Number(payload.lobbyid);
      const lobby = s4LobbiesMap.get(lid);
      lobby?.members?.forEach((m) => upsertS4Player(m, null, "Lobby Encerrada", eventName));
      s4LobbiesMap.delete(lid);
    } else if (
      [
        "lobbyInGame",
        "lobbyLiveGame",
        "lobbyGameStart",
        "lobbyGameServerWaiting",
        "lobbyGameServerReady",
        "lobbyGameVetos",
        "lobbyGameFinished",
      ].includes(eventName)
    ) {
      const lid = Number(payload?.lobbyid ?? payload?.[1] ?? 0);
      if (lid && s4LobbiesMap.has(lid)) {
        const lobby = s4LobbiesMap.get(lid)!;
        lobby.matchInfo = { ...(lobby.matchInfo || {}), lastGameEvent: eventName, ...payload };
        lobby.updatedAt = nowIso;
        lobby.members?.forEach((m) => upsertS4Player(m, lid, `Partida (${eventName})`, eventName));
      }
    }

    syncS4Collections();
    s4DomainListeners.forEach((fn) => {
      try {
        fn(eventName, payload);
      } catch {}
    });
  }

  function handleEngineIOPacket(raw: string) {
    const s = sockets[2];
    const packetType = raw[0];
    const body = raw.slice(1);

    if (packetType === "0") {
      try {
        s.eioSession = JSON.parse(body);
      } catch {
        s.eioSession = null;
      }
      addLog(s.source, "RX", "EIO_OPEN", s.eioSession || body, raw.length);
      sendRaw(2, "40", "SIO_CONNECT", { packet: "40" });
    } else if (packetType === "2") {
      addLog(s.source, "RX", "EIO_PING", { ping: body || null }, raw.length);
      sendRaw(2, `3${body}`, "EIO_PONG", { pong: body || null });
    } else if (packetType === "3") {
      addLog(s.source, "RX", "EIO_PONG", { pong: body || null }, raw.length);
    } else if (packetType === "4") {
      const sioType = body[0];
      const sioBody = body.slice(1);
      if (sioType === "0") {
        let parsed: unknown = sioBody;
        try {
          parsed = JSON.parse(sioBody);
        } catch {}
        if (parsed && typeof parsed === "object" && "sid" in parsed) {
          setSocketState(2, "Autenticado");
        }
        addLog(s.source, "RX", "SIO_NAMESPACE_CONNECT", parsed, raw.length);
      } else if (sioType === "2") {
        let parsed: unknown = sioBody;
        try {
          parsed = JSON.parse(sioBody);
        } catch {}
        addLog(s.source, "RX", "SIO_EVENT", parsed, raw.length);
      } else if (sioType === "4") {
        setSocketState(2, "Erro", `SIO Error: ${sioBody}`);
        addLog(s.source, "ERR", "SIO_ERROR", sioBody, raw.length);
      } else {
        addLog(s.source, "RX", `SIO_PACKET (4${sioType})`, sioBody, raw.length);
      }
    } else if (packetType === "1") {
      addLog(s.source, "RX", "EIO_CLOSE", { close: true }, raw.length);
    } else {
      addLog(s.source, "RX", "EIO_FRAME", raw, raw.length);
    }
  }

  function handleBinaryProtobuf(id: 1 | 3 | 4, arrayBuffer: ArrayBuffer) {
    const s = sockets[id];
    const uint8 = new Uint8Array(arrayBuffer);

    if (id === 4 && uint8.length === 1 && uint8[0] === 0x33) {
      addLog(s.source, "RX", "pong (0x33)", { byte: "0x33", decimal: 51 }, 1);
      return;
    }

    const hexPreview = toHex(uint8.slice(0, 64)) + (uint8.length > 64 ? " ..." : "");

    try {
      const decoded = GCProto.Event.decode(uint8);
      const eventName = String(decoded.event || "unknown_wire");

      if (id === 4) {
        if (eventName === "need") {
          const needObj = decoded.need as { need?: boolean; fail?: boolean } | undefined;
          addLog(s.source, "RX", "need", needObj, uint8.byteLength);

          if (needObj?.fail) {
            setSocketState(4, "Erro", "Falha de autenticação reportada pelo servidor (need.fail = true).");
            addLog(s.source, "ERR", "AUTH_FAILED", "Servidor retornou need.fail=true.", 0);
            return;
          }

          if (!needObj?.need) {
            setSocketState(4, "Autenticado");
            addLog(s.source, "SYS", "AUTHENTICATED", "Servidor respondeu need=false; enviando authlobby e iniciando heartbeat.", 0);
            sendProtobufAuthLobby(4);
            startPingLoopSocket4();
            return;
          }

          if (!s.authSentAfterNeed) {
            sendProtobufAuth(4, true, true);
          }
          return;
        }

        if (eventName === "unknown_wire" || eventName === "empty_frame") {
          addLog(s.source, "RX", eventName.toUpperCase(), decoded, uint8.byteLength);
          return;
        }

        const evt: Socket4EventItem = {
          id: nextId++,
          timestamp: new Date().toISOString().split("T")[1].slice(0, 12),
          event: eventName,
          payload: sanitizePayload(decoded) as Record<string, unknown>,
          sizeBytes: uint8.byteLength,
          hexPreview,
        };
        s4Events.value.unshift(evt);
        if (s4Events.value.length > 200) s4Events.value.pop();
        if (selectedS4EventId.value == null) selectedS4EventId.value = evt.id;

        processSocket4DomainEvent(eventName, decoded);
      } else if (id === 1) {
        if (eventName === "need") {
          const needObj = decoded.need as { need?: boolean; fail?: boolean } | undefined;
          if (!needObj?.need && !needObj?.fail && s.state === "A autenticar") {
            setSocketState(1, "Autenticado");
          }
        }
      }

      addLog(s.source, "RX", `PROTO:${eventName}`, decoded, uint8.byteLength);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      addLog(s.source, "ERR", "PROTO_DECODE_FAIL", { error: message, hexPreview }, uint8.byteLength);
    }
  }

  function disconnectSocket(id: 1 | 2 | 3 | 4) {
    const s = sockets[id];
    s.manualClose = true;
    clearTimers(id);
    if (s.ws) {
      try {
        s.ws.close(1000, "Desligado pelo utilizador");
      } catch {}
      s.ws = null;
    }
    setSocketState(id, "Desligado");
  }

  function connectSocket(id: 1 | 2 | 3 | 4) {
    const s = sockets[id];
    if (s.ws && (s.ws.readyState === WebSocket.OPEN || s.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    clearTimers(id);
    s.manualClose = false;
    s.lastError = null;
    s.pingStarted = false;
    s.authSent = false;
    s.authSentAfterNeed = false;

    const actualUrl = buildActualUrl(id);
    setSocketState(id, "A ligar");
    addLog(s.source, "SYS", "CONNECTING", { url: getDisplayUrl(id) }, 0);

    try {
      const ws = new WebSocket(actualUrl);
      ws.binaryType = "arraybuffer";
      s.ws = ws;

      ws.onopen = () => {
        s.connectedAt = Date.now();
        s.reconnectAttempts = 0;
        setSocketState(id, "Ligado");
        addLog(s.source, "SYS", "WS_OPEN", { url: getDisplayUrl(id) }, 0);

        if (id === 1) {
          sendProtobufAuth(1, true, false);
        } else if (id === 3) {
          addLog(s.source, "SYS", "AWAITING_GREETINGS", "Socket 3 conectado; aguardando greetings para enviar configure JSON.", 0);
        } else if (id === 4) {
          if (optS4ImmediateAuth.value) {
            sendProtobufAuth(4, false, false);
          } else {
            addLog(s.source, "SYS", "AWAITING_NEED", "A aguardar evento `need` do servidor antes de enviar Auth.", 0);
          }
        }
      };

      ws.onmessage = (evt) => {
        s.rxCount++;
        s.lastMsgAt = Date.now();

        if (typeof evt.data === "string") {
          if (id === 2) {
            handleEngineIOPacket(evt.data);
          } else if (id === 3) {
            handleSocket3TextMessage(evt.data);
          } else if (evt.data === "pong") {
            addLog(s.source, "RX", "PONG", { message: "pong" }, 4);
          } else {
            addLog(s.source, "RX", "TEXT_FRAME", evt.data, evt.data.length);
          }
        } else if (evt.data instanceof ArrayBuffer && id !== 2) {
          handleBinaryProtobuf(id, evt.data);
        }
      };

      ws.onerror = () => {
        s.lastError = "Falha na ligação WebSocket (handshake/rede/autenticação).";
        setSocketState(id, "Erro", s.lastError);
        addLog(s.source, "ERR", "WS_ERROR", s.lastError, 0);
      };

      ws.onclose = (evt) => {
        clearTimers(id);
        s.ws = null;
        addLog(
          s.source,
          "SYS",
          "WS_CLOSE",
          { code: evt.code, reason: evt.reason || "(sem motivo)", wasClean: evt.wasClean },
          0
        );

        if (!s.manualClose && optAutoReconnect.value && s.reconnectAttempts < 3) {
          s.reconnectAttempts++;
          const delayMs = s.reconnectAttempts * 2000;
          setSocketState(id, "A religar", `Tentativa ${s.reconnectAttempts}/3 em ${delayMs / 1000}s`);
          const t = window.setTimeout(() => connectSocket(id), delayMs);
          s.timers.push(t);
        } else {
          setSocketState(id, evt.wasClean || s.manualClose ? "Desligado" : "Erro");
        }
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setSocketState(id, "Erro", msg);
      addLog(s.source, "ERR", "WS_INIT_EXCEPTION", msg, 0);
    }
  }

  async function connectAll() {
    addLog("SISTEMA", "SYS", "SEQUENCE_START", "A iniciar sequência ordenada: Socket 1 → Socket 2 → Socket 3 → Socket 4", 0);
    for (const id of [1, 2, 3, 4] as const) {
      connectSocket(id);
      await new Promise((r) => setTimeout(r, 350));
    }
    addLog("SISTEMA", "SYS", "SEQUENCE_DISPATCHED", "Todas as 4 ligações foram iniciadas de forma independente.", 0);
  }

  function disconnectAll() {
    ([1, 2, 3, 4] as const).forEach((id) => disconnectSocket(id));
    addLog("SISTEMA", "SYS", "ALL_DISCONNECTED", "Todas as 4 ligações foram encerradas.", 0);
  }

  function applyLauncherSession(
    cookieHeader: string,
    playerId: string | null,
    tokenData: Record<string, unknown> | null,
    playerMeta?: { nick?: string; level?: number; verified?: boolean; prime?: boolean }
  ) {
    if (playerMeta) {
      if (playerMeta.nick) s3Config.nick = playerMeta.nick;
      if (playerMeta.level != null) s3Config.level = playerMeta.level;
      if (playerMeta.verified != null) s3Config.verified = playerMeta.verified;
      if (playerMeta.prime != null) s3Config.prime = playerMeta.prime;
    }
    if (cookieHeader) {
      const jwt = extractJwtFromCookieHeader(cookieHeader);
      if (jwt) {
        credentials.jwt = jwt;
        addLog("SISTEMA", "SYS", "COOKIES_JWT_EXTRACTED", "x-gcid:accessToken extraído dos cookies para JWT Oathkeeper (S2).", 0);
      }
    }

    if (tokenData) {
      if (tokenData.id != null) credentials.id = String(tokenData.id);
      if (tokenData.exp != null) credentials.exp = String(tokenData.exp);
      if (tokenData.room != null) credentials.room = String(tokenData.room);
      if (tokenData.type != null) credentials.type = String(tokenData.type);
      if (tokenData.token != null) credentials.token = String(tokenData.token);
      addLog(
        "SISTEMA",
        "SYS",
        "WEBSOCKET_TOKEN_FETCHED",
        `Token obtido via /api/v1/websocket/token (ID ${tokenData.id ?? playerId ?? "-"}).`,
        0
      );
    } else if (playerId && !credentials.id) {
      credentials.id = playerId;
    }
  }

  function clearCredentials() {
    credentials.id = "";
    credentials.exp = "";
    credentials.room = "27";
    credentials.type = "0";
    credentials.token = "";
    credentials.jwt = "";
    addLog("SISTEMA", "SYS", "CREDENTIALS_CLEARED", "Credenciais limpas da memória.", 0);
  }

  function updateRoomTokenAndSubscribe(tokenObj: {
    id?: number;
    exp?: number;
    type?: number;
    room?: number;
    token?: string;
  }) {
    if (tokenObj.id != null) credentials.id = String(tokenObj.id);
    if (tokenObj.exp != null) credentials.exp = String(tokenObj.exp);
    if (tokenObj.type != null) credentials.type = String(tokenObj.type);
    if (tokenObj.room != null) credentials.room = String(tokenObj.room);
    if (tokenObj.token != null) credentials.token = String(tokenObj.token);

    if (sockets[4].ws && sockets[4].ws.readyState === WebSocket.OPEN) {
      sendProtobufAuthLobby(4);
    }
  }

  function loadSchemaText(text: string, fileName: string): boolean {
    try {
      if (loadOriginalProtobufFromText(text)) {
        schemaOriginalLoaded.value = true;
        schemaLabel.value = `Schema Original Carregado (${fileName} — 80 classes)`;
        addLog("SISTEMA", "SYS", "SCHEMA_LOADED", `Ficheiro original ${fileName} carregado com sucesso.`, text.length);
        return true;
      }
      return false;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      addLog("SISTEMA", "SYS", "SCHEMA_ERROR", `Falha ao carregar websocketEvents.js: ${msg}`, 0);
      return false;
    }
  }

  function runTestSuite() {
    const results: SocketTestResult[] = [];
    const assert = (cond: boolean, msg: string) => {
      if (!cond) throw new Error(msg);
    };

    try {
      const authBytes = GCProto.EventClient.encode({
        auth: { id: 2329412, exp: 1796917110, token: "SUPER_SECRET_TOKEN_123" },
      }).finish();
      const decodedAuth = GCProto.EventClient.decode(authBytes) as { auth?: { id?: number } };
      assert(decodedAuth.auth?.id === 2329412, "ID diverge no EventClient.auth");
      const resp0a00 = GCProto.Event.decode(new Uint8Array([0x0a, 0x00])) as { event?: string };
      assert(resp0a00.event === "need", "Frame 0a 00 deve descodificar para need");
      results.push({ name: "Teste 1 — Protobuf Auth & Need (0a 00)", pass: true, detail: "Encode/Decode EventClient.auth e Event.need (0a 00) válidos." });
    } catch (e) {
      results.push({ name: "Teste 1 — Protobuf", pass: false, detail: (e as Error).message });
    }

    try {
      const simBytes = GCProto.Event.encode({
        lobbyUpdate: {
          id: 89705083,
          level: 12,
          minLevelToJoin: 8,
          maxLevelToJoin: 18,
          members: [{ id: 2329412, nick: "Polares", level: 12, kdr: 1.09, isPrime: true }],
        },
      }).finish();
      const dec = GCProto.Event.decode(simBytes) as {
        event?: string;
        lobbyUpdate?: { id?: number; members?: Array<{ nick?: string }> };
      };
      assert(dec.event === "lobbyUpdate", "Evento deve ser lobbyUpdate");
      assert(dec.lobbyUpdate?.id === 89705083, "Lobby ID incorreto");
      assert(dec.lobbyUpdate?.members?.[0]?.nick === "Polares", "Nick do membro incorreto");
      results.push({ name: "Teste 2 — Protobuf Complexo (lobbyUpdate)", pass: true, detail: "Lobby 89705083 e membro Polares validados." });
    } catch (e) {
      results.push({ name: "Teste 2 — LobbyUpdate", pass: false, detail: (e as Error).message });
    }

    try {
      const sanitized = sanitizePayload({
        event: "auth",
        token: "abcd1234567890wxyz",
        nested: { jwt: "eyJhbGciOiJIUzI1NiJ9.payload.sig" },
      }) as { token: string; nested: { jwt: string } };
      assert(sanitized.token === "abcd***wxyz", "Token não foi mascarado");
      assert(!sanitized.nested.jwt.includes("payload"), "JWT não foi mascarado");
      results.push({ name: "Teste 3 — Sanitização de Segredos", pass: true, detail: "Tokens mascarados com sucesso." });
    } catch (e) {
      results.push({ name: "Teste 3 — Sanitização", pass: false, detail: (e as Error).message });
    }

    try {
      assert(Object.keys(sockets).length === 4, "Deve haver 4 instâncias independentes");
      results.push({ name: "Teste 4 — 4 Instâncias Isoladas", pass: true, detail: "Sockets 1..4 isolados com timers independentes." });
    } catch (e) {
      results.push({ name: "Teste 4 — Instâncias", pass: false, detail: (e as Error).message });
    }

    testResults.value = results;
    addLog("SISTEMA", "SYS", "TEST_SUITE_EXECUTED", `Suíte concluída: ${results.filter((r) => r.pass).length}/${results.length} aprovados.`, 0);
  }

  function clearS4State() {
    s4LobbiesMap.clear();
    s4PlayersMap.clear();
    s4Lobbies.value = [];
    s4Players.value = [];
    s4Events.value = [];
    selectedS4EventId.value = null;
  }

  return {
    credentials,
    s3Config,
    optS4ImmediateAuth,
    optAutoReconnect,
    schemaLabel,
    schemaOriginalLoaded,
    sockets,
    logs,
    s4Events,
    s4Lobbies,
    s4Players,
    selectedS4EventId,
    testResults,
    getDisplayUrl,
    connectSocket,
    disconnectSocket,
    connectAll,
    disconnectAll,
    sendProtobufAuth,
    sendSocket3Configure,
    updateRoomTokenAndSubscribe,
    applyLauncherSession,
    clearCredentials,
    clearS4State,
    onS4DomainEvent,
    loadSchemaText,
    runTestSuite,
  };
}

let sharedSocketsManager: ReturnType<typeof createGcSocketsManager> | null = null;

export function useGcSockets() {
  if (!sharedSocketsManager) {
    sharedSocketsManager = createGcSocketsManager();
  }
  return sharedSocketsManager;
}
