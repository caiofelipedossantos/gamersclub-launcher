<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from "vue";
import {
  Crosshair,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
} from "lucide-vue-next";
import {
  clearGcCookies,
  fetchPlayerProfile,
  getSessionCookies,
  logoutSession,
  onAuthStatus,
  onAuthSuccess,
  setManualCookies,
  startSteamLogin,
  syncLoginWindowCookies,
} from "./services/gcLauncher";
import type {
  AuthCookies,
  LogEntry,
  PlayerProfileBundle,
} from "./types/gc";
import type { UnlistenFn } from "@tauri-apps/api/event";

const cookies = ref<AuthCookies | null>(null);
const profile = ref<PlayerProfileBundle | null>(null);
const authStage = ref<string>("idle");
const authMessage = ref<string>("Desconectado. Clique em Entrar com Steam.");
const loadingProfile = ref(false);
const clearingCookies = ref(false);
const manualCookieInput = ref("");
const showManualCookie = ref(false);
const logs = ref<LogEntry[]>([]);

let unlistenStatus: UnlistenFn | null = null;
let unlistenSuccess: UnlistenFn | null = null;
let nextLogId = 1;

function addLog(
  level: LogEntry["level"],
  message: string,
  detail?: string
) {
  const now = new Date().toLocaleTimeString("pt-BR");
  logs.value.unshift({
    id: nextLogId++,
    timestamp: now,
    level,
    message,
    detail,
  });
}

const isAuthenticated = computed(() => Boolean(cookies.value?.cookieHeader));
const player = computed(() => profile.value?.rankedEligibility.data.player ?? null);
const rankeds = computed(() => profile.value?.rankedEligibility.data.rankeds ?? []);

