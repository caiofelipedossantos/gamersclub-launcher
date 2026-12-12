<script setup lang="ts">
import { computed } from "vue";
import {
  Activity,
  ArrowLeft,
  ArrowUpRight,
  Award,
  BadgeCheck,
  CalendarDays,
  Crosshair,
  Crown,
  ExternalLink,
  MessageSquare,
  Radio,
  Shield,
  ShieldCheck,
  TrendingUp,
  UserPlus,
  Zap,
} from "lucide-vue-next";
import type { PlayerCard } from "../types/gc";

const props = withDefaults(
  defineProps<{
    playerCard: PlayerCard | null;
    isOwnProfile?: boolean;
    loading?: boolean;
  }>(),
  {
    isOwnProfile: true,
    loading: false,
  }
);

const emit = defineEmits<{
  (e: "back"): void;
  (e: "notify", message: string): void;
  (e: "open-debuger"): void;
}>();

const nick = computed(
  () => props.playerCard?.playerNick || props.playerCard?.name || "Jogador"
);
const fullName = computed(() => props.playerCard?.name || "");
const playerId = computed(() => props.playerCard?.playerId || "-");
const levelNumber = computed(() => props.playerCard?.level ?? 0);
const levelPadded = computed(() => String(levelNumber.value).padStart(2, "0"));
const subscriptionLabel = computed(() =>
  (props.playerCard?.subscription || "free").toUpperCase()
);

const roleLabel = computed(() => {
  const r = props.playerCard?.mainRole?.role;
  if (!r) return "Sem função";
  if (r.toLowerCase() === "awper") return "AWPer";
  return r.charAt(0).toUpperCase() + r.slice(1);
});

const kdrStat = computed(() => {
  const item = props.playerCard?.stats?.find(
    (s) => s.stat.toUpperCase() === "KDR"
  );
  return item?.value ?? "-";
});

const adrStat = computed(() => {
  const item = props.playerCard?.stats?.find(
    (s) => s.stat.toUpperCase() === "ADR"
  );
  return item?.value ?? "-";
});

const kastStat = computed(() => {
  const item = props.playerCard?.stats?.find(
    (s) => s.stat.toUpperCase().includes("KAST")
  );
  return item?.value ?? "-";
});

const kdrBarWidth = computed(() => {
  const val = Number(kdrStat.value);
  if (Number.isNaN(val) || val <= 0) return "0%";
  return `${Math.min(100, Math.round((val / 1.6) * 100))}%`;
});

const adrBarWidth = computed(() => {
  const val = Number(adrStat.value);
  if (Number.isNaN(val) || val <= 0) return "0%";
  return `${Math.min(100, Math.round(val))}%`;
});

const kastBarWidth = computed(() => {
  const raw = String(kastStat.value).replace("%", "");
  const val = Number(raw);
  if (Number.isNaN(val) || val <= 0) return "0%";
  return `${Math.min(100, Math.round(val))}%`;
});

const history = computed(() => {
  const h = props.playerCard?.currentMonthMatchesHistory;
  const matches = h?.matches ?? 0;
  const wins = h?.wins ?? 0;
  const loss = h?.loss ?? 0;
  const winRate = matches > 0 ? (wins / matches) * 100 : 0;
  return {
    matches,
    wins,
    loss,
    winRateFormatted: winRate.toFixed(1).replace(".", ","),
    winRatePercent: `${winRate.toFixed(2)}%`,
  };
});

const medalParts = computed(() => {
  const raw = props.playerCard?.featuredMedal?.name || "";
  if (!raw) return { title: "Nenhuma medalha", subtitle: "" };
  const [title, subtitle] = raw.split(" - ");
  return { title: title || raw, subtitle: subtitle || "" };
});
</script>

