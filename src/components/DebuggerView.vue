<script setup lang="ts">
import { computed, ref } from "vue";
import {
  LogIn,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
} from "lucide-vue-next";
import type {
  AuthCookies,
  LogEntry,
  PlayerProfileBundle,
} from "../types/gc";

const props = defineProps<{
  cookies: AuthCookies | null;
  profile: PlayerProfileBundle | null;
  authStage: string;
  authMessage: string;
  loadingProfile: boolean;
  clearingCookies: boolean;
  logs: LogEntry[];
}>();

const emit = defineEmits<{
  (e: "start-login"): void;
  (e: "sync-cookies"): void;
  (e: "fetch-profile"): void;
  (e: "clear-cookies"): void;
  (e: "save-manual-cookies", value: string): void;
}>();

const manualCookieInput = ref("");
const showManualCookie = ref(false);

const isAuthenticated = computed(() => Boolean(props.cookies?.cookieHeader));
const player = computed(() => props.profile?.rankedEligibility.data.player ?? null);
const rankeds = computed(() => props.profile?.rankedEligibility.data.rankeds ?? []);
</script>

<template>
  <div class="scroll-area" style="flex: 1; padding: 20px">
    <div style="max-width: 1220px; margin: 0 auto">
      <div style="margin-bottom: 16px">
        <div class="tag" style="color: #a3e635">DEBUGER / AUTH &amp; API INSPECTOR</div>
        <h2 style="font-size: 20px; font-weight: 800; margin: 4px 0 0">
          Steam → GCID &amp; API Nativa<span style="color: #a3e635">.</span>
        </h2>
      </div>

      <div
        style="
          display: grid;
          grid-template-columns: 340px 1fr;
          gap: 16px;
          align-items: start;
        "
      >
        <!-- Coluna esquerda: Autenticação + Logs -->
        <div style="display: flex; flex-direction: column; gap: 14px">
          <section class="panel" style="padding: 16px; display: flex; flex-direction: column; gap: 12px">
            <div style="display: flex; align-items: center; justify-content: space-between; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #8490a2">
              <span>Autenticação Steam → GCID</span>
              <ShieldCheck :size="14" />
            </div>

            <div
              style="
                display: flex;
                align-items: center;
                gap: 8px;
                padding: 9px 11px;
                border-radius: 8px;
                border: 1px solid #242d3b;
                background: #0d121a;
                font-size: 12px;
              "
            >
              <span
                class="dot"
                :class="{
                  on: isAuthenticated,
                  busy: !isAuthenticated && authStage !== 'idle' && authStage !== 'error',
                }"
              ></span>
              <span>{{ authMessage }}</span>
            </div>

            <button class="cta" style="width: 100%" @click="emit('start-login')">
              <LogIn :size="15" />
              ENTRAR COM A STEAM
            </button>

            <div style="display: flex; gap: 8px">
              <button
                class="btn-secondary"
                style="flex: 1"
                @click="emit('sync-cookies')"
              >
                <RefreshCw :size="13" />
                Capturar Cookies
              </button>
              <button
                class="btn-secondary"
                style="flex: 1"
                :disabled="!isAuthenticated || loadingProfile"
                @click="emit('fetch-profile')"
              >
                <UserCheck :size="13" />
                {{ loadingProfile ? "Buscando..." : "Buscar Perfil" }}
              </button>
            </div>

            <button
              class="btn-secondary"
              style="width: 100%; border-color: rgba(239, 68, 68, 0.35); color: #fca5a5"
              :disabled="clearingCookies"
              @click="emit('clear-cookies')"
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
              <div v-if="showManualCookie" style="display: flex; flex-direction: column; gap: 8px; margin-top: 8px">
                <input
                  v-model="manualCookieInput"
                  class="input mono"
                  placeholder="gclubsess=...; cf_clearance=..."
                />
                <button
                  class="btn-secondary"
                  @click="emit('save-manual-cookies', manualCookieInput)"
                >
                  Aplicar Cookie &amp; Buscar API
                </button>
              </div>
            </div>
          </section>

          <section class="panel" style="padding: 16px; display: flex; flex-direction: column; gap: 10px">
            <div style="display: flex; align-items: center; justify-content: space-between; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #8490a2">
              <span>Logs do Fluxo</span>
              <span class="mono">{{ logs.length }}</span>
            </div>
            <div style="display: flex; flex-direction: column; gap: 6px; max-height: 240px; overflow-y: auto">
              <div
                v-for="entry in logs"
                :key="entry.id"
                class="mono"
                style="
                  font-size: 11px;
                  padding: 6px 9px;
                  border-radius: 6px;
                  background: #0b0f16;
                  border: 1px solid #1d2532;
                "
                :style="{
                  borderColor:
                    entry.level === 'error'
                      ? 'rgba(239, 68, 68, 0.4)'
                      : entry.level === 'success'
                        ? 'rgba(163, 230, 53, 0.35)'
                        : '#1d2532',
                  color:
                    entry.level === 'error'
                      ? '#fca5a5'
                      : entry.level === 'success'
                        ? '#d9f99d'
                        : '#cbd5e1',
                }"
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
        <div style="display: flex; flex-direction: column; gap: 14px">
          <section class="panel" style="padding: 16px; display: flex; flex-direction: column; gap: 12px">
            <div style="display: flex; align-items: center; justify-content: space-between; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #8490a2">
              <span>Jogador (GET /api/player/ranked-eligibility)</span>
              <span v-if="profile" class="mono" style="color: #a3e635">ID: {{ profile.playerId }}</span>
            </div>

            <div v-if="player" style="display: flex; flex-direction: column; gap: 12px">
              <div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px">
                <div style="background: #0d121a; border: 1px solid #232c3a; border-radius: 9px; padding: 10px 12px">
                  <div class="tag" style="color: #8490a2">PLAYER ID</div>
                  <div class="mono" style="margin-top: 4px; font-size: 16px; font-weight: 700; color: #a3e635">{{ player.id }}</div>
                </div>
                <div style="background: #0d121a; border: 1px solid #232c3a; border-radius: 9px; padding: 10px 12px">
                  <div class="tag" style="color: #8490a2">LEVEL GC</div>
                  <div style="margin-top: 4px; font-size: 16px; font-weight: 700">{{ player.level ?? "-" }}</div>
                </div>
                <div style="background: #0d121a; border: 1px solid #232c3a; border-radius: 9px; padding: 10px 12px">
                  <div class="tag" style="color: #8490a2">VITÓRIAS</div>
                  <div style="margin-top: 4px; font-size: 16px; font-weight: 700">{{ player.wins ?? "-" }}</div>
                </div>
                <div style="background: #0d121a; border: 1px solid #232c3a; border-radius: 9px; padding: 10px 12px">
                  <div class="tag" style="color: #8490a2">HORAS CS</div>
                  <div style="margin-top: 4px; font-size: 16px; font-weight: 700">{{ player.csPlaytimeInHours ?? "-" }}h</div>
                </div>
                <div style="background: #0d121a; border: 1px solid #232c3a; border-radius: 9px; padding: 10px 12px">
                  <div class="tag" style="color: #8490a2">STEAM (MESES)</div>
                  <div style="margin-top: 4px; font-size: 16px; font-weight: 700">{{ player.steamTimeInMonths ?? "-" }}</div>
                </div>
                <div style="background: #0d121a; border: 1px solid #232c3a; border-radius: 9px; padding: 10px 12px">
                  <div class="tag" style="color: #8490a2">MEDALHAS</div>
                  <div style="margin-top: 4px; font-size: 16px; font-weight: 700">{{ player.medals?.length ?? 0 }}</div>
                </div>
              </div>

              <div style="display: flex; gap: 8px; flex-wrap: wrap">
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

          <section class="panel" style="padding: 16px; display: flex; flex-direction: column; gap: 12px">
            <div style="display: flex; align-items: center; justify-content: space-between; font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #8490a2">
              <span>Filas Ranked Elegíveis</span>
              <span class="mono">{{ rankeds.length }}</span>
            </div>

            <div v-if="rankeds.length > 0" style="display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 10px">
              <div
                v-for="q in rankeds"
                :key="q.id"
                style="background: #0d121a; border: 1px solid #253041; border-radius: 10px; padding: 12px; display: flex; flex-direction: column; gap: 8px"
              >
                <div style="display: flex; justify-content: space-between; align-items: center">
                  <strong style="font-size: 13px">{{ q.name }}</strong>
                  <span class="badge" :class="q.passAllCriterias ? 'ok' : 'err'">
                    {{ q.passAllCriterias ? "ELEGÍVEL" : "BLOQUEADO" }}
                  </span>
                </div>
                <div style="display: flex; justify-content: space-between; font-size: 11px; color: #94a3b8">
                  <span>Tipo: {{ q.type?.key ?? "-" }}</span>
                  <span>{{ q.isOpen ? "Aberta" : "Fechada" }}</span>
                </div>
                <div v-if="q.criterias?.length" style="display: flex; flex-direction: column; gap: 4px">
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

          <section class="panel" style="padding: 16px; display: flex; flex-direction: column; gap: 10px">
            <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.12em; text-transform: uppercase; color: #8490a2">
              Player Card (GET /api/player-card/{{ profile?.playerId ?? "PLAYERID" }})
            </div>
            <pre
              class="mono"
              style="
                margin: 0;
                background: #090c12;
                border: 1px solid #1f2733;
                border-radius: 8px;
                padding: 12px;
                font-size: 11px;
                line-height: 1.5;
                overflow: auto;
                max-height: 280px;
                color: #cbd5e1;
                white-space: pre-wrap;
                word-break: break-word;
              "
            >{{ profile ? JSON.stringify(profile.playerCard, null, 2) : "Aguardando consulta..." }}</pre>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>
