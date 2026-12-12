<script setup lang="ts">
import { computed, ref } from "vue";
import { Maximize2, Minimize2 } from "lucide-vue-next";
import type { SocketLogItem } from "../../services/gcSocketManager";

const props = defineProps<{
  logs: SocketLogItem[];
}>();

const emit = defineEmits<{
  (e: "clear"): void;
}>();

const sourceFilter = ref("ALL");
const isFullscreen = ref(false);

const filteredLogs = computed(() => {
  if (sourceFilter.value === "ALL") return props.logs;
  return props.logs.filter((l) => l.source === sourceFilter.value);
});

function exportLogs() {
  const blob = new Blob([JSON.stringify(filteredLogs.value, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `gc-ws-monitor-logs-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
</script>

<template>
  <section
    style="
      background: linear-gradient(145deg, rgba(31, 32, 35, 0.98), rgba(23, 24, 27, 0.98));
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 12px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    "
    :style="
      isFullscreen
        ? {
            position: 'fixed',
            inset: '14px',
            zIndex: 80,
            boxShadow: '0 24px 80px rgba(0, 0, 0, 0.85)',
            borderColor: 'rgba(245, 166, 35, 0.35)',
          }
        : {}
    "
  >
    <div
      style="
        padding: 12px 16px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.06);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
      "
    >
      <strong style="font-size: 13px; color: #f4f4f5">
        Logs de Telemetria WebSocket ({{ filteredLogs.length }})
      </strong>

      <div style="display: flex; align-items: center; gap: 8px">
        <select
          v-model="sourceFilter"
          style="
            background: #151619;
            border: 1px solid rgba(255, 255, 255, 0.09);
            border-radius: 7px;
            padding: 6px 10px;
            font-size: 11px;
            color: #f4f4f5;
          "
        >
          <option value="ALL">Todas as fontes</option>
          <option value="SOCKET 1">SOCKET 1</option>
          <option value="SOCKET 2">SOCKET 2</option>
          <option value="SOCKET 3">SOCKET 3</option>
          <option value="SOCKET 4">SOCKET 4</option>
          <option value="SISTEMA">SISTEMA</option>
        </select>
        <button class="btn-secondary" style="font-size: 11px; padding: 6px 10px" @click="exportLogs">
          Exportar JSON
        </button>
        <button class="btn-secondary" style="font-size: 11px; padding: 6px 10px" @click="emit('clear')">
          Limpar
        </button>
        <button
          class="btn-secondary"
          style="font-size: 11px; padding: 6px 9px"
          :title="isFullscreen ? 'Sair da tela cheia' : 'Tela cheia'"
          @click="isFullscreen = !isFullscreen"
        >
          <Minimize2 v-if="isFullscreen" :size="13" />
          <Maximize2 v-else :size="13" />
        </button>
      </div>
    </div>

    <div class="mono" style="overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 6px; font-size: 11px" :style="{ maxHeight: isFullscreen ? 'none' : '260px', flex: isFullscreen ? 1 : undefined }">
      <div
        v-for="entry in filteredLogs"
        :key="entry.id"
        style="
          padding: 7px 10px;
          border-radius: 6px;
          background: #101113;
          border: 1px solid rgba(255, 255, 255, 0.05);
          display: flex;
          gap: 10px;
          align-items: baseline;
        "
      >
        <span style="color: #71717a; flex-shrink: 0">[{{ entry.timestamp }}]</span>
        <span style="color: #f5a623; font-weight: 700; flex-shrink: 0">{{ entry.source }}</span>
        <span
          style="font-weight: 700; flex-shrink: 0"
          :style="{
            color:
              entry.direction === 'ERR'
                ? '#f87171'
                : entry.direction === 'RX'
                  ? '#34d399'
                  : entry.direction === 'TX'
                    ? '#f5a623'
                    : '#7dd3fc',
          }"
        >
          {{ entry.direction }}
        </span>
        <span style="color: #f4f4f5; font-weight: 600; flex-shrink: 0">{{ entry.event }}</span>
        <span style="color: #a1a1aa; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">
          {{ typeof entry.payload === "string" ? entry.payload : JSON.stringify(entry.payload) }}
        </span>
      </div>
    </div>
  </section>
</template>
