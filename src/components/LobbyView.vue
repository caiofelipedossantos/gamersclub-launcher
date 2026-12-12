<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import {
  Activity,
  BadgeCheck,
  Crown,
  Lock,
  Map as MapIcon,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SearchX,
  Shield,
  User,
  Users,
  X,
} from "lucide-vue-next";
import { joinLobbyRoom, listLobbyRooms } from "../services/gcLauncher";
import type { JoinRoomResponse, LobbyMember, LobbyRoomRaw } from "../types/gc";

interface NormalizedLobby extends Omit<LobbyRoomRaw, "members"> {
  membersList: Array<LobbyMember & { id: string }>;
  slotsOpen: number;
  leader: (LobbyMember & { id: string }) | null;
}

const props = defineProps<{
  isAuthenticated: boolean;
}>();

const emit = defineEmits<{
  (e: "notify", message: string, type?: "success" | "info" | "error" | "warn"): void;
  (e: "open-debuger"): void;
}>();

const lobbyMapNames: Record<string, string> = {
  de_nuke: "Nuke",
  de_inferno: "Inferno",
  de_cache: "Cache",
  de_anubis: "Anubis",
  de_overpass: "Overpass",
  de_ancient: "Ancient",
  de_mirage: "Mirage",
  de_dust2: "Dust2",
  de_train: "Train",
  de_vertigo: "Vertigo",
};

const loading = ref(false);
const joiningLobbyId = ref<string | null>(null);
const joinedRoom = ref<JoinRoomResponse | null>(null);
const errorMsg = ref("");
const rawLobbys = ref<Record<string, LobbyRoomRaw>>({});

// Filters
const search = ref("");
const levelFilter = ref("");
const slotsFilter = ref("");
const sortBy = ref<"recent" | "players" | "level">("recent");
const onlyPublic = ref(false);

// Modals
const showCreateModal = ref(false);
const passwordModalLobby = ref<NormalizedLobby | null>(null);
const roomPassword = ref("");

const normalizedLobbies = computed<NormalizedLobby[]>(() => {
  return Object.entries(rawLobbys.value).map(([, l]) => {
    const membersList = Object.entries(l.members || {}).map(([id, p]) => ({
      ...p,
      id,
    }));
    const count = Number(l.numberOfPlayers ?? membersList.length);
    const slotsOpen = Math.max(0, 5 - count);
    const leader =
      membersList.find((m) => String(m.id) === String(l.idadmin)) ??
      membersList[0] ??
      null;
    return {
      ...l,
      membersList,
      slotsOpen,
      leader,
    };
  });
});

const filteredLobbies = computed(() => {
  const q = search.value.toLowerCase().trim();
  const minSlots = Number(slotsFilter.value || 0);

  let arr = normalizedLobbies.value.filter((l) => {
    const leaderLevel = Number(l.leader?.level || l.level || 0);
    if (
      q &&
      !String(l.lobbyID).includes(q) &&
      !l.leader?.nick?.toLowerCase().includes(q) &&
      !l.membersList.some((p) => p.nick.toLowerCase().includes(q))
    ) {
      return false;
    }
    if (onlyPublic.value && l.hasPassword) return false;
    if (minSlots && l.slotsOpen < minSlots) return false;
    if (levelFilter.value) {
      const [a, b] = levelFilter.value.split("-").map(Number);
      if (leaderLevel < a || leaderLevel > b) return false;
    }
    return true;
  });

  if (sortBy.value === "players") {
    arr = [...arr].sort(
      (a, b) =>
        Number(b.numberOfPlayers ?? b.membersList.length) -
        Number(a.numberOfPlayers ?? a.membersList.length)
    );
  } else if (sortBy.value === "level") {
    arr = [...arr].sort(
      (a, b) =>
        Number(b.leader?.level || b.level || 0) -
        Number(a.leader?.level || a.level || 0)
    );
  } else {
    arr = [...arr].sort(
      (a, b) =>
        Number(a.timeElapsedSinceCreatedAt || 0) -
        Number(b.timeElapsedSinceCreatedAt || 0)
    );
  }

  return arr;
});

function formatMaps(preVetoed?: string): string {
  const maps = (preVetoed || "")
    .split(",")
    .map((x) => lobbyMapNames[x.trim()] || x.trim())
    .filter(Boolean);
  return maps.length ? `Ban: ${maps.join(", ")}` : "Mapas livres";
}

