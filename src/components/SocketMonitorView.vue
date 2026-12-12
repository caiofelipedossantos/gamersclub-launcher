<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import {
  FlaskConical,
  FolderOpen,
  KeyRound,
  Play,
  Radio,
  RefreshCw,
  Square,
} from "lucide-vue-next";
import { getWebsocketToken } from "../services/gcLauncher";
import { useGcSockets } from "../services/gcSocketManager";
import type { AuthCookies, PlayerCard } from "../types/gc";
import Socket3ConfigPanel from "./socket/Socket3ConfigPanel.vue";
import Socket4Inspector from "./socket/Socket4Inspector.vue";
import SocketCard from "./socket/SocketCard.vue";
import SocketCredentialsPanel from "./socket/SocketCredentialsPanel.vue";
import SocketLogsPanel from "./socket/SocketLogsPanel.vue";

const props = defineProps<{
  cookies: AuthCookies | null;
  playerId: string | null;
  playerCard: PlayerCard | null;
  isAuthenticated: boolean;
}>();

const emit = defineEmits<{
  (e: "notify", message: string, type?: "success" | "info" | "error" | "warn"): void;
  (e: "open-debuger"): void;
}>();

const {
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
  applyLauncherSession,
  clearCredentials,
  clearS4State,
  loadSchemaText,
  runTestSuite,
} = useGcSockets();

const loadingToken = ref(false);
const tokenObtained = ref(false);

async function fetchAndInjectToken() {
  if (!props.isAuthenticated) {
    emit("notify", "Faça login no Debuger antes de obter o token WebSocket.", "warn");
    return;
  }

  loadingToken.value = true;
  try {
    const res = await getWebsocketToken();
    tokenObtained.value = Boolean(res?.token);
    applyLauncherSession(props.cookies?.cookieHeader ?? "", props.playerId, res, {
      nick: props.playerCard?.playerNick || props.playerCard?.name || undefined,
      level: props.playerCard?.level,
      verified: props.playerCard?.verified,
      prime: props.playerCard?.isPrime,
    });
    emit("notify", "Token WebSocket obtido via /api/v1/websocket/token!", "success");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    emit("notify", `Erro ao obter token WebSocket: ${msg}`, "error");
  } finally {
    loadingToken.value = false;
  }
}

async function handleProtoFileChange(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const text = await file.text();
  if (loadSchemaText(text, file.name)) {
    emit("notify", `Schema ${file.name} carregado com sucesso.`, "success");
  } else {
    emit("notify", `Falha ao carregar ${file.name}.`, "error");
  }
  input.value = "";
}

watch(
  () => props.isAuthenticated,
  (authed) => {
    if (authed && !tokenObtained.value && !loadingToken.value) {
      fetchAndInjectToken();
    }
  }
);

onMounted(() => {
  if (props.cookies?.cookieHeader) {
    applyLauncherSession(props.cookies.cookieHeader, props.playerId, null, {
      nick: props.playerCard?.playerNick || props.playerCard?.name || undefined,
      level: props.playerCard?.level,
      verified: props.playerCard?.verified,
      prime: props.playerCard?.isPrime,
    });
  }
  if (props.isAuthenticated) {
    fetchAndInjectToken();
  }
});

onUnmounted(() => {
  disconnectAll();
});
</script>

