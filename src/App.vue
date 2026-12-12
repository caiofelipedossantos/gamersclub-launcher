<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import type { UnlistenFn } from "@tauri-apps/api/event";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Info,
  LayoutDashboard,
  LoaderCircle,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Swords,
  Trophy,
  UserRound,
  Users,
  Zap,
} from "lucide-vue-next";
import DebuggerView from "./components/DebuggerView.vue";
import LobbyView from "./components/LobbyView.vue";
import MatchHistoryView from "./components/MatchHistoryView.vue";
import PlayerProfileView from "./components/PlayerProfileView.vue";
import PlayerSearchView from "./components/PlayerSearchView.vue";
import SocketMonitorView from "./components/SocketMonitorView.vue";
import {
  clearGcCookies,
  fetchPlayerProfile,
  getPlayerCard,
  getWebsocketToken,
  onAuthStatus,
  onAuthSuccess,
  restoreSession,
  setManualCookies,
  startSteamLogin,
  syncLoginWindowCookies,
} from "./services/gcLauncher";
import { useGcSockets } from "./services/gcSocketManager";
import type {
  AuthCookies,
  LogEntry,
  PlayerCard,
  PlayerProfileBundle,
} from "./types/gc";

type TabView = "lobby" | "injection" | "logs" | "debuger" | "socket" | "profile" | "search" | "matches";

interface ToastItem {
  id: number;
  message: string;
  type: "success" | "info" | "error" | "warn";
}

const activeView = ref<TabView>("lobby");
const devMenuOpen = ref(false);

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

const {
  applyLauncherSession,
  connectAll: connectAllSockets,
  disconnectAll: disconnectAllSockets,
  clearCredentials: clearSocketCredentials,
  clearS4State,
} = useGcSockets();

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

function selectDevView(view: "injection" | "logs" | "debuger" | "socket") {
  activeView.value = view;
  devMenuOpen.value = false;
}

function clearLogs() {
  logs.value = [];
  notify("Logs da sessão limpos.", "info");
}

// Real Auth & API Handlers
async function startAutoSockets() {
  if (!cookies.value?.cookieHeader) return;
  try {
    const tokenRes = await getWebsocketToken();
    applyLauncherSession(
      cookies.value.cookieHeader,
      profile.value?.playerId ?? null,
      tokenRes,
      {
        nick: playerCard.value?.playerNick || playerCard.value?.name || undefined,
        level: playerCard.value?.level,
        verified: playerCard.value?.verified,
        prime: playerCard.value?.isPrime,
      }
    );
    await connectAllSockets();
    addLog("success", "Conexões WebSocket (1 → 4) iniciadas automaticamente.");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    addLog("warn", "Falha ao iniciar sockets automaticamente", msg);
  }
}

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
    disconnectAllSockets();
    clearSocketCredentials();
    clearS4State();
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
    await startAutoSockets();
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

      // Atualiza dados dinâmicos em segundo plano e inicia os 4 WebSockets automaticamente
      await handleFetchProfile();
      await startAutoSockets();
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
            :class="{ active: activeView === 'injection' || activeView === 'logs' || activeView === 'debuger' || activeView === 'socket' }"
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
            <button
              class="sidebar-btn"
              style="font-size: 12px; padding: 8px 10px"
              :class="{ active: activeView === 'socket' }"
              @click="selectDevView('socket')"
            >
              Socket GC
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
        <!-- LOBBY GC (/lobbyBeta/listRooms?region=27) -->
        <LobbyView
          v-if="activeView === 'lobby'"
          :is-authenticated="isAuthenticated"
          :player-id="profile?.playerId ?? null"
          @notify="(msg, type) => notify(msg, type ?? 'info')"
          @open-debuger="activeView = 'debuger'"
        />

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

        <!-- SOCKET GC (Desenvolvedor -> Socket GC) -->
        <SocketMonitorView
          v-else-if="activeView === 'socket'"
          :cookies="cookies"
          :player-id="profile?.playerId ?? null"
          :player-card="playerCard"
          :is-authenticated="isAuthenticated"
          @notify="(msg, type) => notify(msg, type ?? 'info')"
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
  </div>
</template>