<template>
  <div class="scroll-area profile-surface" style="flex: 1; padding: 24px">
    <div v-if="!playerCard" style="max-width: 720px; margin: 40px auto">
      <div class="profile-panel" style="padding: 28px; text-align: center">
        <div class="tag" style="color: #f5a623">PLAYER PROFILE</div>
        <h2 style="font-size: 20px; font-weight: 800; margin: 8px 0">
          Nenhum perfil carregado
        </h2>
        <p style="font-size: 12px; color: #92949b; margin: 0 0 18px">
          Faça login com a Steam na aba DEBUGER para visualizar seu perfil.
        </p>
        <div style="display: flex; gap: 10px; justify-content: center">
          <button class="btn-secondary" @click="emit('back')">
            <ArrowLeft :size="14" />
            Voltar ao Lobby
          </button>
          <button class="profile-accent-btn" @click="emit('open-debuger')">
            Ir para DEBUGER
          </button>
        </div>
      </div>
    </div>

    <div v-else style="max-width: 1320px; margin: 0 auto; display: flex; flex-direction: column; gap: 20px">
      <!-- Breadcrumb / Back -->
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px">
        <button class="btn-secondary" @click="emit('back')">
          <ArrowLeft :size="14" />
          Voltar
        </button>
        <span class="mono" style="font-size: 10px; color: #92949b">
          GAMERS CLUB / PLAYER PROFILE / ID {{ playerId }}
        </span>
      </div>

      <!-- Profile Hero -->
      <section class="profile-panel" style="border-radius: 16px; overflow: hidden; position: relative">
        <div class="profile-soft-grid"></div>
        <div class="profile-glow"></div>

        <div style="position: relative; padding: 26px 28px">
          <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 24px">
            <!-- Avatar + Level Badge -->
            <div style="position: relative; width: 112px; height: 112px; flex-shrink: 0">
              <div
                style="
                  position: absolute;
                  inset: 0;
                  border-radius: 16px;
                  border: 2px solid rgba(245, 166, 35, 0.8);
                  transform: rotate(3deg);
                "
              ></div>
              <div
                style="
                  position: absolute;
                  inset: 0;
                  border-radius: 16px;
                  overflow: hidden;
                  box-shadow: 0 0 0 3px #f5a623, 0 0 24px rgba(245, 166, 35, 0.2);
                  background: #292a2e;
                "
              >
                <img
                  v-if="playerCard.avatar"
                  :src="playerCard.avatar"
                  :alt="`Avatar de ${nick}`"
                  style="width: 100%; height: 100%; object-fit: cover"
                />
              </div>
              <div
                style="
                  position: absolute;
                  bottom: -10px;
                  right: -10px;
                  width: 38px;
                  height: 38px;
                  border-radius: 11px;
                  background: #202125;
                  border: 1px solid rgba(245, 166, 35, 0.6);
                  display: grid;
                  place-items: center;
                "
              >
                <span style="color: #f5a623; font-weight: 900; font-size: 13px">
                  {{ levelPadded }}
                </span>
              </div>
            </div>

            <!-- Identity -->
            <div style="flex: 1; min-width: 240px">
              <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 6px">
                <span style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.2em; font-weight: 700; color: #f5a623">
                  Player profile
                </span>
                <span style="width: 4px; height: 4px; border-radius: 999px; background: #52525b"></span>
                <span class="mono" style="font-size: 11px; color: #92949b">ID {{ playerId }}</span>
              </div>

              <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 10px">
                <h1 style="font-size: 32px; font-weight: 900; letter-spacing: -0.02em; margin: 0">
                  {{ nick }}
                </h1>
                <img
                  v-if="playerCard.countryFlag"
                  :src="playerCard.countryFlag"
                  alt="País"
                  style="width: 24px; height: 16px; object-fit: cover; border-radius: 2px"
                />
                <span
                  v-if="playerCard.isPrime"
                  style="
                    display: inline-flex;
                    align-items: center;
                    gap: 5px;
                    font-size: 10px;
                    text-transform: uppercase;
                    letter-spacing: 0.08em;
                    font-weight: 700;
                    padding: 4px 10px;
                    border-radius: 6px;
                    background: rgba(245, 166, 35, 0.12);
                    color: #fcd34d;
                    border: 1px solid rgba(245, 166, 35, 0.25);
                  "
                >
                  <Crown :size="12" /> Prime
                </span>
                <span
                  v-if="playerCard.verified"
                  style="
                    display: inline-flex;
                    align-items: center;
                    gap: 5px;
                    font-size: 10px;
                    text-transform: uppercase;
                    letter-spacing: 0.08em;
                    font-weight: 700;
                    padding: 4px 10px;
                    border-radius: 6px;
                    background: rgba(56, 189, 248, 0.12);
                    color: #7dd3fc;
                    border: 1px solid rgba(56, 189, 248, 0.25);
                  "
                >
                  <BadgeCheck :size="12" /> Verificado
                </span>
              </div>

              <p style="font-size: 13px; color: #92949b; margin: 6px 0 0">
                <template v-if="fullName">{{ fullName }} <span style="margin: 0 6px; color: #3f3f46">/</span></template>
                {{ roleLabel }}
                <span style="margin: 0 6px; color: #3f3f46">/</span>
                {{ isOwnProfile ? "Sua conta conectada" : "Perfil da comunidade" }}
              </p>

              <div style="display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px">
                <span class="profile-pill">
                  <span style="width: 6px; height: 6px; border-radius: 999px; background: #34d399"></span>
                  Conta ativa
                </span>
                <span class="profile-pill">
                  <Crosshair :size="13" style="color: #f5a623" />
                  {{ roleLabel }}
                </span>
                <span class="profile-pill">
                  <ShieldCheck :size="13" style="color: #92949b" />
                  Jogador confiável: {{ playerCard.isTrusted ? "sim" : "não" }}
                </span>
              </div>
            </div>

            <!-- Action Buttons (para outros jogadores) -->
            <div v-if="!isOwnProfile" style="display: flex; flex-direction: column; gap: 8px">
              <button
                class="profile-accent-btn"
                @click="emit('notify', `Solicitação de amizade enviada para ${nick}.`)"
              >
                <UserPlus :size="14" /> ADICIONAR AMIGO
              </button>
              <button
                class="btn-secondary"
                @click="emit('notify', `Abrindo conversa com ${nick}...`)"
              >
                <MessageSquare :size="14" /> MENSAGEM
              </button>
            </div>
          </div>
        </div>

        <!-- Bottom Summary Strip -->
        <div
          style="
            position: relative;
            border-top: 1px solid rgba(255, 255, 255, 0.06);
            display: grid;
            grid-template-columns: repeat(3, 1fr);
            background: rgba(0, 0, 0, 0.16);
          "
        >
          <div style="padding: 14px; text-align: center; border-right: 1px solid rgba(255, 255, 255, 0.06)">
            <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.16em; color: #92949b">
              Nível GC
            </div>
            <div style="font-size: 20px; font-weight: 900; margin-top: 4px">
              {{ levelPadded }} <span style="font-size: 12px; font-weight: 500; color: #92949b">/ 20</span>
            </div>
          </div>
          <div style="padding: 14px; text-align: center; border-right: 1px solid rgba(255, 255, 255, 0.06)">
            <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.16em; color: #92949b">
              Plano
            </div>
            <div style="font-size: 20px; font-weight: 900; margin-top: 4px">
              {{ subscriptionLabel }}
            </div>
          </div>
          <div style="padding: 14px; text-align: center">
            <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.16em; color: #92949b">
              Status
            </div>
            <div style="font-size: 20px; font-weight: 900; margin-top: 4px; color: #34d399">
              ONLINE
            </div>
          </div>
        </div>
      </section>

      <!-- Main Grid -->
      <div style="display: grid; grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr); gap: 20px; align-items: start">
        <!-- Left 8 cols -->
        <div style="display: flex; flex-direction: column; gap: 20px">
          <!-- Performance -->
          <section>
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px">
              <div>
                <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.2em; color: #f5a623; font-weight: 700">
                  Performance
                </div>
                <h2 style="font-size: 17px; font-weight: 700; margin: 3px 0 0">Estatísticas de jogo</h2>
              </div>
              <span style="font-size: 11px; color: #92949b; display: inline-flex; align-items: center; gap: 5px">
                <CalendarDays :size="13" /> Geral
              </span>
            </div>

            <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px">
              <div class="profile-panel" style="border-radius: 12px; padding: 18px">
                <div style="display: flex; justify-content: space-between; align-items: center">
                  <span style="font-size: 11px; color: #92949b; font-weight: 600">K/D RATIO</span>
                  <Crosshair :size="15" style="color: #f5a623" />
                </div>
                <div style="font-size: 28px; font-weight: 900; margin-top: 10px">{{ kdrStat }}</div>
                <div style="font-size: 11px; color: #34d399; margin-top: 6px; display: flex; align-items: center; gap: 4px">
                  <TrendingUp :size="12" />
                  {{ Number(kdrStat) >= 1 ? "Acima de 1.00" : "Em evolução" }}
                </div>
                <div style="height: 4px; border-radius: 999px; background: rgba(255, 255, 255, 0.06); margin-top: 14px">
                  <div class="profile-stat-bar" :style="{ width: kdrBarWidth }"></div>
                </div>
              </div>

              <div class="profile-panel" style="border-radius: 12px; padding: 18px">
                <div style="display: flex; justify-content: space-between; align-items: center">
                  <span style="font-size: 11px; color: #92949b; font-weight: 600">ADR</span>
                  <Zap :size="15" style="color: #f5a623" />
                </div>
                <div style="font-size: 28px; font-weight: 900; margin-top: 10px">
                  {{ adrStat }}<span style="font-size: 13px; color: #92949b; margin-left: 4px">dmg</span>
                </div>
                <div style="font-size: 11px; color: #92949b; margin-top: 6px">Dano médio por round</div>
                <div style="height: 4px; border-radius: 999px; background: rgba(255, 255, 255, 0.06); margin-top: 14px">
                  <div class="profile-stat-bar" :style="{ width: adrBarWidth }"></div>
                </div>
              </div>

              <div class="profile-panel" style="border-radius: 12px; padding: 18px">
                <div style="display: flex; justify-content: space-between; align-items: center">
                  <span style="font-size: 11px; color: #92949b; font-weight: 600">KAST</span>
                  <Activity :size="15" style="color: #f5a623" />
                </div>
                <div style="font-size: 28px; font-weight: 900; margin-top: 10px">{{ kastStat }}</div>
                <div style="font-size: 11px; color: #92949b; margin-top: 6px">Rounds com impacto</div>
                <div style="height: 4px; border-radius: 999px; background: rgba(255, 255, 255, 0.06); margin-top: 14px">
                  <div class="profile-stat-bar" :style="{ width: kastBarWidth }"></div>
                </div>
              </div>
            </div>
          </section>

          <!-- Match History -->
          <section class="profile-panel" style="border-radius: 12px; padding: 20px">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 18px">
              <div>
                <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.2em; color: #f5a623; font-weight: 700">
                  Últimos 30 dias
                </div>
                <h2 style="font-size: 17px; font-weight: 700; margin: 3px 0 0">Histórico de partidas</h2>
              </div>
              <button
                style="border: none; background: transparent; font-size: 12px; color: #92949b; display: inline-flex; align-items: center; gap: 4px"
                @click="emit('notify', 'Histórico detalhado em breve.')"
              >
                Ver histórico <ArrowUpRight :size="13" />
              </button>
            </div>

            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px">
              <div style="border-radius: 8px; background: rgba(255, 255, 255, 0.03); padding: 14px">
                <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #92949b">Partidas</div>
                <div style="font-size: 24px; font-weight: 900; margin-top: 6px">
                  {{ String(history.matches).padStart(2, "0") }}
                </div>
              </div>
              <div style="border-radius: 8px; background: rgba(52, 211, 153, 0.06); border: 1px solid rgba(52, 211, 153, 0.12); padding: 14px">
                <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #34d399">Vitórias</div>
                <div style="font-size: 24px; font-weight: 900; margin-top: 6px; color: #6ee7b7">
                  {{ String(history.wins).padStart(2, "0") }}
                </div>
              </div>
              <div style="border-radius: 8px; background: rgba(248, 113, 113, 0.06); border: 1px solid rgba(248, 113, 113, 0.12); padding: 14px">
                <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: #f87171">Derrotas</div>
                <div style="font-size: 24px; font-weight: 900; margin-top: 6px; color: #fca5a5">
                  {{ String(history.loss).padStart(2, "0") }}
                </div>
              </div>
            </div>

            <div style="margin-top: 18px; display: flex; justify-content: space-between; font-size: 12px">
              <span style="color: #92949b">Taxa de vitória</span>
              <span style="font-weight: 700">{{ history.winRateFormatted }}%</span>
            </div>
            <div style="height: 8px; border-radius: 999px; background: rgba(248, 113, 113, 0.2); overflow: hidden; margin-top: 8px; display: flex">
              <div style="height: 100%; background: #34d399; border-radius: 999px" :style="{ width: history.winRatePercent }"></div>
            </div>
            <div style="display: flex; justify-content: space-between; margin-top: 8px; font-size: 10px; color: #92949b">
              <span>{{ history.wins }} vitórias</span>
              <span>{{ history.loss }} derrotas</span>
            </div>
          </section>
        </div>

        <!-- Right 4 cols -->
        <div style="display: flex; flex-direction: column; gap: 20px">
          <!-- Featured Medal -->
          <section class="profile-panel" style="border-radius: 12px; padding: 18px">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px">
              <div>
                <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.2em; color: #f5a623; font-weight: 700">
                  Destaque
                </div>
                <h2 style="font-size: 17px; font-weight: 700; margin: 3px 0 0">Medalha</h2>
              </div>
              <Award :size="18" style="color: #f5a623" />
            </div>

            <div
              style="
                border-radius: 12px;
                background: linear-gradient(135deg, #28292d, #191a1d);
                border: 1px solid rgba(255, 255, 255, 0.06);
                padding: 16px;
                display: flex;
                align-items: center;
                gap: 14px;
              "
            >
              <div
                style="
                  width: 72px;
                  height: 72px;
                  border-radius: 12px;
                  background: rgba(0, 0, 0, 0.25);
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  flex-shrink: 0;
                "
              >
                <img
                  v-if="playerCard.featuredMedal?.image"
                  :src="playerCard.featuredMedal.image"
                  :alt="medalParts.title"
                  style="max-width: 100%; max-height: 100%; object-fit: contain"
                />
              </div>
              <div style="min-width: 0">
                <div style="font-size: 9px; text-transform: uppercase; letter-spacing: 0.18em; color: #92949b; margin-bottom: 4px">
                  Conquista equipada
                </div>
                <div style="font-weight: 700; font-size: 13px; line-height: 1.3">{{ medalParts.title }}</div>
                <div v-if="medalParts.subtitle" style="font-size: 11px; color: #92949b; margin-top: 3px">
                  {{ medalParts.subtitle }}
                </div>
                <div
                  style="
                    display: inline-flex;
                    margin-top: 10px;
                    font-size: 9px;
                    text-transform: uppercase;
                    letter-spacing: 0.08em;
                    color: #f5a623;
                    background: rgba(245, 166, 35, 0.1);
                    border: 1px solid rgba(245, 166, 35, 0.2);
                    border-radius: 4px;
                    padding: 3px 8px;
                  "
                >
                  Em destaque
                </div>
              </div>
            </div>
          </section>

          <!-- Streaming -->
          <section class="profile-panel" style="border-radius: 12px; padding: 18px">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px">
              <div>
                <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.2em; color: #f5a623; font-weight: 700">
                  Presença online
                </div>
                <h2 style="font-size: 17px; font-weight: 700; margin: 3px 0 0">Streaming</h2>
              </div>
              <Radio :size="18" style="color: #92949b" />
            </div>

            <div style="display: flex; align-items: center; gap: 12px">
              <div
                style="
                  width: 40px;
                  height: 40px;
                  border-radius: 8px;
                  background: rgba(168, 85, 247, 0.12);
                  border: 1px solid rgba(192, 132, 252, 0.22);
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  color: #d8b4fe;
                "
              >
                <Radio :size="18" />
              </div>
              <div style="flex: 1; min-width: 0">
                <div style="font-size: 13px; font-weight: 600">
                  {{ playerCard.streaming?.name || "Não conectado" }}
                </div>
                <div style="font-size: 11px; color: #92949b">
                  {{ playerCard.streaming?.name ? "Canal conectado" : "Sem canal vinculado" }}
                </div>
              </div>
              <span
                style="
                  font-size: 9px;
                  text-transform: uppercase;
                  letter-spacing: 0.08em;
                  font-weight: 700;
                  border-radius: 4px;
                  padding: 3px 8px;
                "
                :style="{
                  background: playerCard.streaming?.live ? 'rgba(52, 211, 153, 0.14)' : 'rgba(255, 255, 255, 0.06)',
                  color: playerCard.streaming?.live ? '#34d399' : '#a1a1aa',
                }"
              >
                {{ playerCard.streaming?.live ? "Ao vivo" : "Offline" }}
              </span>
            </div>

            <a
              v-if="playerCard.streaming?.name"
              :href="`https://twitch.tv/${playerCard.streaming.name}`"
              target="_blank"
              rel="noreferrer"
              class="btn-secondary"
              style="width: 100%; margin-top: 14px; text-decoration: none"
            >
              Acessar canal <ExternalLink :size="12" />
            </a>
          </section>

          <!-- Competitive Identity -->
          <section class="profile-panel" style="border-radius: 12px; padding: 18px">
            <div style="display: flex; align-items: center; justify-content: space-between">
              <div>
                <div style="font-size: 10px; text-transform: uppercase; letter-spacing: 0.2em; color: #f5a623; font-weight: 700">
                  Identidade
                </div>
                <h2 style="font-size: 17px; font-weight: 700; margin: 3px 0 0">Perfil competitivo</h2>
              </div>
              <Shield :size="18" style="color: #92949b" />
            </div>

            <div style="margin-top: 14px; display: flex; flex-direction: column; gap: 10px; font-size: 12px">
              <div style="display: flex; justify-content: space-between">
                <span style="color: #92949b">Função principal</span>
                <span style="font-weight: 600">{{ roleLabel }}</span>
              </div>
              <div style="display: flex; justify-content: space-between">
                <span style="color: #92949b">Jogador profissional</span>
                <span style="color: #a1a1aa">{{ playerCard.isPro ? "Sim" : "Não" }}</span>
              </div>
              <div style="display: flex; justify-content: space-between">
                <span style="color: #92949b">Jogador oficial</span>
                <span style="color: #a1a1aa">{{ playerCard.isOfficial ? "Sim" : "Não" }}</span>
              </div>
              <div style="display: flex; justify-content: space-between">
                <span style="color: #92949b">Em calibração</span>
                <span style="color: #a1a1aa">{{ playerCard.isCalibrating ? "Sim" : "Não" }}</span>
              </div>
              <div style="display: flex; justify-content: space-between">
                <span style="color: #92949b">Major player</span>
                <span style="color: #a1a1aa">{{ playerCard.isMajorPlayer ? "Sim" : "Não" }}</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.profile-surface {
  background: radial-gradient(ellipse at 78% 0%, rgba(244, 156, 35, 0.1), transparent 34%), #101113;
}

.profile-panel {
  background: linear-gradient(145deg, rgba(31, 32, 35, 0.98), rgba(23, 24, 27, 0.98));
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.profile-soft-grid {
  position: absolute;
  inset: 0;
  opacity: 0.4;
  background-image: linear-gradient(rgba(255, 255, 255, 0.025) 1px, transparent 1px),
    linear-gradient(90deg, rgba(255, 255, 255, 0.025) 1px, transparent 1px);
  background-size: 32px 32px;
}

.profile-glow {
  position: absolute;
  right: -64px;
  top: -128px;
  width: 480px;
  height: 360px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.1);
  filter: blur(100px);
}

.profile-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #d4d4d8;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.07);
  border-radius: 8px;
  padding: 7px 11px;
}

.profile-stat-bar {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #f5a623, #d97706);
}

.profile-accent-btn {
  border: none;
  background: #f5a623;
  color: #171717;
  border-radius: 8px;
  padding: 10px 16px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
}

.profile-accent-btn:hover {
  filter: brightness(1.08);
}
</style>
