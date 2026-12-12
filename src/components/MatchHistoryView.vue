<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import {
  CalendarClock,
  CalendarDays,
  Crosshair,
  Gamepad2,
  Info,
  RefreshCw,
  Target,
  Trophy,
} from "lucide-vue-next";
import { getBoxHistory, getBoxHistoryByMonth } from "../services/gcLauncher";
import type {
  BoxHistoryFilterResponse,
  BoxHistoryResponse,
} from "../types/gc";

const props = defineProps<{
  playerId: string | null;
  isAuthenticated: boolean;
}>();

const emit = defineEmits<{
  (e: "notify", message: string, type?: "success" | "info" | "error" | "warn"): void;
  (e: "open-debuger"): void;
}>();

const monthNames = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const statDescriptions: Record<string, string> = {
  KDR: "Relação abates / mortes",
  ADR: "Dano médio por rodada",
  Matou: "Abates confirmados",
  Morreu: "Mortes registradas",
  "KAST%": "Participação por rodada",
  "Multi Kills": "Rodadas com múltiplos abates",
  "First kills": "Primeiro abate da rodada",
  "HS%": "Abates na cabeça",
  "Bombas pla.": "Bombas plantadas",
  "Bombas def.": "Bombas defusadas",
};

const hitboxLabels: Array<{ label: string; key: keyof NonNullable<NonNullable<BoxHistoryFilterResponse["character"]>["hitbox"]> }> = [
  { label: "Cabeça", key: "head" },
  { label: "Peito", key: "chest" },
  { label: "Abdômen", key: "stomach" },
  { label: "Braço esquerdo", key: "leftArm" },
  { label: "Braço direito", key: "rightArm" },
  { label: "Perna esquerda", key: "leftLeg" },
  { label: "Perna direita", key: "rightLeg" },
];

const loading = ref(false);
const errorMsg = ref("");
const generalData = ref<BoxHistoryResponse | null>(null);
const monthData = ref<BoxHistoryFilterResponse | null>(null);
const selectedPeriod = ref<string>("all");
const selectedServer = ref<string>("COMPETITIVO (LOBBY)");

const activeData = computed<BoxHistoryFilterResponse | null>(() =>
  selectedPeriod.value === "all" ? generalData.value : monthData.value
);

const months = computed(() => generalData.value?.months ?? []);
const servers = computed(() => {
  const list = activeData.value?.servers ?? generalData.value?.servers ?? [];
  return list.length ? list : [{ key: "COMPETITIVO (LOBBY)", value: "COMPETITIVO (LOBBY)" }];
});

const matchesCount = computed(() => activeData.value?.matches?.matches ?? 0);
const winsCount = computed(() => activeData.value?.matches?.wins ?? 0);
const lossCount = computed(() => activeData.value?.matches?.loss ?? 0);
const winRate = computed(() =>
  matchesCount.value > 0 ? Math.round((winsCount.value / matchesCount.value) * 100) : 0
);

const statsList = computed(() => activeData.value?.stat ?? []);
const killsValue = computed(
  () => statsList.value.find((s) => s.stat === "Matou")?.value ?? "—"
);
const deathsValue = computed(
  () => statsList.value.find((s) => s.stat === "Morreu")?.value ?? "—"
);

const hitbox = computed(() => activeData.value?.character?.hitbox ?? {});
const totalHits = computed(() => activeData.value?.character?.totalHits ?? 0);
const monthMatches = computed(() => activeData.value?.monthMatches ?? []);

const periodCaption = computed(() => {
  if (selectedPeriod.value === "all") return "Visão geral • Todos os períodos";
  return `Visão mensal • ${labelMonth(selectedPeriod.value)}`;
});

function labelMonth(value: string): string {
  const [y, m] = value.split("-");
  const idx = Number(m) - 1;
  return monthNames[idx] ? `${monthNames[idx]} de ${y}` : value;
}

