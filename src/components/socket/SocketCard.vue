<script setup lang="ts">
import { computed } from "vue";
import type { SocketConfigItem } from "../../services/gcSocketManager";

const props = defineProps<{
  socket: SocketConfigItem;
  displayUrl: string;
}>();

const emit = defineEmits<{
  (e: "connect", id: 1 | 2 | 3 | 4): void;
  (e: "disconnect", id: 1 | 2 | 3 | 4): void;
  (e: "send-auth", id: 1 | 4): void;
}>();

const statusStyle = computed(() => {
  switch (props.socket.state) {
    case "Autenticado":
      return { bg: "rgba(52, 211, 153, 0.14)", color: "#6ee7b7", border: "rgba(52, 211, 153, 0.35)" };
    case "Ligado":
      return { bg: "rgba(56, 189, 248, 0.14)", color: "#7dd3fc", border: "rgba(56, 189, 248, 0.35)" };
    case "A autenticar":
    case "A ligar":
    case "A religar":
      return { bg: "rgba(245, 166, 35, 0.14)", color: "#fcd34d", border: "rgba(245, 166, 35, 0.35)" };
    case "Erro":
      return { bg: "rgba(239, 68, 68, 0.14)", color: "#fca5a5", border: "rgba(239, 68, 68, 0.35)" };
    default:
      return { bg: "rgba(255, 255, 255, 0.05)", color: "#92949b", border: "rgba(255, 255, 255, 0.1)" };
  }
});

const isConnected = computed(
  () =>
    props.socket.state === "Ligado" ||
    props.socket.state === "Autenticado" ||
    props.socket.state === "A autenticar"
);
</script>

<template>
  <article
    style="
      background: linear-gradient(145deg, rgba(31, 32, 35, 0.98), rgba(23, 24, 27, 0.98));
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 12px;
      padding: 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    "
  >
    <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px">
      <strong style="font-size: 12px; color: #f4f4f5">{{ socket.name }}</strong>
      <span
        style="
          font-size: 10px;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 999px;
          border: 1px solid;
          white-space: nowrap;
        "
        :style="{
          background: statusStyle.bg,
          color: statusStyle.color,
          borderColor: statusStyle.border,
        }"
      >
        {{ socket.state }}
      </span>
    </div>

    <div
      class="mono"
      style="
        font-size: 10px;
        color: #92949b;
        background: #151619;
        border: 1px solid rgba(255, 255, 255, 0.06);
        border-radius: 6px;
        padding: 6px 8px;
        word-break: break-all;
      "
    >
      {{ displayUrl }}
    </div>

    <div class="mono" style="display: flex; justify-content: space-between; font-size: 10px; color: #a1a1aa">
      <span>RX: <b style="color: #34d399">{{ socket.rxCount }}</b></span>
      <span>TX: <b style="color: #f5a623">{{ socket.txCount }}</b></span>
    </div>

    <div
      v-if="socket.lastError"
      style="
        font-size: 10px;
        color: #fca5a5;
        background: rgba(239, 68, 68, 0.1);
        border: 1px solid rgba(239, 68, 68, 0.25);
        border-radius: 6px;
        padding: 5px 8px;
      "
    >
      {{ socket.lastError }}
    </div>

    <div style="display: flex; gap: 6px; margin-top: auto">
      <button
        v-if="!isConnected"
        style="
          flex: 1;
          border: none;
          background: #f5a623;
          color: #171717;
          border-radius: 7px;
          padding: 7px 10px;
          font-size: 11px;
          font-weight: 700;
        "
        @click="emit('connect', socket.id)"
      >
        Ligar
      </button>
      <button
        v-else
        class="btn-secondary"
        style="flex: 1; padding: 7px 10px; font-size: 11px; border-color: rgba(239, 68, 68, 0.35); color: #fca5a5"
        @click="emit('disconnect', socket.id)"
      >
        Desligar
      </button>

      <button
        v-if="socket.id === 1 || socket.id === 4"
        class="btn-secondary"
        style="padding: 7px 10px; font-size: 11px"
        :disabled="!isConnected"
        @click="emit('send-auth', socket.id)"
      >
        Auth
      </button>
    </div>
  </article>
</template>