<template>
  <div style="flex: 1; min-height: 0; display: flex; flex-direction: column; background: radial-gradient(ellipse at 78% 0%, rgba(244, 156, 35, 0.1), transparent 34%), #101113">
    <!-- Top action bar -->
    <div
      style="
        padding: 10px 18px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.07);
        background: #141518;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      "
    >
      <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap">
        <div style="display: flex; align-items: center; gap: 7px; font-weight: 800; font-size: 13px">
          <Radio :size="16" style="color: #f5a623" />
          <span>SOCKET GC</span>
        </div>

        <span class="badge" :class="isAuthenticated ? 'ok' : 'warn'">
          {{ isAuthenticated ? `PLAYER #${playerId ?? "-"}` : "SEM SESSÃO" }}
        </span>

        <span class="badge" :class="tokenObtained ? 'ok' : 'warn'">
          <KeyRound :size="10" style="margin-right: 4px" />
          {{ tokenObtained ? "TOKEN WS OBTIDO" : "TOKEN PENDENTE" }}
        </span>
      </div>

      <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap">
        <button
          v-if="!isAuthenticated"
          class="btn-secondary"
          @click="emit('open-debuger')"
        >
          Ir para Debuger
        </button>

        <button
          class="btn-secondary"
          style="border-color: rgba(245, 166, 35, 0.4); color: #f5a623"
          :disabled="!isAuthenticated || loadingToken"
          @click="fetchAndInjectToken"
        >
          <RefreshCw :size="13" />
          {{ loadingToken ? "Obtendo token..." : "Atualizar Token & Sincronizar" }}
        </button>

        <button
          class="btn-secondary"
          style="background: rgba(16, 185, 129, 0.14); border-color: rgba(16, 185, 129, 0.35); color: #6ee7b7"
          @click="connectAll"
        >
          <Play :size="12" />
          Ligar Todos (1 → 4)
        </button>

        <button
          class="btn-secondary"
          style="background: rgba(239, 68, 68, 0.14); border-color: rgba(239, 68, 68, 0.35); color: #fca5a5"
          @click="disconnectAll"
        >
          <Square :size="12" />
          Desligar Todos
        </button>

        <button
          class="btn-secondary"
          style="background: rgba(99, 102, 241, 0.14); border-color: rgba(99, 102, 241, 0.35); color: #c7d2fe"
          @click="runTestSuite"
        >
          <FlaskConical :size="13" />
          Executar Suíte
        </button>

        <label
          class="btn-secondary"
          style="cursor: pointer"
          title="Carrega diretamente o ficheiro socket/websocketEvents.js original"
        >
          <FolderOpen :size="13" />
          Carregar websocketEvents.js
          <input type="file" accept=".js" style="display: none" @change="handleProtoFileChange" />
        </label>
      </div>
    </div>

    <!-- Main scrollable body -->
    <div class="scroll-area" style="flex: 1; padding: 18px; display: flex; flex-direction: column; gap: 16px">
      <SocketCredentialsPanel
        :credentials="credentials"
        :schema-label="schemaLabel"
        :schema-original-loaded="schemaOriginalLoaded"
        :opt-s4-immediate-auth="optS4ImmediateAuth"
        :opt-auto-reconnect="optAutoReconnect"
        @update:opt-s4-immediate-auth="optS4ImmediateAuth = $event"
        @update:opt-auto-reconnect="optAutoReconnect = $event"
        @clear="clearCredentials(); tokenObtained = false"
      />

      <!-- Test suite results -->
      <section
        v-if="testResults.length > 0"
        style="
          background: linear-gradient(145deg, rgba(31, 32, 35, 0.98), rgba(23, 24, 27, 0.98));
          border: 1px solid rgba(255, 255, 255, 0.07);
          border-radius: 12px;
          padding: 14px;
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
          gap: 10px;
        "
      >
        <div
          v-for="r in testResults"
          :key="r.name"
          style="padding: 10px; border-radius: 8px; font-size: 11px; border: 1px solid"
          :style="{
            background: r.pass ? 'rgba(52, 211, 153, 0.08)' : 'rgba(239, 68, 68, 0.08)',
            borderColor: r.pass ? 'rgba(52, 211, 153, 0.3)' : 'rgba(239, 68, 68, 0.3)',
            color: r.pass ? '#a7f3d0' : '#fecaca',
          }"
        >
          <div style="font-weight: 700">{{ r.pass ? "✓" : "✗" }} {{ r.name }}</div>
          <div style="opacity: 0.85; margin-top: 3px">{{ r.detail }}</div>
        </div>
      </section>

      <!-- 4 independent Socket Cards -->
      <section class="sockets-grid">
        <SocketCard
          v-for="id in ([1, 2, 3, 4] as const)"
          :key="id"
          :socket="sockets[id]"
          :display-url="getDisplayUrl(id)"
          @connect="connectSocket"
          @disconnect="disconnectSocket"
          @send-auth="sendProtobufAuth($event, true, false)"
        />
      </section>

      <!-- Socket 3 Configure Panel -->
      <Socket3ConfigPanel
        :s3-config="s3Config"
        :connected="sockets[3].state === 'Ligado' || sockets[3].state === 'Autenticado'"
        @send-configure="sendSocket3Configure"
      />

      <!-- Socket 4 Live Event Inspector -->
      <Socket4Inspector
        :events="s4Events"
        :lobbies="s4Lobbies"
        :players="s4Players"
        :selected-event-id="selectedS4EventId"
        @select-event="selectedS4EventId = $event"
        @clear="clearS4State"
      />

      <!-- Unified Logs -->
      <SocketLogsPanel
        :logs="logs"
        @clear="logs = []"
      />
    </div>
  </div>
</template>

<style scoped>
.sockets-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 1250px) {
  .sockets-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 680px) {
  .sockets-grid {
    grid-template-columns: 1fr;
  }
}
</style>