async function loadGeneralHistory() {
  if (!props.isAuthenticated || !props.playerId) return;
  loading.value = true;
  errorMsg.value = "";
  try {
    const res = await getBoxHistory(props.playerId);
    generalData.value = res;
    if (res.servers?.length) {
      selectedServer.value = res.servers[0].value;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    errorMsg.value = msg;
    emit("notify", `Erro ao carregar histórico: ${msg}`, "error");
  } finally {
    loading.value = false;
  }
}

async function onPeriodChange() {
  if (selectedPeriod.value === "all") {
    monthData.value = null;
    return;
  }
  if (!props.isAuthenticated || !props.playerId) return;

  loading.value = true;
  errorMsg.value = "";
  try {
    monthData.value = await getBoxHistoryByMonth(props.playerId, selectedPeriod.value);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    errorMsg.value = msg;
    emit("notify", `Erro ao carregar mês ${selectedPeriod.value}: ${msg}`, "error");
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  if (props.isAuthenticated && props.playerId) {
    loadGeneralHistory();
  }
});

watch(
  () => props.playerId,
  (newId) => {
    if (newId && props.isAuthenticated) {
      selectedPeriod.value = "all";
      loadGeneralHistory();
    }
  }
);
</script>

<template>
  <div class="scroll-area history-surface" style="flex: 1; padding: 24px 28px">
    <div style="max-width: 1460px; margin: 0 auto">
      <!-- Header -->
      <div style="display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 16px; margin-bottom: 22px">
        <div>
          <div style="color: #f5a623; font-size: 10px; font-weight: 800; letter-spacing: 0.2em; text-transform: uppercase; margin-bottom: 6px">
            DESEMPENHO DO JOGADOR
          </div>
          <h1 style="font-size: 26px; font-weight: 800; letter-spacing: -0.02em; margin: 0">
            Histórico de partidas
          </h1>
          <p style="color: #92949b; margin: 5px 0 0; font-size: 13px">
            Acompanhe seus resultados e evolução dentro dos servidores.
          </p>
        </div>

        <div style="display: flex; flex-wrap: wrap; gap: 9px; align-items: center">
          <select v-model="selectedServer" class="history-select">
            <option v-for="srv in servers" :key="srv.key" :value="srv.value">
              {{ srv.value }}
            </option>
          </select>

          <select
            v-model="selectedPeriod"
            class="history-select"
            :disabled="loading || !isAuthenticated"
            @change="onPeriodChange"
          >
            <option value="all">Todo o período</option>
            <option v-for="m in months" :key="m" :value="m">
              {{ labelMonth(m) }}
            </option>
          </select>

          <button
            class="btn-secondary"
            :disabled="loading || !isAuthenticated || !playerId"
            @click="selectedPeriod === 'all' ? loadGeneralHistory() : onPeriodChange()"
          >
            <RefreshCw :size="14" />
            {{ loading ? "Carregando..." : "Atualizar" }}
          </button>
        </div>
      </div>

      <!-- Not authenticated -->
      <div
        v-if="!isAuthenticated || !playerId"
        class="history-panel"
        style="border-radius: 12px; padding: 30px; text-align: center"
      >
        <div style="font-weight: 700; font-size: 15px">Sessão necessária para consultar o histórico</div>
        <p style="font-size: 12px; color: #92949b; margin: 6px 0 16px">
          Faça login com a Steam em Desenvolvedor → Debuger para carregar seus dados de <code>/api/box/history</code>.
        </p>
        <button
          style="border: none; background: #f5a623; color: #171717; border-radius: 8px; padding: 9px 18px; font-size: 12px; font-weight: 700"
          @click="emit('open-debuger')"
        >
          Ir para Debuger
        </button>
      </div>

      <template v-else>
        <div
          v-if="errorMsg"
          class="history-panel"
          style="border-radius: 10px; padding: 14px; color: #fca5a5; font-size: 12px; margin-bottom: 16px"
        >
          {{ errorMsg }}
        </div>

        <!-- Section: Overview -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin: 12px 0">
          <div class="history-section-title">Resumo de desempenho</div>
          <div style="color: #92949b; font-size: 11px">{{ periodCaption }}</div>
        </div>

        <section style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 13px">
          <div class="history-panel" style="border-radius: 11px; padding: 18px">
            <div style="display: flex; align-items: center; justify-content: space-between; color: #92949b; font-size: 11px; font-weight: 600">
              <span style="display: flex; align-items: center; gap: 8px">
                <span class="history-icon-box"><Gamepad2 :size="14" /></span>
                Partidas disputadas
              </span>
              <span class="mono" style="font-size: 10px">TOTAL</span>
            </div>
            <div style="font-size: 30px; font-weight: 800; margin: 12px 0 3px">{{ matchesCount }}</div>
            <div style="color: #92949b; font-size: 11px">Partidas no período selecionado</div>
          </div>

          <div class="history-panel" style="border-radius: 11px; padding: 18px; display: flex; flex-direction: column; justify-content: space-between">
            <div style="display: flex; align-items: center; gap: 8px; color: #92949b; font-size: 11px; font-weight: 600">
              <span class="history-icon-box"><Trophy :size="14" /></span>
              Resultados
            </div>
            <div style="display: flex; gap: 24px; margin-top: 10px">
              <div>
                <strong style="font-size: 23px; display: block; color: #34d399">{{ winsCount }}</strong>
                <span style="font-size: 10px; color: #92949b">Vitórias</span>
              </div>
              <div>
                <strong style="font-size: 23px; display: block; color: #f87171">{{ lossCount }}</strong>
                <span style="font-size: 10px; color: #92949b">Derrotas</span>
              </div>
              <div>
                <strong style="font-size: 23px; display: block">{{ winRate }}%</strong>
                <span style="font-size: 10px; color: #92949b">Win rate</span>
              </div>
            </div>
            <div style="height: 6px; background: #292a2e; border-radius: 10px; overflow: hidden; display: flex; margin-top: 14px">
              <div style="background: #34d399; height: 100%" :style="{ width: winRate + '%' }"></div>
              <div style="background: #f87171; height: 100%" :style="{ width: (100 - winRate) + '%' }"></div>
            </div>
            <div style="display: flex; justify-content: space-between; color: #92949b; font-size: 10px; margin-top: 7px">
              <span>Vitórias</span>
              <span>Derrotas</span>
            </div>
          </div>

          <div class="history-panel" style="border-radius: 11px; padding: 18px">
            <div style="display: flex; align-items: center; justify-content: space-between; color: #92949b; font-size: 11px; font-weight: 600">
              <span style="display: flex; align-items: center; gap: 8px">
                <span class="history-icon-box"><Target :size="14" /></span>
                Eliminações
              </span>
              <span class="mono" style="font-size: 10px">K / D</span>
            </div>
            <div style="font-size: 30px; font-weight: 800; margin: 12px 0 3px">
              {{ killsValue }}
              <span style="font-size: 15px; color: #92949b; font-weight: 600">/ {{ deathsValue }}</span>
            </div>
            <div style="color: #92949b; font-size: 11px">Abates e mortes no período</div>
          </div>
        </section>

        <!-- Section: Individual Stats -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin: 24px 0 12px">
          <div class="history-section-title">Estatísticas individuais</div>
          <div style="color: #92949b; font-size: 11px">Indicadores de performance</div>
        </div>

        <section style="display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 11px">
          <div
            v-for="(item, idx) in statsList"
            :key="item.stat"
            class="history-panel"
            :class="{ 'history-stat-primary': idx < 2 }"
            style="border-radius: 11px; padding: 14px 15px"
          >
            <div style="font-size: 10px; color: #92949b; font-weight: 700; letter-spacing: 0.05em; text-transform: uppercase">
              {{ item.stat }}
            </div>
            <div
              style="font-size: 22px; font-weight: 800; margin-top: 8px"
              :style="{ color: idx < 2 ? '#f5a623' : '#f4f4f5' }"
            >
              {{ item.value }}
            </div>
            <div style="font-size: 10px; color: #71717a; margin-top: 3px">
              {{ statDescriptions[item.stat] || "" }}
            </div>
          </div>
        </section>

        <!-- Section: Combat Analysis -->
        <div style="display: flex; justify-content: space-between; align-items: center; margin: 24px 0 12px">
          <div class="history-section-title">Análise de combate</div>
          <div style="color: #92949b; font-size: 11px">Dados disponibilizados pela Gamers Club</div>
        </div>

        <section style="display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 13px">
          <div class="history-panel" style="border-radius: 11px; padding: 18px; min-height: 210px">
            <div style="display: flex; align-items: center; justify-content: space-between">
              <div>
                <div style="font-size: 13px; font-weight: 700">Distribuição de acertos</div>
                <div style="font-size: 10px; color: #92949b; margin-top: 3px">
                  Acertos registrados por região do corpo
                </div>
              </div>
              <span class="history-icon-box"><Crosshair :size="14" /></span>
            </div>

            <div style="display: flex; align-items: center; gap: 28px; margin-top: 18px">
              <div class="silhouette">
                <div class="body-shape">
                  <div class="arm left"></div>
                  <div class="arm right"></div>
                </div>
              </div>
              <div style="flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 10px 18px">
                <div
                  v-for="h in hitboxLabels"
                  :key="h.key"
                  style="
                    display: flex;
                    justify-content: space-between;
                    gap: 12px;
                    color: #92949b;
                    font-size: 11px;
                    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
                    padding-bottom: 6px;
                  "
                >
                  <span>{{ h.label }}</span>
                  <b style="color: #f4f4f5">{{ hitbox[h.key] ?? 0 }}</b>
                </div>
              </div>
            </div>

            <div style="font-size: 10px; color: #71717a; margin-top: 12px">
              {{
                totalHits > 0
                  ? `${totalHits} acertos registrados no período.`
                  : "Nenhum dado de hitbox disponível para este período."
              }}
            </div>
          </div>

          <div class="history-panel" style="border-radius: 11px; padding: 18px; min-height: 210px">
            <div style="display: flex; align-items: center; justify-content: space-between">
              <div>
                <div style="font-size: 13px; font-weight: 700">Partidas do período</div>
                <div style="font-size: 10px; color: #92949b; margin-top: 3px">
                  Detalhamento das partidas selecionadas
                </div>
              </div>
              <span class="history-icon-box"><CalendarDays :size="14" /></span>
            </div>

            <div
              v-if="monthMatches.length === 0"
              style="
                height: 140px;
                display: flex;
                align-items: center;
                justify-content: center;
                flex-direction: column;
                color: #92949b;
                text-align: center;
                gap: 6px;
              "
            >
              <CalendarClock :size="22" style="color: #71717a" />
              <strong style="font-size: 11px; color: #d4d4d8">Nenhuma partida detalhada</strong>
              <span style="font-size: 10px">Não há partidas individuais disponíveis neste retorno.</span>
            </div>
            <div v-else style="margin-top: 14px; font-size: 12px; color: #d4d4d8">
              {{ monthMatches.length }} partida(s) retornada(s) pela API.
            </div>
          </div>
        </section>

        <div style="color: #71717a; font-size: 10px; margin-top: 18px; display: flex; align-items: center; gap: 7px">
          <Info :size="13" style="color: #f5a623" />
          As estatísticas são atualizadas conforme o período selecionado via <code>/api/box/history</code> e <code>/api/box/historyFilterDate</code>.
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.history-surface {
  background: radial-gradient(ellipse at 78% 0%, rgba(244, 156, 35, 0.1), transparent 34%), #101113;
}

.history-panel {
  background: linear-gradient(145deg, rgba(31, 32, 35, 0.98), rgba(23, 24, 27, 0.98));
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.history-stat-primary {
  border-color: rgba(245, 166, 35, 0.35);
  background: linear-gradient(145deg, rgba(245, 166, 35, 0.1), rgba(23, 24, 27, 0.98));
}

.history-select {
  background: #151619;
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #f4f4f5;
  padding: 9px 14px;
  border-radius: 8px;
  min-width: 180px;
  outline: none;
  font-size: 12px;
}

.history-select:focus {
  border-color: rgba(245, 166, 35, 0.65);
}

.history-section-title {
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  font-weight: 800;
  color: #d4d4d8;
}

.history-icon-box {
  width: 26px;
  height: 26px;
  border-radius: 7px;
  background: rgba(245, 166, 35, 0.12);
  color: #f5a623;
  display: grid;
  place-items: center;
}

.silhouette {
  height: 120px;
  width: 96px;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0.85;
}

.body-shape {
  position: relative;
  width: 34px;
  height: 82px;
  background: #2b2d33;
  border-radius: 16px 16px 10px 10px;
}

.body-shape:before {
  content: "";
  position: absolute;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #3a3d45;
  top: -28px;
  left: 5px;
}

.body-shape:after {
  content: "";
  position: absolute;
  width: 14px;
  height: 40px;
  background: #2b2d33;
  left: 10px;
  bottom: -34px;
  border-radius: 8px;
}

.arm {
  position: absolute;
  width: 10px;
  height: 50px;
  background: #2b2d33;
  top: 8px;
  border-radius: 9px;
}

.arm.left {
  left: -10px;
  transform: rotate(14deg);
}

.arm.right {
  right: -10px;
  transform: rotate(-14deg);
}
</style>