function formatRange(l: NormalizedLobby): string {
  const min = Number(l.minLevelToJoin ?? -1);
  const max = Number(l.maxLevelToJoin ?? -1);
  if (min < 0 && max < 0) return "Sem restrição";
  return `${min < 0 ? 1 : min} – ${max < 0 ? 21 : max}`;
}

function formatAge(rawAge?: string | number): string {
  const age = Number(rawAge || 0);
  if (age < 60) return `${age}s atrás`;
  if (age < 3600) return `${Math.floor(age / 60)} min atrás`;
  return `${Math.floor(age / 3600)} h atrás`;
}

function clearFilters() {
  search.value = "";
  levelFilter.value = "";
  slotsFilter.value = "";
  sortBy.value = "recent";
  onlyPublic.value = false;
}

async function fetchRooms() {
  if (!props.isAuthenticated) return;
  loading.value = true;
  errorMsg.value = "";
  try {
    const res = await listLobbyRooms(27);
    rawLobbys.value = res.lobbyList?.lobbys ?? {};
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    errorMsg.value = msg;
    emit("notify", `Erro ao carregar lobbies: ${msg}`, "error");
  } finally {
    loading.value = false;
  }
}

async function executeJoin(lobbyId: string, password?: string) {
  joiningLobbyId.value = lobbyId;
  errorMsg.value = "";
  try {
    const res = await joinLobbyRoom(lobbyId, password);
    if (!res.success) {
      const msg = res.message || `Não foi possível entrar no lobby #${lobbyId}.`;
      emit("notify", msg, "error");
      return;
    }
    joinedRoom.value = res;
    emit("notify", `Conectado ao lobby #${res.lobby?.lobbyID ?? lobbyId}!`, "success");
    fetchRooms();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    emit("notify", `Erro ao entrar no lobby #${lobbyId}: ${msg}`, "error");
  } finally {
    joiningLobbyId.value = null;
  }
}

function handleJoin(lobby: NormalizedLobby) {
  if (lobby.hasPassword) {
    roomPassword.value = "";
    passwordModalLobby.value = lobby;
  } else {
    executeJoin(String(lobby.lobbyID));
  }
}

async function confirmPrivateJoin() {
  if (!passwordModalLobby.value) return;
  const id = String(passwordModalLobby.value.lobbyID);
  const pwd = roomPassword.value;
  passwordModalLobby.value = null;
  roomPassword.value = "";
  await executeJoin(id, pwd);
}

function confirmCreateRoom() {
  showCreateModal.value = false;
  emit("notify", "Criação de sala pronta para conectar ao endpoint.", "info");
}

onMounted(() => {
  if (props.isAuthenticated) {
    fetchRooms();
  }
});

watch(
  () => props.isAuthenticated,
  (authed) => {
    if (authed && Object.keys(rawLobbys.value).length === 0) {
      fetchRooms();
    }
  }
);
</script>

