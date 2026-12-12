<script setup lang="ts">
import type { SocketCredentials } from "../../services/gcSocketManager";

defineProps<{
  credentials: SocketCredentials;
  schemaLabel: string;
  schemaOriginalLoaded: boolean;
  optS4ImmediateAuth: boolean;
  optAutoReconnect: boolean;
}>();

const emit = defineEmits<{
  (e: "update:optS4ImmediateAuth", val: boolean): void;
  (e: "update:optAutoReconnect", val: boolean): void;
  (e: "clear"): void;
}>();
</script>

<template>
  <section
    style="
      background: linear-gradient(145deg, rgba(31, 32, 35, 0.98), rgba(23, 24, 27, 0.98));
      border: 1px solid rgba(255, 255, 255, 0.07);
      border-radius: 12px;
      padding: 16px;
    "
  >
    <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 12px">
      <div style="font-weight: 700; font-size: 13px; color: #f4f4f5">
        Credenciais de Sessão (Preenchimento Automático)
      </div>
      <span
        class="badge"
        :class="schemaOriginalLoaded ? 'ok' : 'warn'"
      >
        {{ schemaLabel }}
      </span>
    </div>

    <div style="display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 10px">
      <div>
        <label class="cred-label">User ID (id)</label>
        <input v-model="credentials.id" type="number" placeholder="2329412" class="cred-input mono" />
      </div>
      <div>
        <label class="cred-label">Expiração (exp)</label>
        <input v-model="credentials.exp" type="number" placeholder="1796917110" class="cred-input mono" />
      </div>
      <div>
        <label class="cred-label">Room (room)</label>
        <input v-model="credentials.room" type="number" class="cred-input mono" />
      </div>
      <div>
        <label class="cred-label">Type (type)</label>
        <input v-model="credentials.type" type="number" class="cred-input mono" />
      </div>
      <div>
        <label class="cred-label">Token Protobuf</label>
        <input v-model="credentials.token" type="password" autocomplete="off" placeholder="••••••••" class="cred-input mono" />
      </div>
      <div>
        <label class="cred-label">JWT Oathkeeper (S2)</label>
        <input v-model="credentials.jwt" type="password" autocomplete="off" placeholder="eyJ..." class="cred-input mono" />
      </div>
    </div>

    <div
      style="
        margin-top: 12px;
        padding-top: 12px;
        border-top: 1px solid rgba(255, 255, 255, 0.06);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        font-size: 11px;
      "
    >
      <div style="display: flex; flex-wrap: wrap; gap: 16px">
        <label style="display: inline-flex; align-items: center; gap: 6px; cursor: pointer; color: #d4d4d8">
          <input
            type="checkbox"
            :checked="optS4ImmediateAuth"
            style="accent-color: #f5a623"
            @change="emit('update:optS4ImmediateAuth', ($event.target as HTMLInputElement).checked)"
          />
          <span>[S4] Autenticar imediatamente ao abrir (padrão: aguardar <code style="color: #f5a623">need</code>)</span>
        </label>
        <label style="display: inline-flex; align-items: center; gap: 6px; cursor: pointer; color: #d4d4d8">
          <input
            type="checkbox"
            :checked="optAutoReconnect"
            style="accent-color: #f5a623"
            @change="emit('update:optAutoReconnect', ($event.target as HTMLInputElement).checked)"
          />
          <span>Reconexão automática controlada (máx. 3 tentativas)</span>
        </label>
      </div>
      <button
        style="border: none; background: transparent; color: #fca5a5; text-decoration: underline; font-size: 11px"
        @click="emit('clear')"
      >
        Limpar Credenciais da Memória
      </button>
    </div>
  </section>
</template>

<style scoped>
.cred-label {
  display: block;
  font-size: 11px;
  color: #92949b;
  margin-bottom: 4px;
}

.cred-input {
  width: 100%;
  background: #151619;
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 7px;
  padding: 7px 9px;
  font-size: 11px;
  color: #f4f4f5;
  outline: none;
}

.cred-input:focus {
  border-color: rgba(245, 166, 35, 0.65);
}

@media (max-width: 1000px) {
  div[style*="repeat(6"] {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
  }
}
</style>
