<script setup lang="ts">
import { computed, ref } from "vue";
import { Maximize2, Minimize2 } from "lucide-vue-next";
import { EVENT_FIELD_MAP } from "../../services/gcProtobuf";
import type {
  S4LobbyItem,
  S4PlayerItem,
  Socket4EventItem,
} from "../../services/gcSocketManager";

const props = defineProps<{
  events: Socket4EventItem[];
  lobbies: S4LobbyItem[];
  players: S4PlayerItem[];
  selectedEventId: number | null;
}>();

const emit = defineEmits<{
  (e: "select-event", id: number): void;
  (e: "clear"): void;
}>();

const activeTab = ref<"lobbies" | "players" | "events" | "catalog">("lobbies");
const searchFilter = ref("");
const isFullscreen = ref(false);

const filteredLobbies = computed(() => {
  const q = searchFilter.value.trim().toLowerCase();
  if (!q) return props.lobbies;
  return props.lobbies.filter(
    (l) =>
      String(l.id).includes(q) ||
      l.members.some((m) => String(m.nick || "").toLowerCase().includes(q))
  );
});

const filteredPlayers = computed(() => {
  const q = searchFilter.value.trim().toLowerCase();
  if (!q) return props.players;
  return props.players.filter(
    (p) =>
      String(p.id).includes(q) ||
      (p.nick || "").toLowerCase().includes(q) ||
      String(p.lobbyId || "").includes(q)
  );
});

const filteredEvents = computed(() => {
  const q = searchFilter.value.trim().toLowerCase();
  if (!q) return props.events;
  return props.events.filter(
    (e) =>
      e.event.toLowerCase().includes(q) ||
      JSON.stringify(e.payload).toLowerCase().includes(q)
  );
});

const selectedEvent = computed(
  () => props.events.find((e) => e.id === props.selectedEventId) ?? props.events[0] ?? null
);

const catalogEntries = computed(() =>
  Object.entries(EVENT_FIELD_MAP).map(([fieldNo, [name, codec]]) => ({
    fieldNo,
    name,
    hasTypedCodec: Boolean(codec),
  }))
);

