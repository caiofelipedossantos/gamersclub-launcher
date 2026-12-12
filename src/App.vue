<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import type { UnlistenFn } from "@tauri-apps/api/event";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Info,
  LayoutDashboard,
  LoaderCircle,
  RadioTower,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Swords,
  Trophy,
  UserRound,
  Users,
  X,
  Zap,
} from "lucide-vue-next";
import DebuggerView from "./components/DebuggerView.vue";
import MatchHistoryView from "./components/MatchHistoryView.vue";
import PlayerProfileView from "./components/PlayerProfileView.vue";
import PlayerSearchView from "./components/PlayerSearchView.vue";
import {
  clearGcCookies,
  fetchPlayerProfile,
  getPlayerCard,
  onAuthStatus,
  onAuthSuccess,
  restoreSession,
  setManualCookies,
  startSteamLogin,
  syncLoginWindowCookies,
} from "./services/gcLauncher";
import type {
  AuthCookies,
  LogEntry,
  PlayerCard,
  PlayerProfileBundle,
} from "./types/gc";

type TabView = "lobby" | "injection" | "logs" | "debuger" | "profile" | "search" | "matches";

interface LobbyItem {
  id: number;
  team: string;
  captain: string;
  level: number;
  map: string;
  slots: string;
  ping: number;
  wr: string;
  kd: string;
  badge: string;
}

interface ToastItem {
  id: number;
  message: string;
  type: "success" | "info" | "error" | "warn";
}

const initialLobbies: LobbyItem[] = [
  { id: 1, team: "No Scope Allowed", captain: "s1mplezin", level: 20, map: "Mirage", slots: "4/5", ping: 12, wr: "64%", kd: "1.32", badge: "SÉRIO" },
  { id: 2, team: "Clutch or Kick", captain: "xNando", level: 18, map: "Inferno", slots: "3/5", ping: 18, wr: "58%", kd: "1.18", badge: "COMPETITIVO" },
  { id: 3, team: "Ancient Warriors", captain: "L0rdV", level: 19, map: "Ancient", slots: "4/5", ping: 24, wr: "61%", kd: "1.24", badge: "SÉRIO" },
  { id: 4, team: "Eco Round Club", captain: "deagle.exe", level: 16, map: "Nuke", slots: "2/5", ping: 9, wr: "52%", kd: "1.05", badge: "CASUAL" },
  { id: 5, team: "Rush B Academy", captain: "Bielzera", level: 20, map: "Anubis", slots: "4/5", ping: 31, wr: "67%", kd: "1.41", badge: "SÉRIO" },
  { id: 6, team: "Last Bullet", captain: "M4A1-S", level: 17, map: "Overpass", slots: "3/5", ping: 15, wr: "55%", kd: "1.12", badge: "COMPETITIVO" },
];

const activeView = ref<TabView>("lobby");
const devMenuOpen = ref(false);
const searchQuery = ref("");

// Prototype orchestration state
const steamConnected = ref(false);
const steamBusy = ref("");
const acActive = ref(false);
const acBusy = ref("");
const csRunning = ref(false);
const csBusy = ref("");
const preparing = ref(false);
const prepareDone = ref(false);
const globalProgress = ref(0);

// Toggles & Injection settings
const focusMode = ref(false);
const autoAccept = ref(true);
const statsEnabled = ref(false);
const autoInitIntegration = ref(true);
const realtimeMonitor = ref(true);
const execProfile = ref("Competitivo · Padrão");
const monitorPriority = ref("Normal");

// Modal state
const selectedLobby = ref<LobbyItem | null>(null);
const connectingLobby = ref(false);
const lobbyConnected = ref(false);

// Toasts & Logs
const toasts = ref<ToastItem[]>([]);
const logs = ref<LogEntry[]>([]);
let nextLogId = 1;
let nextToastId = 1;

// Real Auth & API State (migrated to DEBUGER)
const cookies = ref<AuthCookies | null>(null);
const profile = ref<PlayerProfileBundle | null>(null);
const authStage = ref<string>("idle");
const authMessage = ref<string>("Desconectado. Clique em Entrar com a Steam.");
const loadingProfile = ref(false);
const clearingCookies = ref(false);
const viewedPlayerCard = ref<PlayerCard | null>(null);
const viewedIsOwnProfile = ref(true);

let unlistenStatus: UnlistenFn | null = null;
let unlistenSuccess: UnlistenFn | null = null;

const isAuthenticated = computed(() => Boolean(cookies.value?.cookieHeader));
const realPlayer = computed(() => profile.value?.rankedEligibility.data.player ?? null);
const playerCard = computed(() => profile.value?.playerCard ?? null);
const playerDisplayName = computed(() => {
  if (playerCard.value?.playerNick) return playerCard.value.playerNick;
  if (playerCard.value?.name) return playerCard.value.name;
  if (realPlayer.value) return `Player #${realPlayer.value.id}`;
  return "Desconectado";
});
const playerLevel = computed(
  () => playerCard.value?.level ?? realPlayer.value?.level ?? "-"
);
const playerIsPrime = computed(
  () => playerCard.value?.isPrime ?? realPlayer.value?.prime ?? false
);
const playerIsVerified = computed(
  () => playerCard.value?.verified ?? realPlayer.value?.verified ?? false
);
const playerAvatarUrl = computed(() => playerCard.value?.avatar ?? null);
const allServicesReady = computed(() => steamConnected.value && acActive.value && csRunning.value);