<template>
  <div class="scroll-area lobby-surface" style="flex: 1; padding: 24px 28px">
    <div style="max-width: 1720px; margin: 0 auto">
      <!-- Heading -->
      <header style="display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 16px; margin-bottom: 20px">
        <div>
          <div style="font-size: 10px; letter-spacing: 0.2em; color: #f5a623; font-weight: 800; margin-bottom: 6px">
            COUNTER-STRIKE 2 · LOBBY
          </div>
          <h1 style="font-size: 26px; letter-spacing: -0.02em; margin: 0; font-weight: 850">
            Encontre sua próxima partida
          </h1>
          <p style="font-size: 13px; color: #92949b; margin: 5px 0 0">
            Entre em uma sala aberta, crie seu lobby ou jogue solo.
          </p>
        </div>

        <div style="display: flex; gap: 9px; flex-wrap: wrap">
          <button
            class="btn-secondary"
            :disabled="loading || !isAuthenticated"
            @click="fetchRooms"
          >
            <RefreshCw :size="14" />
            {{ loading ? "Atualizando..." : "Atualizar" }}
          </button>
          <button
            class="btn-secondary"
            style="background: rgba(52, 211, 153, 0.1); border-color: rgba(52, 211, 153, 0.3); color: #6ee7b7"
            @click="emit('notify', 'Ação de Entrar Solo pronta para matchmaking.', 'info')"
          >
            <User :size="14" /> Entrar Solo
          </button>
          <button
            class="lobby-accent-btn"
            @click="showCreateModal = true"
          >
            <Plus :size="15" /> Criar sala
          </button>
        </div>
      </header>

      <!-- Filters -->
      <section class="lobby-panel" style="border-radius: 12px; padding: 14px; display: flex; gap: 11px; align-items: flex-end; flex-wrap: wrap">
        <div style="display: flex; flex-direction: column; gap: 6px; flex: 1; min-width: 210px">
          <label class="lobby-filter-label">Buscar sala ou jogador</label>
          <div style="position: relative">
            <Search :size="14" style="position: absolute; left: 11px; top: 11px; color: #92949b" />
            <input
              v-model="search"
              class="lobby-input"
              style="padding-left: 34px"
              placeholder="ID da sala, nick do líder..."
            />
          </div>
        </div>

        <div style="display: flex; flex-direction: column; gap: 6px; min-width: 145px">
          <label class="lobby-filter-label">Faixa de level</label>
          <select v-model="levelFilter" class="lobby-input">
            <option value="">Todos os levels</option>
            <option value="1-10">Level 1–10</option>
            <option value="11-15">Level 11–15</option>
            <option value="16-21">Level 16–21</option>
          </select>
        </div>

        <div style="display: flex; flex-direction: column; gap: 6px; min-width: 145px">
          <label class="lobby-filter-label">Vagas disponíveis</label>
          <select v-model="slotsFilter" class="lobby-input">
            <option value="">Qualquer quantidade</option>
            <option value="1">1 ou mais</option>
            <option value="2">2 ou mais</option>
            <option value="3">3 ou mais</option>
          </select>
        </div>

        <div style="display: flex; flex-direction: column; gap: 6px; min-width: 145px">
          <label class="lobby-filter-label">Ordenar por</label>
          <select v-model="sortBy" class="lobby-input">
            <option value="recent">Mais recentes</option>
            <option value="players">Mais jogadores</option>
            <option value="level">Level do líder</option>
          </select>
        </div>

        <label
          style="
            height: 37px;
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 0 11px;
            color: #d4d4d8;
            font-size: 11px;
            border: 1px solid rgba(255, 255, 255, 0.09);
            background: #151619;
            border-radius: 7px;
            white-space: nowrap;
            cursor: pointer;
          "
        >
          <input v-model="onlyPublic" type="checkbox" style="accent-color: #f5a623" />
          Somente salas públicas
        </label>

        <button class="btn-secondary" style="height: 37px" @click="clearFilters">
          <RotateCcw :size="13" /> Limpar
        </button>
      </section>

      <!-- Not authenticated -->
      <div
        v-if="!isAuthenticated"
        class="lobby-panel"
        style="border-radius: 12px; padding: 30px; text-align: center; margin-top: 18px"
      >
        <div style="font-weight: 700; font-size: 15px">Sessão necessária para listar salas</div>
        <p style="font-size: 12px; color: #92949b; margin: 6px 0 16px">
          Faça login com a Steam em Desenvolvedor → Debuger para carregar <code>/lobbyBeta/listRooms</code>.
        </p>
        <button class="lobby-accent-btn" @click="emit('open-debuger')">
          Ir para Debuger
        </button>
      </div>

      <template v-else>
        <!-- Joined Room Banner -->
        <section
          v-if="joinedRoom?.lobby"
          class="lobby-panel"
          style="
            border-radius: 12px;
            padding: 16px 18px;
            margin-top: 16px;
            border-color: rgba(52, 211, 153, 0.35);
            background: linear-gradient(145deg, rgba(52, 211, 153, 0.08), rgba(23, 24, 27, 0.98));
          "
        >
          <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 12px">
            <div style="display: flex; align-items: center; gap: 10px">
              <span
                style="
                  font-size: 10px;
                  font-weight: 800;
                  padding: 3px 8px;
                  border-radius: 5px;
                  background: rgba(52, 211, 153, 0.16);
                  color: #6ee7b7;
                "
              >
                SALA CONECTADA
              </span>
              <strong style="font-size: 14px">LOBBY #{{ joinedRoom.lobby.lobbyID }}</strong>
              <span class="mono" style="font-size: 11px; color: #92949b">
                Líder: {{ joinedRoom.admin?.nick ?? "-" }} · Level {{ joinedRoom.lobby.minLevelToJoin }}–{{ joinedRoom.lobby.maxLevelToJoin }}
              </span>
            </div>
            <button class="btn-secondary" style="padding: 5px 10px; font-size: 11px" @click="joinedRoom = null">
              <X :size="13" /> Fechar painel
            </button>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 10px">
            <div
              v-for="m in Object.values(joinedRoom.members || {})"
              :key="m.idplayer"
              style="
                display: flex;
                align-items: center;
                gap: 10px;
                padding: 10px;
                border-radius: 9px;
                background: #151619;
                border: 1px solid rgba(255, 255, 255, 0.07);
              "
            >
              <img
                v-if="m.avatar"
                :src="m.avatar"
                style="width: 36px; height: 36px; border-radius: 8px; object-fit: cover; flex-shrink: 0"
              />
              <div style="min-width: 0; flex: 1">
                <div style="display: flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 700">
                  <span style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap">{{ m.nick }}</span>
                  <Crown v-if="String(m.idplayer) === String(joinedRoom.lobby?.idadmin)" :size="11" style="color: #f5a623; flex-shrink: 0" />
                  <BadgeCheck v-if="m.isVerified === '1' || m.isVerified === true" :size="11" style="color: #7dd3fc; flex-shrink: 0" />
                </div>
                <div class="mono" style="font-size: 10px; color: #92949b; margin-top: 2px">
                  Lv. {{ m.level ?? "-" }} · K/D {{ Number(m.kdr ?? 0).toFixed(2) }}
                </div>
              </div>
            </div>
          </div>
        </section>

        <div
          v-if="errorMsg"
          class="lobby-panel"
          style="border-radius: 10px; padding: 14px; color: #fca5a5; font-size: 12px; margin-top: 16px"
        >
          {{ errorMsg }}
        </div>

        <!-- Results bar -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin: 20px 0 12px">
          <strong style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.09em">
            Salas disponíveis
            <span style="color: #92949b; font-weight: 500">({{ filteredLobbies.length }})</span>
          </strong>
        </div>

        <!-- 5-column Grid -->
        <section v-if="filteredLobbies.length > 0" class="lobby-rooms-grid">
          <article v-for="l in filteredLobbies" :key="l.lobbyID" class="lobby-room-card">
            <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px">
              <span class="mono" style="font-size: 10px; color: #92949b">LOBBY #{{ l.lobbyID }}</span>
              <span
                v-if="l.hasPassword"
                style="
                  display: inline-flex;
                  align-items: center;
                  gap: 4px;
                  font-size: 9px;
                  padding: 3px 7px;
                  border-radius: 5px;
                  background: rgba(245, 166, 35, 0.14);
                  color: #fcd34d;
                  font-weight: 800;
                  letter-spacing: 0.04em;
                "
              >
                <Lock :size="10" /> PRIVADO
              </span>
              <span
                v-else
                style="
                  font-size: 9px;
                  padding: 3px 7px;
                  border-radius: 5px;
                  background: rgba(52, 211, 153, 0.14);
                  color: #6ee7b7;
                  font-weight: 800;
                  letter-spacing: 0.04em;
                "
              >
                PÚBLICO
              </span>
            </div>

            <div style="display: flex; align-items: center; gap: 10px; margin: 12px 0">
              <div
                style="
                  width: 36px;
                  height: 36px;
                  border-radius: 9px;
                  background: #151619;
                  border: 1px solid rgba(255, 255, 255, 0.08);
                  display: grid;
                  place-items: center;
                  color: #f5a623;
                  overflow: hidden;
                  flex-shrink: 0;
                "
              >
                <img
                  v-if="l.clanAvatar"
                  :src="l.clanAvatar"
                  style="width: 100%; height: 100%; object-fit: cover"
                />
                <Shield v-else :size="16" />
              </div>
              <div style="min-width: 0">
                <h3 style="font-size: 13px; margin: 0 0 2px; font-weight: 800; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">
                  {{ l.leader?.nick || "Sala da comunidade" }}
                </h3>
                <p style="font-size: 10px; color: #92949b; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">
                  {{ l.restriction === "1" ? "Restrição de level" : "Lobby aberto" }} · {{ formatAge(l.timeElapsedSinceCreatedAt) }}
                </p>
              </div>
            </div>

            <div style="display: flex; gap: 10px; flex-wrap: wrap; color: #92949b; font-size: 10px; margin: 10px 0">
              <span style="display: inline-flex; align-items: center; gap: 4px">
                <Users :size="12" style="color: #f5a623" />
                {{ l.numberOfPlayers ?? l.membersList.length }}/5
              </span>
              <span style="display: inline-flex; align-items: center; gap: 4px">
                <MapIcon :size="12" style="color: #f5a623" />
                {{ formatMaps(l.preVetoedMaps) }}
              </span>
              <span style="display: inline-flex; align-items: center; gap: 4px">
                <Activity :size="12" style="color: #f5a623" />
                K/D {{ Number(l.leader?.kdr || 0).toFixed(2) }}
              </span>
            </div>

            <!-- Players strip -->
            <div style="display: flex; gap: 6px; align-items: center; margin: 12px 0">
              <div
                v-for="p in l.membersList.slice(0, 4)"
                :key="p.id"
                :title="`${p.nick} (Lv. ${p.level ?? '-'})`"
                style="display: flex; align-items: center; gap: 4px; min-width: 0; flex: 1"
              >
                <img
                  v-if="p.avatar"
                  :src="p.avatar"
                  style="width: 24px; height: 24px; border-radius: 50%; object-fit: cover; border: 1px solid rgba(255, 255, 255, 0.15); flex-shrink: 0"
                />
                <div style="min-width: 0">
                  <div style="font-size: 9px; color: #d4d4d8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis">
                    {{ p.nick }}
                  </div>
                  <div style="font-size: 8px; color: #92949b">LV {{ p.level ?? "—" }}</div>
                </div>
              </div>
              <div
                v-for="idx in Math.min(l.slotsOpen, 2)"
                :key="'slot-' + idx"
                style="
                  width: 24px;
                  height: 24px;
                  border-radius: 50%;
                  border: 1px dashed rgba(255, 255, 255, 0.2);
                  background: #151619;
                  display: grid;
                  place-items: center;
                  color: #92949b;
                  font-size: 11px;
                  flex-shrink: 0;
                "
              >
                +
              </div>
            </div>

            <div
              style="
                border-top: 1px solid rgba(255, 255, 255, 0.06);
                padding-top: 11px;
                display: flex;
                justify-content: space-between;
                align-items: center;
                gap: 8px;
                margin-top: auto;
              "
            >
              <div style="font-size: 10px; color: #92949b">
                LEVEL <b style="color: #f4f4f5">{{ formatRange(l) }}</b>
              </div>
              <button
                class="lobby-accent-btn"
                style="padding: 7px 11px; font-size: 10px"
                :disabled="l.slotsOpen === 0 || joiningLobbyId === String(l.lobbyID)"
                @click="handleJoin(l)"
              >
                {{
                  joiningLobbyId === String(l.lobbyID)
                    ? "Entrando..."
                    : l.slotsOpen === 0
                      ? "LOTADA"
                      : "Entrar na sala"
                }}
              </button>
            </div>
          </article>
        </section>

        <div
          v-else-if="!loading"
          class="lobby-panel"
          style="padding: 48px 15px; text-align: center; border-style: dashed; border-radius: 12px"
        >
          <SearchX :size="28" style="color: #92949b; margin-bottom: 8px" />
          <div style="font-weight: 700; font-size: 13px">Nenhuma sala encontrada</div>
          <div style="font-size: 11px; color: #92949b; margin-top: 4px">
            Tente ajustar os filtros para ver outras salas.
          </div>
        </div>
      </template>
    </div>

    <!-- Modal: Criar sala -->
    <div v-if="showCreateModal" class="modal-backdrop" @click.self="showCreateModal = false">
      <div class="lobby-panel" style="width: min(460px, 100%); border-radius: 13px; padding: 20px">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px">
          <h2 style="font-size: 17px; margin: 0">Criar nova sala</h2>
          <button style="border: none; background: transparent; color: #92949b" @click="showCreateModal = false">
            <X :size="16" />
          </button>
        </div>
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px">
          <div style="display: flex; flex-direction: column; gap: 6px">
            <label class="lobby-filter-label">Level mínimo</label>
            <select class="lobby-input"><option>Sem restrição</option><option>5</option><option>10</option><option>15</option></select>
          </div>
          <div style="display: flex; flex-direction: column; gap: 6px">
            <label class="lobby-filter-label">Level máximo</label>
            <select class="lobby-input"><option>Sem restrição</option><option>15</option><option>18</option><option>21</option></select>
          </div>
          <div style="grid-column: 1 / -1; display: flex; flex-direction: column; gap: 6px">
            <label class="lobby-filter-label">Visibilidade</label>
            <select class="lobby-input"><option>Sala pública</option><option>Sala privada</option></select>
          </div>
          <div style="grid-column: 1 / -1; display: flex; flex-direction: column; gap: 6px">
            <label class="lobby-filter-label">Senha (opcional)</label>
            <input class="lobby-input" type="password" placeholder="Defina uma senha para a sala" />
          </div>
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px">
          <button class="btn-secondary" @click="showCreateModal = false">Cancelar</button>
          <button class="lobby-accent-btn" @click="confirmCreateRoom">Criar lobby</button>
        </div>
      </div>
    </div>

    <!-- Modal: Sala privada -->
    <div v-if="passwordModalLobby" class="modal-backdrop" @click.self="passwordModalLobby = null">
      <div class="lobby-panel" style="width: min(420px, 100%); border-radius: 13px; padding: 20px">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px">
          <h2 style="font-size: 17px; margin: 0">Entrar em sala privada</h2>
          <button style="border: none; background: transparent; color: #92949b" @click="passwordModalLobby = null">
            <X :size="16" />
          </button>
        </div>
        <div style="display: flex; flex-direction: column; gap: 6px">
          <label class="lobby-filter-label">Senha da sala #{{ passwordModalLobby.lobbyID }}</label>
          <input v-model="roomPassword" class="lobby-input" type="password" placeholder="Digite a senha" @keydown.enter="confirmPrivateJoin" />
        </div>
        <div style="display: flex; justify-content: flex-end; gap: 8px; margin-top: 18px">
          <button class="btn-secondary" @click="passwordModalLobby = null">Cancelar</button>
          <button class="lobby-accent-btn" @click="confirmPrivateJoin">Entrar na sala</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.lobby-surface {
  background: radial-gradient(ellipse at 78% 0%, rgba(244, 156, 35, 0.1), transparent 34%), #101113;
}