async function handleFetchProfile() {
  loadingProfile.value = true;
  addLog(
    "info",
    "Consultando GET /api/player/ranked-eligibility..."
  );

  try {
    const result = await fetchPlayerProfile();
    profile.value = result;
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
  addLog("info", "Iniciando WebView em https://gcid.gamersclub.gg/pt-br");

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

async function handleSaveManualCookies() {
  try {
    const saved = await setManualCookies(manualCookieInput.value);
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

async function handleLogout() {
  await logoutSession();
  cookies.value = null;
  profile.value = null;
  authStage.value = "idle";
  authMessage.value = "Sessão encerrada.";
  addLog("info", "Sessão local limpa.");
}

async function handleClearGcCookies() {
  clearingCookies.value = true;
  addLog("info", "Limpando todos os cookies e dados de sessão salvos...");
  try {
    await clearGcCookies();
    cookies.value = null;
    profile.value = null;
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
  unlistenStatus = await onAuthStatus((ev) => {
    authStage.value = ev.stage;
    authMessage.value = ev.message;
    addLog("info", `[${ev.stage}] ${ev.message}`, ev.url ?? undefined);
  });

  unlistenSuccess = await onAuthSuccess(async (capturedCookies) => {
    cookies.value = capturedCookies;
    authStage.value = "authenticated";
    authMessage.value = "Autenticado na Gamers Club!";
    addLog(
      "success",
      "Cookies capturados (gclubsess / ory_kratos_session)."
    );
    await handleFetchProfile();
  });

  try {
    const existing = await getSessionCookies();
    if (existing) {
      cookies.value = existing;
      authStage.value = "authenticated";
      authMessage.value = "Sessão ativa restaurada.";
      await handleFetchProfile();
    }
  } catch {
    // Executando fora do runtime Tauri (ex.: preview Vite puro)
  }
});

onUnmounted(() => {
  unlistenStatus?.();
  unlistenSuccess?.();
});
</script>

<template>
  <div class="shell">
    <header class="topbar">
      <div class="brand">
        <div class="brand-badge">
          <Crosshair :size="16" />
        </div>
        <span>GC HUB <span class="accent">//</span> LAUNCHER</span>
      </div>

      <div class="row">
        <span class="badge" :class="isAuthenticated ? 'ok' : 'warn'">
          {{ isAuthenticated ? "SESSÃO ATIVA" : "DESCONECTADO" }}
        </span>
        <button
          v-if="isAuthenticated"
          class="btn-secondary"
          @click="handleLogout"
        >
          <LogOut :size="14" />
          Sair
        </button>
      </div>
    </header>

    <main class="content">
      <!-- Coluna esquerda: Autenticação + Logs -->
      <div class="stack">
        <section class="panel stack">
          <h2 class="panel-title">
            <span>Autenticação Steam → GCID</span>
            <ShieldCheck :size="14" />
          </h2>

          <div class="status-row">
            <span
              class="dot"
              :class="{
                on: isAuthenticated,
                busy: !isAuthenticated && authStage !== 'idle' && authStage !== 'error',
              }"
            ></span>
            <span>{{ authMessage }}</span>
          </div>

          <button class="btn-primary" @click="handleStartLogin">
            <LogIn :size="16" />
            Entrar com a Steam
          </button>

          <div class="row">
            <button
              class="btn-secondary"
              style="flex: 1"
              @click="handleSyncCookies"
            >
              <RefreshCw :size="13" />
              Capturar Cookies
            </button>
            <button
              class="btn-secondary"
              style="flex: 1"
              :disabled="!isAuthenticated || loadingProfile"
              @click="handleFetchProfile"
            >
              <UserCheck :size="13" />
              {{ loadingProfile ? "Buscando..." : "Buscar Perfil" }}
            </button>
          </div>

          <button
            class="btn-secondary"
            style="width: 100%; border-color: rgba(239, 68, 68, 0.35); color: #fca5a5"
            :disabled="clearingCookies"
            @click="handleClearGcCookies"
          >
            <Trash2 :size="13" />
            {{ clearingCookies ? "Limpando tudo..." : "Limpar Todos os Cookies" }}
          </button>

          <div v-if="cookies" class="mono" style="font-size: 11px; color: #94a3b8">
            <div>
              <strong>gclubsess:</strong>
              {{ cookies.gclubsess ? "presente" : "não detectado" }}
            </div>
            <div>
              <strong>ory_kratos_session:</strong>
              {{ cookies.oryKratosSession ? "presente" : "não detectado" }}
            </div>
            <div>
              <strong>cf_clearance:</strong>
              {{ cookies.cfClearance ? "presente" : "não detectado" }}
            </div>
          </div>

          <div>
            <button
              class="btn-secondary"
              style="width: 100%"
              @click="showManualCookie = !showManualCookie"
            >
              {{ showManualCookie ? "Ocultar Cookie Manual" : "Testar com Cookie Manual" }}
            </button>
            <div v-if="showManualCookie" class="stack" style="margin-top: 8px">
              <input
                v-model="manualCookieInput"
                class="input mono"
                placeholder="gclubsess=...; cf_clearance=..."
              />
              <button class="btn-secondary" @click="handleSaveManualCookies">
                Aplicar Cookie & Buscar API
              </button>
            </div>
          </div>
        </section>

        <section class="panel stack">
          <h2 class="panel-title">
            <span>Logs do Fluxo</span>
            <span class="mono">{{ logs.length }}</span>
          </h2>
          <div class="log-list">
            <div
              v-for="entry in logs"
              :key="entry.id"
              class="log-item mono"
              :class="entry.level"
            >
              <div>[{{ entry.timestamp }}] {{ entry.message }}</div>
              <div v-if="entry.detail" style="opacity: 0.75; margin-top: 2px">
                {{ entry.detail }}
              </div>
            </div>
            <div v-if="logs.length === 0" class="mono" style="font-size: 11px; color: #64748b">
              Nenhum evento registrado ainda.
            </div>
          </div>
        </section>
      </div>

      <!-- Coluna direita: Dados do Jogador + Ranked Eligibility + Player Card -->
      <div class="stack">
        <section class="panel stack">
          <h2 class="panel-title">
            <span>Jogador (GET /api/player/ranked-eligibility)</span>
            <span v-if="profile" class="mono accent">ID: {{ profile.playerId }}</span>
          </h2>

          <div v-if="player" class="stack">
            <div class="stat-grid">
              <div class="stat-card">
                <div class="stat-label">Player ID</div>
                <div class="stat-value mono accent">{{ player.id }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">Level GC</div>
                <div class="stat-value">{{ player.level ?? "-" }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">Vitórias</div>
                <div class="stat-value">{{ player.wins ?? "-" }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">Horas CS</div>
                <div class="stat-value">{{ player.csPlaytimeInHours ?? "-" }}h</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">Steam (meses)</div>
                <div class="stat-value">{{ player.steamTimeInMonths ?? "-" }}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">Medalhas</div>
                <div class="stat-value">{{ player.medals?.length ?? 0 }}</div>
              </div>
            </div>

            <div class="row" style="flex-wrap: wrap">
              <span class="badge" :class="player.prime ? 'ok' : 'warn'">
                PRIME: {{ player.prime ? "SIM" : "NÃO" }}
              </span>
              <span class="badge" :class="player.verified ? 'ok' : 'err'">
                VERIFIED: {{ player.verified ? "SIM" : "NÃO" }}
              </span>
              <span class="badge" :class="player.subscriber ? 'ok' : 'warn'">
                SUBSCRIBER: {{ player.subscriber ? "SIM" : "NÃO" }}
              </span>
            </div>
          </div>

          <div v-else style="font-size: 13px; color: #8490a2">
            Faça login com a Steam para carregar `ranked-eligibility` e extrair o `player.id`.
          </div>
        </section>

        <section class="panel stack">
          <h2 class="panel-title">
            <span>Filas Ranked Elegíveis</span>
            <span class="mono">{{ rankeds.length }}</span>
          </h2>

          <div v-if="rankeds.length > 0" class="ranked-grid">
            <div v-for="q in rankeds" :key="q.id" class="ranked-card">
              <div class="row" style="justify-content: space-between">
                <strong style="font-size: 13px">{{ q.name }}</strong>
                <span class="badge" :class="q.passAllCriterias ? 'ok' : 'err'">
                  {{ q.passAllCriterias ? "ELEGÍVEL" : "BLOQUEADO" }}
                </span>
              </div>
              <div class="row" style="justify-content: space-between; font-size: 11px; color: #94a3b8">
                <span>Tipo: {{ q.type?.key ?? "-" }}</span>
                <span>{{ q.isOpen ? "Aberta" : "Fechada" }}</span>
              </div>
              <div v-if="q.criterias?.length" class="stack" style="gap: 4px">
                <div
                  v-for="c in q.criterias"
                  :key="c.key"
                  class="mono"
                  style="font-size: 10px; color: #cbd5e1"
                >
                  {{ c.pass ? "✓" : "✗" }} {{ c.key }} ({{ c.value }})
                </div>
              </div>
            </div>
          </div>
          <div v-else style="font-size: 12px; color: #64748b">
            Nenhuma fila carregada.
          </div>
        </section>

        <section class="panel stack">
          <h2 class="panel-title">
            <span>Player Card (GET /api/player-card/{{ profile?.playerId ?? "PLAYERID" }})</span>
          </h2>
          <pre class="json-box mono">{{
            profile ? JSON.stringify(profile.playerCard, null, 2) : "Aguardando consulta..."
          }}</pre>
        </section>
      </div>
    </main>
  </div>
</template>
