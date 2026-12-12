<script setup lang="ts">
import { computed, ref } from "vue";
import {
  ArrowUpRight,
  BadgeCheck,
  Ban,
  Check,
  ChevronLeft,
  ChevronRight,
  Database,
  Info,
  LayoutGrid,
  List,
  Medal,
  Search,
  SlidersHorizontal,
  UserPlus,
  UserRoundSearch,
  Users,
} from "lucide-vue-next";
import { searchPlayers } from "../services/gcLauncher";
import type { SearchPlayerItem } from "../types/gc";

const props = defineProps<{
  isAuthenticated: boolean;
}>();

const emit = defineEmits<{
  (e: "open-profile", playerId: string): void;
  (e: "notify", message: string, type?: "success" | "info" | "error" | "warn"): void;
  (e: "open-debuger"): void;
}>();

const roleNames: Record<string, string> = {
  awper: "AWPer",
  rifler: "Rifler",
  entry_fragger: "Entry Fragger",
  support: "Support",
  lurker: "Lurker",
  beginner: "Iniciante",
};

const keyword = ref("");
const onlyAvailable = ref(false);
const onlyOfficial = ref(false);
const selectedRole = ref("_all");
const minLevel = ref<number>(1);
const maxLevel = ref<number>(21);
const page = ref<number>(1);
const sortBy = ref<"relevance" | "level" | "nick" | "reputation">("relevance");
const gridMode = ref(false);

const hasSearched = ref(false);
const loading = ref(false);
const errorMsg = ref("");
const rawPlayers = ref<SearchPlayerItem[]>([]);
const totalCount = ref<number>(0);
const friendSentIds = ref<Record<string, boolean>>({});

const sortedPlayers = computed(() => {
  const list = [...rawPlayers.value];
  if (sortBy.value === "level") {
    list.sort((a, b) => (b.level ?? 0) - (a.level ?? 0));
  } else if (sortBy.value === "nick") {
    list.sort((a, b) => (a.nick || "").localeCompare(b.nick || ""));
  } else if (sortBy.value === "reputation") {
    list.sort((a, b) => (b.reputation ?? 0) - (a.reputation ?? 0));
  }
  return list;
});

function extractPlayers(res: Record<string, unknown>): {
  items: SearchPlayerItem[];
  total: number;
} {
  const data = res.data as Record<string, unknown> | SearchPlayerItem[] | undefined;
  let items: SearchPlayerItem[] = [];
  let total = 0;

  if (Array.isArray(res.players)) {
    items = res.players as SearchPlayerItem[];
  } else if (Array.isArray(data)) {
    items = data;
  } else if (data && typeof data === "object") {
    if (Array.isArray(data.players)) items = data.players as SearchPlayerItem[];
    else if (Array.isArray(data.items)) items = data.items as SearchPlayerItem[];
    else if (Array.isArray(data.data)) items = data.data as SearchPlayerItem[];
    total = Number(data.total ?? res.total ?? items.length);
  }

  if (!total) total = Number(res.total ?? items.length);
  return { items, total };
}

async function runSearch(resetPage = true) {
  if (!props.isAuthenticated) {
    errorMsg.value = "Faça login com a Steam na aba Desenvolvedor → Debuger para pesquisar jogadores.";
    return;
  }
  if (resetPage) page.value = 1;

  loading.value = true;
  hasSearched.value = true;
  errorMsg.value = "";
  try {
    const res = await searchPlayers({
      perPage: 24,
      page: page.value,
      keyword: keyword.value.trim(),
      role: selectedRole.value,
      badge: "_all",
      medal: "_all",
      min_level: Math.max(1, Math.min(21, Number(minLevel.value) || 1)),
      max_level: Math.max(1, Math.min(21, Number(maxLevel.value) || 21)),
      is_available: onlyAvailable.value ? true : null,
      is_banned: false,
      is_official: onlyOfficial.value,
      gender: "_all",
    });

    const parsed = extractPlayers(res);
    rawPlayers.value = parsed.items;
    totalCount.value = parsed.total;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    errorMsg.value = msg;
    emit("notify", `Erro ao buscar jogadores: ${msg}`, "error");
  } finally {
    loading.value = false;
  }
}