.lobby-panel {
  background: linear-gradient(145deg, rgba(31, 32, 35, 0.98), rgba(23, 24, 27, 0.98));
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.lobby-filter-label {
  font-size: 9px;
  letter-spacing: 0.12em;
  color: #92949b;
  font-weight: 800;
  text-transform: uppercase;
}

.lobby-input {
  height: 37px;
  border: 1px solid rgba(255, 255, 255, 0.09);
  background: #151619;
  color: #f4f4f5;
  border-radius: 7px;
  padding: 0 11px;
  font-size: 12px;
  outline: none;
  width: 100%;
}

.lobby-input:focus {
  border-color: rgba(245, 166, 35, 0.65);
}

.lobby-accent-btn {
  border: none;
  background: #f5a623;
  color: #171717;
  border-radius: 8px;
  padding: 9px 14px;
  font-size: 12px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}

.lobby-accent-btn:hover:not(:disabled) {
  filter: brightness(1.08);
}

.lobby-accent-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.lobby-rooms-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
}

@media (max-width: 1450px) {
  .lobby-rooms-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 1180px) {
  .lobby-rooms-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .lobby-rooms-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 560px) {
  .lobby-rooms-grid {
    grid-template-columns: 1fr;
  }
}

.lobby-room-card {
  background: linear-gradient(145deg, rgba(31, 32, 35, 0.98), rgba(23, 24, 27, 0.98));
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 11px;
  padding: 14px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  transition: 0.16s ease;
}

.lobby-room-card:hover {
  border-color: rgba(245, 166, 35, 0.35);
  transform: translateY(-2px);
}
</style>