const filteredLobbies = computed(() => {
  const q = searchQuery.value.toLowerCase().trim();
  if (!q) return initialLobbies;
  return initialLobbies.filter((l) =>
    `${l.team} ${l.captain} ${l.map}`.toLowerCase().includes(q)
  );
});

const connectUri = computed(() => {
  if (!selectedLobby.value) return "steam://connect/...";
  const lastOctet = ((selectedLobby.value.id * 13) % 200) + 20;
  return `steam://connect/45.189.72.${lastOctet}:27015`;
});

function addLog(level: LogEntry["level"], message: string, detail?: string) {
  const timestamp = new Date().toLocaleTimeString("pt-BR", { hour12: false });
  logs.value.unshift({
    id: nextLogId++,
    timestamp,
    level,
    message,
    detail,
  });
  if (logs.value.length > 150) logs.value.pop();
}

function notify(message: string, type: ToastItem["type"] = "success") {
  const id = nextToastId++;
  toasts.value.push({ id, message, type });
  addLog(type, message);
  setTimeout(() => {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }, 3400);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function startAC() {
  if (acActive.value || acBusy.value) return;
  acBusy.value = "Iniciando driver...";
  notify("Inicializando GC Anti-Cheat...", "info");
  await wait(1200);
  acBusy.value = "";
  acActive.value = true;
  notify("GC Anti-Cheat iniciado. Driver pronto.", "success");
}

async function openCS2() {
  if (csRunning.value || csBusy.value) return;
  if (!steamConnected.value) {
    notify("Conecte à Steam antes de abrir o CS2.", "warn");
    return;
  }
  csBusy.value = "Iniciando jogo...";
  notify("Solicitando inicialização do Counter-Strike 2...", "info");
  await wait(1100);
  csBusy.value = "";
  csRunning.value = true;
  notify("CS2 está rodando (simulação).", "success");
}

async function prepareEnvironment() {
  if (preparing.value) return;
  preparing.value = true;
  prepareDone.value = false;
  globalProgress.value = 0;
  notify("Preparando ambiente competitivo...", "info");

  if (!steamConnected.value) {
    notify("Etapa 1/3 · Steam", "info");
    steamBusy.value = "Conectando...";
    await wait(800);
    steamBusy.value = "";
    steamConnected.value = true;
  }
  globalProgress.value = 33.3;

  if (!acActive.value) {
    notify("Etapa 2/3 · GC Anti-Cheat", "info");
    acBusy.value = "Iniciando driver...";
    await wait(1100);
    acBusy.value = "";
    acActive.value = true;
  }
  globalProgress.value = 66.6;

  if (!csRunning.value) {
    notify("Etapa 3/3 · Counter-Strike 2", "info");
    csBusy.value = "Iniciando jogo...";
    await wait(1000);
    csBusy.value = "";
    csRunning.value = true;
  }
  globalProgress.value = 100;

  notify("Ambiente pronto. Boa partida!", "success");
  preparing.value = false;
  prepareDone.value = true;
  setTimeout(() => {
    prepareDone.value = false;
  }, 2200);
}

function toggleFocus() {
  focusMode.value = !focusMode.value;
  notify(`Modo Foco ${focusMode.value ? "ativado" : "desativado"}.`, "info");
}

function toggleAuto() {
  autoAccept.value = !autoAccept.value;
  notify(`Auto-Accept ${autoAccept.value ? "ativado" : "desativado"}.`, "info");
}

function toggleStats() {
  statsEnabled.value = !statsEnabled.value;
  notify(`Stats Avançados ${statsEnabled.value ? "ativado" : "desativado"}.`, "info");
}

function openOwnProfile() {
  if (!playerCard.value && !realPlayer.value) {
    activeView.value = "debuger";
    return;
  }
  viewedPlayerCard.value = null;
  viewedIsOwnProfile.value = true;
  activeView.value = "profile";
}

async function openOtherPlayerProfile(playerId: string) {
  loadingProfile.value = true;
  addLog("info", `Consultando GET /api/player-card/${playerId}...`);
  try {
    const card = await getPlayerCard(playerId);
    viewedPlayerCard.value = card;
    viewedIsOwnProfile.value = playerId === profile.value?.playerId;
    activeView.value = "profile";
    addLog("success", `Perfil do jogador #${playerId} carregado.`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    notify(`Erro ao carregar perfil #${playerId}: ${msg}`, "error");
    addLog("error", `Falha ao carregar /api/player-card/${playerId}`, msg);
  } finally {
    loadingProfile.value = false;
  }
}

function selectDevView(view: "injection" | "logs" | "debuger") {
  activeView.value = view;
  devMenuOpen.value = false;
}

function joinLobby(lobby: LobbyItem) {
  selectedLobby.value = lobby;
  connectingLobby.value = false;
  lobbyConnected.value = false;
  addLog("info", `Solicitação de conexão preparada para ${lobby.team}.`);
}

function confirmJoin() {
  if (!selectedLobby.value) return;
  if (!steamConnected.value) {
    notify("A Steam precisa estar conectada para entrar na sala.", "warn");
    return;
  }
  connectingLobby.value = true;
  setTimeout(() => {
    connectingLobby.value = false;
    lobbyConnected.value = true;
    notify(`Conexão com ${selectedLobby.value?.team} solicitada (simulação).`, "success");
    setTimeout(() => {
      selectedLobby.value = null;
    }, 1200);
  }, 900);
}

function clearLogs() {
  logs.value = [];
  notify("Logs da sessão limpos.", "info");
}

// Real Auth & API Handlers
async function handleFetchProfile() {
  loadingProfile.value = true;
  addLog("info", "Consultando GET /api/player/ranked-eligibility...");
  try {
    const result = await fetchPlayerProfile();
    profile.value = result;
    steamConnected.value = true;
    addLog(
      "success",
      `Player ID obtido: ${result.playerId}. Card carregado via /api/player-card/${result.playerId}.`
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    addLog("error", "Falha ao carregar dados do jogador", msg);
  } finally {
    loadingProfile.value = false;
  }
}

async function handleStartLogin() {
  authStage.value = "opening";
  authMessage.value = "Abrindo fluxo de login Steam...";
  addLog("info", "Iniciando login em https://gamersclub.com.br/auth?redirect=/lobby");
  try {
    await startSteamLogin();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    authStage.value = "error";
    authMessage.value = msg;
    addLog("error", "Erro ao abrir janela de login", msg);
  }
}

async function handleSyncCookies() {
  try {
    const synced = await syncLoginWindowCookies();
    cookies.value = synced;
    addLog("success", "Cookies sincronizados da janela de login.");
    await handleFetchProfile();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    addLog("warn", "Sincronização manual", msg);
  }
}

async function handleSaveManualCookies(cookieHeader: string) {
  try {
    const saved = await setManualCookies(cookieHeader);
    cookies.value = saved;
    authStage.value = "authenticated";
    authMessage.value = "Cookie manual configurado.";
    addLog("success", "Cookie manual salvo na sessão.");
    await handleFetchProfile();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    addLog("error", "Cookie manual inválido", msg);
  }
}

async function handleClearGcCookies() {
  clearingCookies.value = true;
  addLog("info", "Limpando todos os cookies e dados de sessão salvos...");
  try {
    await clearGcCookies();
    cookies.value = null;
    profile.value = null;
    steamConnected.value = false;
    authStage.value = "idle";
    authMessage.value = "Todos os cookies e sessões foram removidos.";
    addLog("success", "Todos os cookies e dados do perfil foram limpos.");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    addLog("error", "Falha ao limpar cookies", msg);
  } finally {
    clearingCookies.value = false;
  }
}

onMounted(async () => {
  addLog("info", "GC HUB Launcher iniciado. Ambiente local aguardando preparação.");

  unlistenStatus = await onAuthStatus((ev) => {
    authStage.value = ev.stage;
    authMessage.value = ev.message;
    addLog("info", `[${ev.stage}] ${ev.message}`, ev.url ?? undefined);
  });

  unlistenSuccess = await onAuthSuccess(async (capturedCookies) => {
    cookies.value = capturedCookies;
    authStage.value = "authenticated";
    authMessage.value = "Autenticado na Gamers Club!";
    steamConnected.value = true;
    notify("Login na Gamers Club concluído!", "success");
    await handleFetchProfile();
  });

  try {
    const saved = await restoreSession();
    if (saved) {
      cookies.value = saved.cookies;
      authStage.value = "authenticated";
      authMessage.value = "Sessão restaurada dos cookies salvos.";
      steamConnected.value = true;

      if (saved.cachedProfile) {
        profile.value = saved.cachedProfile;
        addLog(
          "success",
          `Dados em cache carregados para Player #${saved.cachedProfile.playerId}.`
        );
      }

      // Atualiza dados dinâmicos em segundo plano usando os cookies armazenados
      await handleFetchProfile();
    }
  } catch {
    // Executando fora do Tauri
  }
});

onUnmounted(() => {
  unlistenStatus?.();
  unlistenSuccess?.();
});
</script>

<template>
  <div class="app-shell" :class="{ 'focus-mode': focusMode }">
    <!-- Header -->
    <header class="titlebar" style="height: 54px; padding: 0 18px; background: #141518">
      <div style="display: flex; align-items: center; gap: 12px">
        <div
          style="
            width: 34px;
            height: 34px;
            border-radius: 10px;
            background: #f5a623;
            color: #171717;
            display: flex;
            align-items: center;
            justify-content: center;
            font-weight: 900;
            font-size: 15px;
            font-style: italic;
            flex-shrink: 0;
          "
        >
          GC
        </div>
        <div style="line-height: 1.15">
          <div style="font-weight: 900; letter-spacing: 0.12em; font-size: 13px; color: #f4f4f5">
            GAMERS<span style="color: #f5a623">CLUB</span>
          </div>
          <div style="font-size: 9px; letter-spacing: 0.22em; color: #92949b; margin-top: 2px">
            COMPETITIVE HUB
          </div>
        </div>
      </div>

      <nav class="nav-tabs" style="gap: 4px">
        <button
          class="tab"
          style="height: 54px"
          :class="{ active: activeView === 'lobby' }"
          @click="activeView = 'lobby'; devMenuOpen = false"
        >
          LOBBY
        </button>

        <div style="position: relative; height: 100%; display: flex; align-items: center">
          <button
            class="tab"
            style="height: 54px; display: inline-flex; align-items: center; gap: 6px"
            :class="{ active: activeView === 'injection' || activeView === 'logs' || activeView === 'debuger' }"
            @click="devMenuOpen = !devMenuOpen"
          >
            <Code2 :size="14" />
            <span>DESENVOLVEDOR</span>
            <ChevronDown :size="13" />
          </button>

          <div
            v-if="devMenuOpen"
            class="panel"
            style="
              position: absolute;
              top: 52px;
              right: 0;
              min-width: 200px;
              padding: 6px;
              z-index: 60;
              display: flex;
              flex-direction: column;
              gap: 3px;
              box-shadow: 0 14px 32px rgba(0, 0, 0, 0.55);
            "
          >
            <button
              class="sidebar-btn"
              style="font-size: 12px; padding: 8px 10px"
              :class="{ active: activeView === 'injection' }"
              @click="selectDevView('injection')"
            >
              Config. de Injeção
            </button>
            <button
              class="sidebar-btn"
              style="font-size: 12px; padding: 8px 10px"
              :class="{ active: activeView === 'logs' }"
              @click="selectDevView('logs')"
            >
              Logs do Sistema
            </button>
            <button
              class="sidebar-btn"
              style="font-size: 12px; padding: 8px 10px"
              :class="{ active: activeView === 'debuger' }"
              @click="selectDevView('debuger')"
            >
              Debuger
            </button>
          </div>
        </div>
      </nav>

      <div style="display: flex; align-items: center; gap: 10px">
        <button
          class="btn-secondary"
          style="
            border-color: rgba(245, 166, 35, 0.35);
            color: #f5a623;
            background: rgba(245, 166, 35, 0.08);
            padding: 8px 14px;
            font-size: 12px;
          "
          @click="activeView = 'search'; devMenuOpen = false"
        >
          <Search :size="14" />
          Buscar jogadores
        </button>
      </div>
    </header>

    <!-- Orchestration / status control bar -->
    <section class="control-shell">
      <div class="control-inner">
        <div class="system-group">
          <span class="mono system-tag">SYSTEM</span>

          <div class="status-pill">
            <span class="dot" :class="{ on: steamConnected, busy: Boolean(steamBusy) }"></span>
            <div>
              <div class="pill-title">STEAM</div>
              <div class="mono pill-sub">
                {{ steamBusy || (steamConnected ? "Conectado" : "Desconectado") }}
              </div>
            </div>
          </div>

          <div class="status-pill">
            <span class="dot" :class="{ on: acActive, busy: Boolean(acBusy) }"></span>
            <div style="flex: 1">
              <div class="pill-title">GC ANTI-CHEAT</div>
              <div class="mono pill-sub">{{ acBusy || (acActive ? "Ativo" : "Parado") }}</div>
            </div>
            <button v-if="!acActive" class="pill-action" :disabled="Boolean(acBusy)" @click="startAC">
              {{ acBusy ? "Iniciando..." : "Iniciar AC" }}
            </button>
          </div>

          <div class="status-pill">
            <span class="dot" :class="{ on: csRunning, busy: Boolean(csBusy) }"></span>
            <div style="flex: 1">
              <div class="pill-title">CS2.EXE</div>
              <div class="mono pill-sub">{{ csBusy || (csRunning ? "Rodando" : "Fechado") }}</div>
            </div>
            <button v-if="!csRunning" class="pill-action" :disabled="Boolean(csBusy)" @click="openCS2">
              {{ csBusy ? "Abrindo..." : "Abrir CS2" }}
            </button>
          </div>
        </div>

        <div class="divider-v"></div>

        <div class="toggles-group">
          <div class="toggle-item">
            <button class="switch" role="switch" :aria-checked="focusMode" @click="toggleFocus">
              <span></span>
            </button>
            <span class="toggle-label">Modo Foco</span>
          </div>
          <div class="toggle-item">
            <button class="switch" role="switch" :aria-checked="autoAccept" @click="toggleAuto">
              <span></span>
            </button>
            <span class="toggle-label">Auto-Accept</span>
          </div>
          <div class="toggle-item">
            <button class="switch" role="switch" :aria-checked="statsEnabled" @click="toggleStats">
              <span></span>
            </button>
            <span class="toggle-label">Stats Avançados</span>
          </div>
        </div>

        <div class="control-right">
          <div class="ready-box">
            <div class="mono ready-kicker">READY CHECK</div>
            <div class="ready-text" :class="{ ready: allServicesReady }">
              {{ allServicesReady ? "Todos os serviços operacionais" : "Ambiente não preparado" }}
            </div>
          </div>
          <button class="cta" :disabled="preparing" @click="prepareEnvironment">
            <LoaderCircle v-if="preparing" :size="15" />
            <Check v-else-if="prepareDone" :size="15" />
            <Zap v-else :size="15" />
            <span>{{
              preparing ? "PREPARANDO..." : prepareDone ? "AMBIENTE PRONTO" : "PREPARAR AMBIENTE"
            }}</span>
          </button>
        </div>
      </div>
      <div class="progress">
        <i :style="{ width: globalProgress + '%' }"></i>
      </div>
    </section>

    <!-- Main app surface -->
    <main class="main-surface">
      <aside class="sidebar">
        <div class="sidebar-menu">
          <button
            class="sidebar-btn"
            :class="{ active: activeView === 'lobby' }"
            @click="activeView = 'lobby'"
          >
            <LayoutDashboard :size="18" />
            <span>Início</span>
          </button>
          <button
            class="sidebar-btn"
            :class="{ active: activeView === 'matches' }"
            @click="activeView = 'matches'"
          >
            <Swords :size="18" />
            <span>Estatísticas</span>
          </button>
          <button class="sidebar-btn" @click="notify('Rankings competitivos em breve.', 'info')">
            <Trophy :size="18" />
            <span>Rankings</span>
          </button>
          <button
            class="sidebar-btn"
            :class="{ active: activeView === 'search' }"
            @click="activeView = 'search'"
          >
            <Users :size="18" />
            <span>Jogadores</span>
          </button>

          <div
            style="
              padding: 16px 12px 6px;
              font-size: 10px;
              text-transform: uppercase;
              letter-spacing: 0.2em;
              color: #92949b;
            "
          >
            Conta
          </div>
          <button
            class="sidebar-btn"
            :class="{ active: activeView === 'profile' }"
            @click="openOwnProfile"
          >
            <UserRound :size="18" />
            <span>Meu perfil</span>
          </button>
        </div>

        <div class="sidebar-footer">
          <div class="profile-chip" style="cursor: pointer" @click="openOwnProfile">
            <img
              v-if="playerAvatarUrl"
              :src="playerAvatarUrl"
              :alt="playerDisplayName"
              style="
                width: 34px;
                height: 34px;
                border-radius: 999px;
                object-fit: cover;
                border: 1px solid rgba(245, 166, 35, 0.45);
                flex-shrink: 0;
              "
            />
            <div v-else class="avatar-circle">
              {{ realPlayer ? playerDisplayName.slice(0, 2).toUpperCase() : "CF" }}
            </div>
            <div style="min-width: 0; flex: 1">
              <div
                style="
                  display: flex;
                  align-items: center;
                  gap: 4px;
                  font-size: 12px;
                  font-weight: 600;
                  color: #f4f4f5;
                "
              >
                <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap">
                  {{ playerDisplayName }}
                </span>
                <CheckCircle2
                  v-if="realPlayer && playerIsVerified"
                  :size="12"
                  title="Verificado"
                  style="color: #38bdf8; flex-shrink: 0"
                />
              </div>
              <div style="font-size: 10px; color: #92949b; margin-top: 2px">
                <template v-if="realPlayer">
                  Nível {{ playerLevel }} · {{ playerIsPrime ? "Prime" : "Free" }}
                </template>
                <template v-else>
                  Clique p/ entrar
                </template>
              </div>
            </div>
            <ChevronDown :size="15" style="color: #92949b; margin-left: auto; flex-shrink: 0" />
          </div>

          <button
            class="sidebar-btn"
            :class="{ active: activeView === 'injection' }"
            @click="activeView = 'injection'"
          >
            <Settings :size="18" />
            <span>Configurações</span>
          </button>
        </div>
      </aside>

      <section class="view-host">
        <!-- LOBBY GC (sem iframe, usando os cards do protótipo) -->
        <div v-if="activeView === 'lobby'" class="scroll-area" style="flex: 1; padding: 24px">
          <div style="max-width: 1180px; margin: 0 auto">
            <div class="lobby-toolbar">
              <div>
                <div class="tag" style="color: #a3e635">COMPETITIVE LOBBIES</div>
                <h2 style="font-size: 22px; font-weight: 800; margin: 4px 0 0">
                  Salas disponíveis<span style="color: #a3e635">.</span>
                </h2>
              </div>
              <div style="display: flex; align-items: center; gap: 10px">
                <input
                  v-model="searchQuery"
                  class="search-input"
                  placeholder="Filtrar por time, capitão ou mapa..."
                />
                <span
                  class="tag"
                  style="
                    padding: 7px 11px;
                    border-radius: 7px;
                    background: #121822;
                    border: 1px solid #26303f;
                    color: #a3e635;
                  "
                >
                  {{ String(filteredLobbies.length).padStart(2, "0") }} SALAS
                </span>
              </div>
            </div>

            <div class="lobby-grid">
              <article v-for="l in filteredLobbies" :key="l.id" class="lobby-card">
                <div class="map-art" :class="`map-${l.map.toLowerCase()}`">
                  <span
                    class="tag"
                    style="
                      position: absolute;
                      top: 10px;
                      right: 10px;
                      background: rgba(0, 0, 0, 0.45);
                      border: 1px solid rgba(255, 255, 255, 0.12);
                      border-radius: 5px;
                      padding: 3px 7px;
                      color: rgba(255, 255, 255, 0.85);
                    "
                  >
                    {{ l.badge }}
                  </span>
                  <span class="map-label">{{ l.map }}</span>
                </div>

                <div style="padding: 14px">
                  <div style="display: flex; align-items: flex-start; justify-content: space-between; gap: 8px">
                    <div style="min-width: 0">
                      <h3 style="font-size: 13px; font-weight: 800; color: #f1f5f9; margin: 0">
                        {{ l.team }}
                      </h3>
                      <p style="font-size: 10px; color: #64748b; margin: 4px 0 0">
                        Capitão <span style="color: #cbd5e1">{{ l.captain }}</span>
                      </p>
                    </div>
                    <span
                      class="tag"
                      style="
                        border-radius: 5px;
                        background: #27313e;
                        padding: 4px 8px;
                        color: #7dd3fc;
                        flex-shrink: 0;
                      "
                    >
                      LVL {{ l.level }}
                    </span>
                  </div>

                  <div
                    style="
                      display: grid;
                      grid-template-columns: repeat(3, 1fr);
                      gap: 8px;
                      margin-top: 14px;
                      padding: 10px 0;
                      border-top: 1px solid #293340;
                      border-bottom: 1px solid #293340;
                    "
                  >
                    <div>
                      <div class="tag" style="color: #64748b">VAGAS</div>
                      <div class="mono" style="font-size: 11px; font-weight: 700; color: #e2e8f0; margin-top: 3px">
                        {{ l.slots }}
                      </div>
                    </div>
                    <div>
                      <div class="tag" style="color: #64748b">PING</div>
                      <div class="mono" style="font-size: 11px; font-weight: 700; color: #bef264; margin-top: 3px">
                        {{ l.ping }}ms
                      </div>
                    </div>
                    <div>
                      <div class="tag" style="color: #64748b">MAPA</div>
                      <div style="font-size: 11px; font-weight: 700; color: #e2e8f0; margin-top: 3px">
                        {{ l.map }}
                      </div>
                    </div>
                  </div>

                  <div
                    v-if="statsEnabled"
                    class="mono"
                    style="
                      display: flex;
                      align-items: center;
                      justify-content: space-between;
                      padding: 8px 0 0;
                      font-size: 10px;
                      color: #94a3b8;
                    "
                  >
                    <span>Winrate: <b style="color: #bef264">{{ l.wr }}</b></span>
                    <span>K/D Médio: <b style="color: #e2e8f0">{{ l.kd }}</b></span>
                  </div>

                  <button
                    style="
                      width: 100%;
                      margin-top: 12px;
                      border-radius: 7px;
                      background: #293b2a;
                      border: 1px solid rgba(132, 204, 22, 0.25);
                      color: #bef264;
                      padding: 9px 10px;
                      font-size: 10px;
                      font-weight: 800;
                      letter-spacing: 0.1em;
                      display: inline-flex;
                      align-items: center;
                      justify-content: center;
                      gap: 5px;
                    "
                    @click="joinLobby(l)"
                  >
                    ENTRAR NA SALA
                    <ArrowUpRight :size="13" />
                  </button>
                </div>
              </article>
            </div>
          </div>
        </div>

        <!-- CONFIG. DE INJEÇÃO -->
        <div v-else-if="activeView === 'injection'" class="scroll-area" style="flex: 1; padding: 28px">
          <div style="max-width: 880px; margin: 0 auto">
            <div class="tag" style="color: #a3e635">CONFIGURAÇÃO / AMBIENTE LOCAL</div>
            <h2 style="font-size: 24px; font-weight: 800; margin: 6px 0 0">
              Configurações de injeção<span style="color: #a3e635">.</span>
            </h2>
            <p style="font-size: 12px; color: #64748b; margin: 8px 0 0">
              Painel demonstrativo de preferências do launcher. Nenhuma injeção ou alteração no processo do jogo é executada.
            </p>

            <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-top: 24px">
              <div class="panel" style="padding: 20px">
                <div style="display: flex; align-items: center; gap: 12px">
                  <div
                    style="
                      width: 36px;
                      height: 36px;
                      border-radius: 8px;
                      background: rgba(56, 189, 248, 0.12);
                      color: #7dd3fc;
                      display: grid;
                      place-items: center;
                    "
                  >
                    <ShieldCheck :size="18" />
                  </div>
                  <div>
                    <div style="font-size: 14px; font-weight: 700">Integração GC</div>
                    <div style="font-size: 11px; color: #64748b">Camada de compatibilidade</div>
                  </div>
                  <span class="tag" style="margin-left: auto; color: #fbbf24">SIMULADO</span>
                </div>
                <div style="margin-top: 20px; display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: #94a3b8">
                  <span>Inicialização automática</span>
                  <button
                    class="switch"
                    role="switch"
                    :aria-checked="autoInitIntegration"
                    @click="autoInitIntegration = !autoInitIntegration"
                  >
                    <span></span>
                  </button>
                </div>
              </div>

              <div class="panel" style="padding: 20px">
                <div style="display: flex; align-items: center; gap: 12px">
                  <div
                    style="
                      width: 36px;
                      height: 36px;
                      border-radius: 8px;
                      background: rgba(163, 230, 53, 0.12);
                      color: #bef264;
                      display: grid;
                      place-items: center;
                    "
                  >
                    <Activity :size="18" />
                  </div>
                  <div>
                    <div style="font-size: 14px; font-weight: 700">Monitor de processos</div>
                    <div style="font-size: 11px; color: #64748b">Verificação de estado local</div>
                  </div>
                  <span class="tag" style="margin-left: auto; color: #a3e635">ATIVO</span>
                </div>
                <div style="margin-top: 20px; display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: #94a3b8">
                  <span>Monitoramento em tempo real</span>
                  <button
                    class="switch"
                    role="switch"
                    :aria-checked="realtimeMonitor"
                    @click="realtimeMonitor = !realtimeMonitor"
                  >
                    <span></span>
                  </button>
                </div>
              </div>

              <div class="panel" style="padding: 20px; grid-column: span 2">
                <div style="display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 700">
                  <SlidersHorizontal :size="16" style="color: #94a3b8" />
                  <span>Parâmetros de inicialização</span>
                </div>
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-top: 18px">
                  <label style="font-size: 11px; color: #94a3b8">
                    Perfil de execução
                    <select
                      v-model="execProfile"
                      style="
                        margin-top: 8px;
                        width: 100%;
                        border-radius: 7px;
                        background: #0b1017;
                        border: 1px solid #2b3542;
                        padding: 10px;
                        font-size: 12px;
                        color: #e2e8f0;
                      "
                    >
                      <option>Competitivo · Padrão</option>
                      <option>Baixa latência</option>
                      <option>Diagnóstico</option>
                    </select>
                  </label>
                  <label style="font-size: 11px; color: #94a3b8">
                    Prioridade de monitoramento
                    <select
                      v-model="monitorPriority"
                      style="
                        margin-top: 8px;
                        width: 100%;
                        border-radius: 7px;
                        background: #0b1017;
                        border: 1px solid #2b3542;
                        padding: 10px;
                        font-size: 12px;
                        color: #e2e8f0;
                      "
                    >
                      <option>Normal</option>
                      <option>Alta</option>
                      <option>Somente eventos críticos</option>
                    </select>
                  </label>
                </div>
                <div style="margin-top: 18px; display: flex; justify-content: flex-end">
                  <button
                    style="
                      border: none;
                      border-radius: 7px;
                      background: #283746;
                      color: #f1f5f9;
                      padding: 9px 16px;
                      font-size: 10px;
                      font-weight: 700;
                    "
                    @click="notify('Preferências salvas nesta sessão.', 'success')"
                  >
                    SALVAR PREFERÊNCIAS
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- LOGS DO SISTEMA -->
        <div v-else-if="activeView === 'logs'" style="flex: 1; min-height: 0; display: flex; flex-direction: column; padding: 24px">
          <div style="display: flex; align-items: center; justify-content: space-between">
            <div>
              <div class="tag" style="color: #a3e635">DIAGNÓSTICO / EVENTOS</div>
              <h2 style="font-size: 24px; font-weight: 800; margin: 6px 0 0">
                Logs do sistema<span style="color: #a3e635">.</span>
              </h2>
            </div>
            <button class="btn-secondary" @click="clearLogs">Limpar logs</button>
          </div>

          <div
            class="panel"
            style="margin-top: 18px; flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden"
          >
            <div
              style="
                height: 40px;
                padding: 0 16px;
                display: flex;
                align-items: center;
                gap: 8px;
                border-bottom: 1px solid #29313d;
                background: #141a23;
              "
            >
              <span style="width: 8px; height: 8px; border-radius: 999px; background: #f87171"></span>
              <span style="width: 8px; height: 8px; border-radius: 999px; background: #fbbf24"></span>
              <span style="width: 8px; height: 8px; border-radius: 999px; background: #a3e635"></span>
              <span class="mono" style="font-size: 10px; color: #64748b; margin-left: 8px">
                gc-hub://system/session.log
              </span>
              <span class="tag" style="margin-left: auto; color: #475569">LIVE OUTPUT</span>
            </div>
            <div class="scroll-area mono" style="flex: 1; padding: 16px; display: flex; flex-direction: column; gap: 8px; font-size: 11px">
              <div v-for="entry in logs" :key="entry.id" style="display: flex; gap: 12px">
                <span style="color: #475569">[{{ entry.timestamp }}]</span>
                <span
                  :style="{
                    color:
                      entry.level === 'error'
                        ? '#f87171'
                        : entry.level === 'success'
                          ? '#a3e635'
                          : entry.level === 'warn'
                            ? '#fcd34d'
                            : '#7dd3fc',
                  }"
                >
                  {{ entry.level.toUpperCase() }}
                </span>
                <span style="color: #cbd5e1">
                  {{ entry.message }}
                  <span v-if="entry.detail" style="color: #64748b"> — {{ entry.detail }}</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        <!-- HISTÓRICO DE PARTIDAS (/api/box/history) -->
        <MatchHistoryView
          v-else-if="activeView === 'matches'"
          :player-id="profile?.playerId ?? null"
          :is-authenticated="isAuthenticated"
          @notify="(msg, type) => notify(msg, type ?? 'info')"
          @open-debuger="activeView = 'debuger'"
        />

        <!-- BUSCA DE JOGADORES (pesquisa.html) -->
        <PlayerSearchView
          v-else-if="activeView === 'search'"
          :is-authenticated="isAuthenticated"
          @open-profile="openOtherPlayerProfile"
          @notify="(msg, type) => notify(msg, type ?? 'info')"
          @open-debuger="activeView = 'debuger'"
        />

        <!-- PERFIL DO JOGADOR (componente reutilizável) -->
        <PlayerProfileView
          v-else-if="activeView === 'profile'"
          :player-card="viewedPlayerCard ?? playerCard"
          :is-own-profile="viewedIsOwnProfile"
          :loading="loadingProfile"
          @back="activeView = viewedPlayerCard ? 'search' : 'lobby'"
          @notify="(msg) => notify(msg, 'info')"
          @open-debuger="activeView = 'debuger'"
        />

        <!-- DEBUGER (recurso atual migrado) -->
        <DebuggerView
          v-else-if="activeView === 'debuger'"
          :cookies="cookies"
          :profile="profile"
          :auth-stage="authStage"
          :auth-message="authMessage"
          :loading-profile="loadingProfile"
          :clearing-cookies="clearingCookies"
          :logs="logs"
          @start-login="handleStartLogin"
          @sync-cookies="handleSyncCookies"
          @fetch-profile="handleFetchProfile"
          @clear-cookies="handleClearGcCookies"
          @save-manual-cookies="handleSaveManualCookies"
        />
      </section>
    </main>

    <footer class="footer-bar mono">
      <div style="display: flex; align-items: center; gap: 16px">
        <span style="display: flex; align-items: center; gap: 6px">
          <span style="width: 6px; height: 6px; border-radius: 999px; background: #a3e635"></span>
          LAUNCHER ONLINE
        </span>
        <span>BUILD 1.0.0-DEV</span>
        <span>REGION: SA-EAST-1</span>
      </div>
      <div style="display: flex; align-items: center; gap: 12px">
        <span>LATÊNCIA <b style="color: #94a3b8">12ms</b></span>
        <span>© GC HUB</span>
      </div>
    </footer>

    <!-- Toast notifications -->
    <div class="toast-stack">
      <div v-for="t in toasts" :key="t.id" class="panel toast" :class="t.type">
        <CheckCircle2 v-if="t.type === 'success'" :size="15" style="flex-shrink: 0; margin-top: 1px" />
        <AlertCircle v-else-if="t.type === 'error'" :size="15" style="flex-shrink: 0; margin-top: 1px" />
        <AlertTriangle v-else-if="t.type === 'warn'" :size="15" style="flex-shrink: 0; margin-top: 1px" />
        <Info v-else :size="15" style="flex-shrink: 0; margin-top: 1px" />
        <div>{{ t.message }}</div>
      </div>
    </div>

    <!-- Join lobby modal -->
    <div v-if="selectedLobby" class="modal-backdrop" @click.self="selectedLobby = null">
      <div class="panel" style="width: 100%; max-width: 420px; overflow: hidden">
        <div
          style="
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 14px 18px;
            border-bottom: 1px solid #29313d;
          "
        >
          <div style="display: flex; align-items: center; gap: 8px">
            <RadioTower :size="16" style="color: #a3e635" />
            <span style="font-size: 11px; font-weight: 800; letter-spacing: 0.08em">
              CONECTAR À SALA
            </span>
          </div>
          <button
            style="border: none; background: transparent; color: #64748b"
            @click="selectedLobby = null"
          >
            <X :size="16" />
          </button>
        </div>
        <div style="padding: 18px">
          <div class="tag" style="color: #a3e635">STEAM PROTOCOL</div>
          <h3 style="font-size: 18px; font-weight: 700; margin: 6px 0 0">
            {{ selectedLobby.team }} · {{ selectedLobby.map }}
          </h3>
          <p style="font-size: 11px; color: #94a3b8; margin: 4px 0 0">
            O launcher está preparando a solicitação de conexão.
          </p>
          <div
            style="
              margin-top: 14px;
              border-radius: 8px;
              background: #090e14;
              border: 1px solid #29313d;
              padding: 12px;
            "
          >
            <div class="mono" style="font-size: 9px; color: #64748b; margin-bottom: 6px">
              ENDPOINT DE CONEXÃO
            </div>
            <div class="mono" style="font-size: 11px; color: #7dd3fc; word-break: break-all">
              {{ connectUri }}
            </div>
          </div>

          <div
            style="margin-top: 14px; display: flex; align-items: center; gap: 8px; font-size: 11px"
            :style="{ color: lobbyConnected ? '#bef264' : '#fcd34d' }"
          >
            <CheckCircle2 v-if="lobbyConnected" :size="15" />
            <LoaderCircle v-else :size="15" />
            <span>
              {{
                lobbyConnected
                  ? "Solicitação enviada com sucesso."
                  : connectingLobby
                    ? "Abrindo protocolo Steam..."
                    : "Aguardando confirmação..."
              }}
            </span>
          </div>

          <div style="display: flex; gap: 8px; margin-top: 18px">
            <button class="btn-secondary" style="flex: 1" @click="selectedLobby = null">
              CANCELAR
            </button>
            <button
              class="cta"
              style="flex: 1; height: 36px"
              :disabled="connectingLobby || lobbyConnected"
              @click="confirmJoin"
            >
              {{ lobbyConnected ? "CONCLUÍDO" : connectingLobby ? "CONECTANDO..." : "CONECTAR" }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