function exportJson() {
  const blob = new Blob([JSON.stringify(props.events, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `gc-socket4-events-${Date.now()}.json`;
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
      <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap">
        <strong style="font-size: 13px; color: #f4f4f5">
          Painel Principal — Socket 4 (<code style="color: #f5a623">wss://ws.gamersclub.com.br/ws</code>)
        </strong>
        <div style="display: flex; gap: 6px; flex-wrap: wrap">
          <button
            class="s4-tab-btn"
            :class="{ active: activeTab === 'lobbies' }"
            @click="activeTab = 'lobbies'"
          >
            Lobbies ({{ lobbies.length }})
          </button>
          <button
            class="s4-tab-btn"
            :class="{ active: activeTab === 'players' }"
            @click="activeTab = 'players'"
          >
            Jogadores ({{ players.length }})
          </button>
          <button
            class="s4-tab-btn"
            :class="{ active: activeTab === 'events' }"
            @click="activeTab = 'events'"
          >
            Eventos ao Vivo ({{ events.length }})
          </button>
          <button
            class="s4-tab-btn"
            :class="{ active: activeTab === 'catalog' }"
            @click="activeTab = 'catalog'"
          >
            Catálogo Protobuf ({{ catalogEntries.length }})
          </button>
        </div>
      </div>

      <div style="display: flex; align-items: center; gap: 8px">
        <input
          v-model="searchFilter"
          placeholder="Filtrar lobby, nick ou evento..."
          style="
            background: #151619;
            border: 1px solid rgba(255, 255, 255, 0.09);
            border-radius: 7px;
            padding: 6px 10px;
            font-size: 11px;
            color: #f4f4f5;
          "
        />
        <button class="btn-secondary" style="font-size: 11px; padding: 6px 10px" @click="exportJson">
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

    <!-- Tab: Lobbies -->
    <div v-if="activeTab === 'lobbies'" :style="{ maxHeight: isFullscreen ? 'none' : '340px', flex: isFullscreen ? 1 : undefined, overflow: 'auto' }">
      <table style="width: 100%; border-collapse: collapse; font-size: 11px">
        <thead>
          <tr style="background: #151619; color: #92949b; text-align: left; border-bottom: 1px solid rgba(255, 255, 255, 0.06)">
            <th style="padding: 9px 12px">Lobby ID</th>
            <th style="padding: 9px 12px">Level / Faixa</th>
            <th style="padding: 9px 12px">Membros</th>
            <th style="padding: 9px 12px">Visibilidade</th>
            <th style="padding: 9px 12px">Mapas Banidos</th>
            <th style="padding: 9px 12px">Atualizado</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="l in filteredLobbies"
            :key="l.id"
            style="border-bottom: 1px solid rgba(255, 255, 255, 0.04)"
          >
            <td class="mono" style="padding: 9px 12px; color: #f5a623; font-weight: 700">#{{ l.id }}</td>
            <td class="mono" style="padding: 9px 12px">
              Lv. {{ l.level ?? "-" }}
              <span style="color: #92949b">({{ l.minLevelToJoin ?? 0 }}–{{ l.maxLevelToJoin ?? 21 }})</span>
            </td>
            <td style="padding: 9px 12px">
              <div style="display: flex; flex-wrap: wrap; gap: 4px">
                <span
                  v-for="(m, idx) in l.members"
                  :key="idx"
                  style="
                    background: rgba(255, 255, 255, 0.05);
                    border: 1px solid rgba(255, 255, 255, 0.08);
                    border-radius: 4px;
                    padding: 2px 6px;
                    font-size: 10px;
                  "
                >
                  {{ m.nick || `#${m.id}` }} (Lv.{{ m.level ?? "-" }})
                </span>
                <span v-if="l.members.length === 0" style="color: #71717a">Sem membros</span>
              </div>
            </td>
            <td style="padding: 9px 12px">
              <span class="badge" :class="l.hasPassword ? 'warn' : 'ok'">
                {{ l.hasPassword ? "PRIVADO" : "PÚBLICO" }}
              </span>
            </td>
            <td style="padding: 9px 12px; color: #a1a1aa">{{ l.preVetoedMaps || "Livres" }}</td>
            <td class="mono" style="padding: 9px 12px; color: #71717a">
              {{ l.updatedAt.split("T")[1].slice(0, 8) }}
            </td>
          </tr>
          <tr v-if="filteredLobbies.length === 0">
            <td colspan="6" style="padding: 26px; text-align: center; color: #92949b">
              Nenhuma lobby recebida pelo Socket 4 ainda. Ligue os sockets para receber eventos em tempo real.
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Tab: Players -->
    <div v-else-if="activeTab === 'players'" :style="{ maxHeight: isFullscreen ? 'none' : '340px', flex: isFullscreen ? 1 : undefined, overflow: 'auto' }">
      <table style="width: 100%; border-collapse: collapse; font-size: 11px">
        <thead>
          <tr style="background: #151619; color: #92949b; text-align: left; border-bottom: 1px solid rgba(255, 255, 255, 0.06)">
            <th style="padding: 9px 12px">ID</th>
            <th style="padding: 9px 12px">Nick</th>
            <th style="padding: 9px 12px">Level</th>
            <th style="padding: 9px 12px">K/D</th>
            <th style="padding: 9px 12px">Lobby</th>
            <th style="padding: 9px 12px">Status</th>
            <th style="padding: 9px 12px">Badges</th>
            <th style="padding: 9px 12px">Último Evento</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="p in filteredPlayers"
            :key="p.id"
            style="border-bottom: 1px solid rgba(255, 255, 255, 0.04)"
          >
            <td class="mono" style="padding: 9px 12px; color: #f5a623">{{ p.id }}</td>
            <td style="padding: 9px 12px; font-weight: 600">{{ p.nick || `#${p.id}` }}</td>
            <td class="mono" style="padding: 9px 12px">{{ p.level ?? "-" }}</td>
            <td class="mono" style="padding: 9px 12px">{{ p.kdr != null ? p.kdr.toFixed(2) : "-" }}</td>
            <td class="mono" style="padding: 9px 12px">{{ p.lobbyId ? `#${p.lobbyId}` : "-" }}</td>
            <td style="padding: 9px 12px; color: #a7f3d0">{{ p.status }}</td>
            <td style="padding: 9px 12px">
              <span v-if="p.isPrime" class="badge warn" style="margin-right: 4px">PRIME</span>
              <span v-if="p.isVerified" class="badge ok">VERIF</span>
            </td>
            <td class="mono" style="padding: 9px 12px; color: #92949b">{{ p.lastEvent || "-" }}</td>
          </tr>
          <tr v-if="filteredPlayers.length === 0">
            <td colspan="8" style="padding: 26px; text-align: center; color: #92949b">
              Nenhum jogador detectado nos eventos do Socket 4 ainda.
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Tab: Live Events -->
    <div v-else-if="activeTab === 'events'" style="display: grid; grid-template-columns: 320px 1fr; min-height: 290px" :style="{ flex: isFullscreen ? 1 : undefined, minHeight: isFullscreen ? 0 : '290px' }">
      <div style="border-right: 1px solid rgba(255, 255, 255, 0.06); overflow-y: auto" :style="{ maxHeight: isFullscreen ? 'none' : '320px' }">
        <div
          v-for="evt in filteredEvents"
          :key="evt.id"
          style="
            padding: 10px 14px;
            border-bottom: 1px solid rgba(255, 255, 255, 0.04);
            cursor: pointer;
            font-size: 11px;
          "
          :style="{
            background: selectedEvent?.id === evt.id ? 'rgba(245, 166, 35, 0.1)' : 'transparent',
            borderLeft: selectedEvent?.id === evt.id ? '2px solid #f5a623' : '2px solid transparent',
          }"
          @click="emit('select-event', evt.id)"
        >
          <div style="display: flex; justify-content: space-between; align-items: center">
            <strong style="color: #f5a623">{{ evt.event }}</strong>
            <span class="mono" style="font-size: 10px; color: #92949b">{{ evt.sizeBytes }} B</span>
          </div>
          <div class="mono" style="font-size: 10px; color: #71717a; margin-top: 3px">
            {{ evt.timestamp }}
          </div>
        </div>
        <div v-if="filteredEvents.length === 0" style="padding: 24px; text-align: center; font-size: 12px; color: #92949b">
          Nenhum evento recebido no Socket 4 ainda.
        </div>
      </div>

      <div style="padding: 14px; overflow: auto" :style="{ maxHeight: isFullscreen ? 'none' : '320px' }">
        <template v-if="selectedEvent">
          <div style="display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 11px">
            <span>Evento: <strong style="color: #f5a623">{{ selectedEvent.event }}</strong></span>
            <span class="mono" style="color: #92949b">{{ selectedEvent.hexPreview }}</span>
          </div>
          <pre
            class="mono"
            style="
              margin: 0;
              background: #101113;
              border: 1px solid rgba(255, 255, 255, 0.06);
              border-radius: 8px;
              padding: 12px;
              font-size: 11px;
              color: #e4e4e7;
              white-space: pre-wrap;
              word-break: break-word;
            "
          >{{ JSON.stringify(selectedEvent.payload, null, 2) }}</pre>
        </template>
        <div v-else style="color: #92949b; font-size: 12px">
          Selecione um evento à esquerda para inspecionar o payload Protobuf.
        </div>
      </div>
    </div>

    <!-- Tab: Catalog -->
    <div v-else style="padding: 14px; overflow-y: auto" :style="{ maxHeight: isFullscreen ? 'none' : '320px', flex: isFullscreen ? 1 : undefined }">
      <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px">
        <div
          v-for="item in catalogEntries"
          :key="item.fieldNo"
          style="
            background: #151619;
            border: 1px solid rgba(255, 255, 255, 0.06);
            border-radius: 8px;
            padding: 8px 10px;
            display: flex;
            justify-content: space-between;
            align-items: center;
            font-size: 11px;
          "
        >
          <span class="mono" style="color: #e4e4e7">#{{ item.fieldNo }} {{ item.name }}</span>
          <span class="badge" :class="item.hasTypedCodec ? 'ok' : 'warn'">
            {{ item.hasTypedCodec ? "Tipado" : "Wire" }}
          </span>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.s4-tab-btn {
  border: none;
  background: transparent;
  color: #92949b;
  font-size: 11px;
  font-weight: 600;
  padding: 5px 10px;
  border-bottom: 2px solid transparent;
}

.s4-tab-btn.active {
  color: #f5a623;
  border-bottom-color: #f5a623;
}
</style>