function getRoleName(r: unknown): string {
  if (typeof r === "string") return roleNames[r] || r;
  if (r && typeof r === "object" && "name" in r) {
    const name = String((r as { name: string }).name);
    return roleNames[name] || name;
  }
  return "";
}

function getMedalsCount(medals: SearchPlayerItem["medals"]): number {
  if (Array.isArray(medals)) return medals.length;
  return typeof medals === "number" ? medals : 0;
}

function clearFilters() {
  keyword.value = "";
  onlyAvailable.value = false;
  onlyOfficial.value = false;
  selectedRole.value = "_all";
  minLevel.value = 1;
  maxLevel.value = 21;
  sortBy.value = "relevance";
  hasSearched.value = false;
  rawPlayers.value = [];
  totalCount.value = 0;
  errorMsg.value = "";
}

function quickSearch(term: string) {
  keyword.value = term;
  if (term) {
    runSearch(true);
  } else {
    clearFilters();
  }
}

function sendFriendRequest(id: string | number) {
  friendSentIds.value[String(id)] = true;
  emit("notify", "Solicitação de amizade enviada.", "success");
}
</script>

<template>
  <div class="scroll-area search-surface" style="flex: 1; padding: 24px 28px">
    <div style="max-width: 1520px; margin: 0 auto">
      <!-- Header -->
      <div style="display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px; margin-bottom: 20px">
        <div>
          <div style="display: flex; align-items: center; gap: 7px; font-size: 10px; text-transform: uppercase; letter-spacing: 0.2em; color: #f5a623; font-weight: 700; margin-bottom: 6px">
            <Users :size="13" /> Comunidade Gamers Club
          </div>
          <h1 style="font-size: 26px; font-weight: 800; letter-spacing: -0.02em; margin: 0">
            Buscar jogadores
          </h1>
          <p style="font-size: 13px; color: #92949b; margin: 4px 0 0">
            Encontre jogadores, confira seus perfis e descubra novas equipes.
          </p>
        </div>
      </div>

      <!-- Search Box -->
      <div class="search-panel" style="border-radius: 12px; padding: 14px; margin-bottom: 18px">
        <div style="display: flex; gap: 10px; flex-wrap: wrap">
          <div style="position: relative; flex: 1; min-width: 240px">
            <Search :size="15" style="color: #92949b; position: absolute; left: 14px; top: 50%; transform: translateY(-50%)" />
            <input
              v-model="keyword"
              class="search-field"
              style="width: 100%; border-radius: 8px; padding: 11px 64px 11px 40px; font-size: 13px"
              placeholder="Pesquise por nick, nome ou ID do jogador..."
              @keydown.enter="runSearch(true)"
            />
            <kbd
              style="
                position: absolute;
                right: 12px;
                top: 50%;
                transform: translateY(-50%);
                font-size: 10px;
                color: #92949b;
                border: 1px solid rgba(255, 255, 255, 0.1);
                border-radius: 4px;
                padding: 2px 6px;
              "
            >
              ENTER
            </kbd>
          </div>
          <button
            class="search-accent-bg"
            style="border: none; border-radius: 8px; padding: 11px 22px; font-size: 13px; font-weight: 700; display: inline-flex; align-items: center; gap: 8px"
            :disabled="loading"
            @click="runSearch(true)"
          >
            <Search :size="15" />
            {{ loading ? "Buscando..." : "Buscar jogadores" }}
          </button>
        </div>

        <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; align-items: center">
          <span style="font-size: 10px; color: #92949b; text-transform: uppercase; letter-spacing: 0.08em">Sugestões:</span>
          <button
            v-for="term in ['polares', 'patinho', 'perereca']"
            :key="term"
            class="search-tag"
            style="border-radius: 6px; padding: 4px 10px; font-size: 11px; color: #92949b"
            @click="quickSearch(term)"
          >
            {{ term }}
          </button>
          <button
            class="search-tag"
            style="border-radius: 6px; padding: 4px 10px; font-size: 11px; color: #92949b"
            @click="quickSearch('')"
          >
            Limpar busca
          </button>
        </div>
      </div>

      <!-- Not authenticated notice -->
      <div
        v-if="!isAuthenticated"
        class="search-panel"
        style="border-radius: 12px; padding: 28px; text-align: center; margin-bottom: 18px"
      >
        <div style="font-weight: 700; font-size: 15px">Sessão necessária para pesquisar jogadores</div>
        <p style="font-size: 12px; color: #92949b; margin: 6px 0 14px">
          Faça login com a Steam na aba Desenvolvedor → Debuger para consultar <code>/api/search/players</code>.
        </p>
        <button
          class="search-accent-bg"
          style="border: none; border-radius: 8px; padding: 9px 18px; font-size: 12px; font-weight: 700"
          @click="emit('open-debuger')"
        >
          Ir para Debuger
        </button>
      </div>

      <!-- Layout: Filters + Results -->
      <div v-else style="display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 20px; align-items: start">
        <!-- Filters -->
        <aside class="search-panel" style="border-radius: 12px; padding: 16px; position: sticky; top: 12px">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px">
            <div style="display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 13px">
              <SlidersHorizontal :size="15" style="color: #f5a623" /> Filtros
            </div>
            <button
              style="border: none; background: transparent; font-size: 11px; color: #f5a623"
              @click="clearFilters"
            >
              Limpar tudo
            </button>
          </div>

          <section style="padding-bottom: 16px; border-bottom: 1px solid rgba(255, 255, 255, 0.07)">
            <div class="filter-title" style="margin-bottom: 10px">Status do jogador</div>
            <label style="display: flex; align-items: center; justify-content: space-between; font-size: 12px; padding: 6px 0; cursor: pointer">
              <span>Procurando time</span>
              <input v-model="onlyAvailable" type="checkbox" style="accent-color: #f5a623" @change="runSearch(true)" />
            </label>
            <label style="display: flex; align-items: center; justify-content: space-between; font-size: 12px; padding: 6px 0; cursor: pointer">
              <span>Jogadores oficiais</span>
              <input v-model="onlyOfficial" type="checkbox" style="accent-color: #f5a623" @change="runSearch(true)" />
            </label>
          </section>

          <section style="padding: 16px 0; border-bottom: 1px solid rgba(255, 255, 255, 0.07)">
            <div class="filter-title" style="margin-bottom: 10px">Skill Level</div>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px">
              <input
                v-model.number="minLevel"
                type="number"
                min="1"
                max="21"
                placeholder="Mínimo"
                class="search-field"
                style="border-radius: 8px; padding: 8px 10px; font-size: 12px; width: 100%"
                @change="runSearch(true)"
              />
              <input
                v-model.number="maxLevel"
                type="number"
                min="1"
                max="21"
                placeholder="Máximo"
                class="search-field"
                style="border-radius: 8px; padding: 8px 10px; font-size: 12px; width: 100%"
                @change="runSearch(true)"
              />
            </div>
            <div style="display: flex; justify-content: space-between; font-size: 10px; color: #92949b; margin-top: 8px">
              <span>Nível 1</span>
              <span>Nível 21</span>
            </div>
          </section>

          <section style="padding: 16px 0">
            <div class="filter-title" style="margin-bottom: 10px">Posição no time</div>
            <div style="display: flex; flex-direction: column; gap: 8px">
              <label
                v-for="(label, key) in { _all: 'Todas as posições', ...roleNames }"
                :key="key"
                style="display: flex; align-items: center; justify-content: space-between; font-size: 12px; cursor: pointer"
              >
                <span>{{ label }}</span>
                <input
                  v-model="selectedRole"
                  type="radio"
                  name="role"
                  :value="key"
                  style="accent-color: #f5a623"
                  @change="runSearch(true)"
                />
              </label>
            </div>
          </section>
        </aside>

        <!-- Results -->
        <section style="min-width: 0">
          <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 14px">
            <div>
              <div style="font-weight: 600; font-size: 14px">Resultados da pesquisa</div>
              <div style="font-size: 12px; color: #92949b; margin-top: 2px">
                {{ sortedPlayers.length }} jogadores encontrados
              </div>
            </div>
            <div style="display: flex; align-items: center; gap: 8px">
              <span style="font-size: 11px; color: #92949b">Ordenar por</span>
              <select
                v-model="sortBy"
                class="search-field"
                style="border-radius: 8px; padding: 7px 10px; font-size: 12px"
              >
                <option value="relevance">Relevância</option>
                <option value="level">Maior nível</option>
                <option value="nick">Nome (A–Z)</option>
                <option value="reputation">Reputação</option>
              </select>
              <button
                style="
                  width: 34px;
                  height: 34px;
                  border-radius: 8px;
                  border: 1px solid rgba(255, 255, 255, 0.1);
                  background: transparent;
                  color: #92949b;
                  display: grid;
                  place-items: center;
                "
                title="Alternar visualização"
                @click="gridMode = !gridMode"
              >
                <List v-if="gridMode" :size="15" />
                <LayoutGrid v-else :size="15" />
              </button>
            </div>
          </div>

          <div
            v-if="errorMsg"
            class="search-panel"
            style="border-radius: 10px; padding: 14px; color: #fca5a5; font-size: 12px; margin-bottom: 12px"
          >
            {{ errorMsg }}
          </div>

          <div
            v-if="sortedPlayers.length > 0"
            :style="{
              display: 'grid',
              gridTemplateColumns: gridMode ? 'repeat(2, minmax(0, 1fr))' : '1fr',
              gap: '12px',
            }"
          >
            <article
              v-for="p in sortedPlayers"
              :key="p.id"
              class="search-player-card"
              :style="{ opacity: p.is_banned ? 0.72 : 1 }"
            >
              <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 16px">
                <!-- Avatar + Nick -->
                <div style="display: flex; align-items: center; gap: 12px; min-width: 240px; flex: 0 0 270px">
                  <div style="position: relative; flex-shrink: 0">
                    <img
                      :src="p.avatar || 'https://placehold.co/100x100/242424/aaa?text=GC'"
                      :alt="p.nick"
                      style="width: 56px; height: 56px; border-radius: 12px; object-fit: cover; background: #27272a"
                      :style="{ boxShadow: p.is_current_user ? '0 0 0 2px rgba(245, 166, 35, 0.65)' : 'none' }"
                    />
                    <span
                      style="
                        position: absolute;
                        bottom: -4px;
                        right: -4px;
                        background: rgba(245, 166, 35, 0.16);
                        border: 1px solid rgba(245, 166, 35, 0.35);
                        color: #f5b94e;
                        border-radius: 6px;
                        padding: 2px 6px;
                        font-size: 9px;
                        font-weight: 700;
                      "
                    >
                      Lv. {{ p.level ?? 0 }}
                    </span>
                  </div>
                  <div style="min-width: 0">
                    <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap">
                      <h3 style="font-weight: 700; font-size: 14px; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 175px">
                        {{ p.nick }}
                      </h3>
                      <img
                        v-if="p.nationality"
                        :src="`https://flagcdn.com/w20/${String(p.nationality).toLowerCase()}.png`"
                        style="width: 16px; border-radius: 2px"
                      />
                    </div>
                    <div style="font-size: 10px; color: #92949b; margin-top: 3px">ID {{ p.id }}</div>
                    <div style="display: flex; align-items: center; gap: 8px; margin-top: 5px; flex-wrap: wrap">
                      <span v-if="p.is_verified" style="display: inline-flex; align-items: center; gap: 3px; font-size: 10px; color: #7dd3fc">
                        <BadgeCheck :size="12" /> Verificado
                      </span>
                      <span v-if="p.is_official" style="font-size: 10px; color: #fcd34d">Oficial</span>
                      <span v-if="p.is_subscriber" style="font-size: 10px; color: #f5a623">Prime</span>
                      <span
                        v-if="p.is_current_user"
                        style="
                          font-size: 9px;
                          text-transform: uppercase;
                          color: #6ee7b7;
                          background: rgba(16, 185, 129, 0.12);
                          border: 1px solid rgba(16, 185, 129, 0.25);
                          padding: 2px 6px;
                          border-radius: 4px;
                        "
                      >
                        Você
                      </span>
                    </div>
                  </div>
                </div>

                <!-- Status + Roles + Medal + Teams + Stats -->
                <div style="flex: 1; min-width: 240px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px">
                  <div style="min-width: 0">
                    <div style="display: flex; align-items: center; gap: 6px; flex-wrap: wrap; margin-bottom: 8px">
                      <span
                        v-if="p.is_banned"
                        style="
                          display: inline-flex;
                          align-items: center;
                          gap: 4px;
                          font-size: 10px;
                          color: #fca5a5;
                          background: rgba(239, 68, 68, 0.12);
                          border: 1px solid rgba(239, 68, 68, 0.25);
                          border-radius: 4px;
                          padding: 2px 7px;
                        "
                      >
                        <Ban :size="11" /> Banido
                      </span>
                      <span
                        v-else
                        style="display: inline-flex; align-items: center; gap: 5px; font-size: 10px"
                        :style="{ color: p.is_online ? '#6ee7b7' : '#92949b' }"
                      >
                        <span
                          style="width: 7px; height: 7px; border-radius: 999px"
                          :style="{ background: p.is_online ? '#10b981' : '#52525b' }"
                        ></span>
                        {{ p.is_online ? "Online" : "Offline" }}
                      </span>
                      <span style="font-size: 10px; color: #92949b">·</span>
                      <template v-if="p.roles?.length">
                        <span
                          v-for="(r, idx) in p.roles.slice(0, 3)"
                          :key="idx"
                          class="search-tag"
                          style="border-radius: 4px; padding: 2px 7px; font-size: 10px; color: #d4d4d8"
                        >
                          {{ getRoleName(r) }}
                        </span>
                      </template>
                      <span v-else style="font-size: 10px; color: #92949b">Sem função definida</span>
                    </div>

                    <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap">
                      <div v-if="p.featured_medal?.image" style="display: flex; align-items: center; gap: 6px">
                        <img :src="p.featured_medal.image" style="width: 28px; height: 28px; object-fit: contain" />
                        <span style="font-size: 10px; color: #a1a1aa; max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">
                          {{ p.featured_medal.name }}
                        </span>
                      </div>
                      <span v-else style="font-size: 10px; color: #92949b; display: inline-flex; align-items: center; gap: 4px">
                        <Medal :size="13" /> {{ getMedalsCount(p.medals) }} medalha{{ getMedalsCount(p.medals) === 1 ? "" : "s" }}
                      </span>

                      <span style="font-size: 10px; color: #92949b">·</span>

                      <template v-if="p.teams?.length">
                        <span
                          v-for="t in p.teams"
                          :key="t.tag || t.name"
                          style="display: inline-flex; align-items: center; gap: 5px; font-size: 10px; color: #a1a1aa"
                        >
                          <img v-if="t.avatar" :src="t.avatar" style="width: 15px; height: 15px; border-radius: 3px; object-fit: cover" />
                          {{ t.tag || t.name }}
                        </span>
                      </template>
                      <span v-else style="font-size: 10px; color: #92949b">Sem equipe</span>
                    </div>
                  </div>

                  <div v-if="p.stats" style="display: flex; gap: 18px">
                    <div>
                      <div style="font-size: 9px; color: #92949b; text-transform: uppercase">KDR</div>
                      <div style="font-size: 13px; font-weight: 700">{{ Number(p.stats.kdr ?? 0).toFixed(2) }}</div>
                    </div>
                    <div>
                      <div style="font-size: 9px; color: #92949b; text-transform: uppercase">Precisão</div>
                      <div style="font-size: 13px; font-weight: 700">{{ Number(p.stats.accuracy ?? 0).toLocaleString("pt-BR") }}</div>
                    </div>
                    <div>
                      <div style="font-size: 9px; color: #92949b; text-transform: uppercase">HS</div>
                      <div style="font-size: 13px; font-weight: 700">{{ p.stats.hs ?? 0 }}%</div>
                    </div>
                  </div>
                  <span v-else style="font-size: 10px; color: #92949b">Estatísticas indisponíveis</span>
                </div>

                <!-- Actions -->
                <div style="display: flex; flex-direction: column; gap: 7px; width: 122px; flex-shrink: 0">
                  <button
                    class="search-accent-bg"
                    style="border: none; border-radius: 8px; padding: 8px 10px; font-size: 11px; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; gap: 4px"
                    @click="emit('open-profile', String(p.id))"
                  >
                    Ver perfil <ArrowUpRight :size="13" />
                  </button>
                  <button
                    v-if="p.is_current_user"
                    class="btn-secondary"
                    style="font-size: 11px; padding: 7px 10px"
                    disabled
                  >
                    Seu perfil
                  </button>
                  <button
                    v-else
                    class="btn-secondary"
                    style="font-size: 11px; padding: 7px 10px"
                    :disabled="Boolean(friendSentIds[String(p.id)])"
                    @click="sendFriendRequest(p.id)"
                  >
                    <Check v-if="friendSentIds[String(p.id)]" :size="12" />
                    <UserPlus v-else :size="12" />
                    {{ friendSentIds[String(p.id)] ? "Enviado" : "Adicionar" }}
                  </button>
                </div>
              </div>
            </article>
          </div>

          <div
            v-else-if="!loading && !hasSearched"
            class="search-panel"
            style="border-radius: 12px; padding: 40px; text-align: center"
          >
            <div style="width: 52px; height: 52px; border-radius: 14px; background: rgba(255, 255, 255, 0.04); display: grid; place-items: center; margin: 0 auto 12px">
              <Search :size="24" style="color: #92949b" />
            </div>
            <div style="font-weight: 600">Pronto para buscar jogadores</div>
            <p style="font-size: 12px; color: #92949b; margin: 6px 0 0">
              Digite um nick, nome ou ID acima ou selecione os filtros ao lado e clique em <b>Buscar jogadores</b>.
            </p>
          </div>

          <div
            v-else-if="!loading"
            class="search-panel"
            style="border-radius: 12px; padding: 40px; text-align: center"
          >
            <div style="width: 52px; height: 52px; border-radius: 14px; background: rgba(255, 255, 255, 0.04); display: grid; place-items: center; margin: 0 auto 12px">
              <UserRoundSearch :size="24" style="color: #92949b" />
            </div>
            <div style="font-weight: 600">Nenhum jogador encontrado</div>
            <p style="font-size: 12px; color: #92949b; margin: 6px 0 14px">
              Tente ajustar os filtros ou buscar por outro nick.
            </p>
            <button
              class="search-accent-bg"
              style="border: none; border-radius: 8px; padding: 8px 16px; font-size: 12px; font-weight: 700"
              @click="clearFilters"
            >
              Limpar filtros
            </button>
          </div>

          <!-- Pagination -->
          <div style="display: flex; align-items: center; justify-content: space-between; margin-top: 16px; font-size: 11px; color: #92949b">
            <span>
              Exibindo <b style="color: #d4d4d8">{{ sortedPlayers.length }}</b> de
              <b>{{ totalCount }}</b> resultados
            </span>
            <div style="display: flex; align-items: center; gap: 6px">
              <button
                class="btn-secondary"
                style="padding: 6px 8px"
                :disabled="page <= 1 || loading"
                @click="page--; runSearch(false)"
              >
                <ChevronLeft :size="14" />
              </button>
              <span
                class="search-accent-bg"
                style="width: 30px; height: 30px; border-radius: 8px; display: grid; place-items: center; font-weight: 700; font-size: 12px"
              >
                {{ page }}
              </span>
              <button
                class="btn-secondary"
                style="padding: 6px 8px"
                :disabled="sortedPlayers.length < 24 || loading"
                @click="page++; runSearch(false)"
              >
                <ChevronRight :size="14" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.search-surface {
  background: radial-gradient(ellipse at 78% 0%, rgba(244, 156, 35, 0.1), transparent 34%), #101113;
}

.search-panel {
  background: linear-gradient(145deg, rgba(31, 32, 35, 0.98), rgba(23, 24, 27, 0.98));
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.search-field {
  background: #151619;
  border: 1px solid rgba(255, 255, 255, 0.09);
  color: #eee;
  outline: none;
}

.search-field:focus {
  border-color: rgba(245, 166, 35, 0.65);
  box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.08);
}

.search-accent-bg {
  background: #f5a623;
  color: #171717;
}

.search-accent-bg:hover:not(:disabled) {
  filter: brightness(1.08);
}

.search-tag {
  border: 1px solid rgba(255, 255, 255, 0.09);
  background: rgba(255, 255, 255, 0.035);
}

.filter-title {
  font-size: 10px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: #85878e;
  font-weight: 700;
}

.search-player-card {
  background: linear-gradient(110deg, rgba(32, 33, 36, 0.98), rgba(25, 26, 29, 0.98));
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 12px;
  padding: 16px 18px;
  transition: 0.18s ease;
}

.search-player-card:hover {
  border-color: rgba(245, 166, 35, 0.35);
  transform: translateY(-1px);
  background: linear-gradient(110deg, #252629, #1b1c1f);
}
</style>
