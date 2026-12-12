<script setup lang="ts">
defineProps<{
  s3Config: {
    nick: string;
    level: number;
    verified: boolean;
    prime: boolean;
    filterVerified: boolean;
    filterPrime: boolean;
    filterNotFull: boolean;
    filterMinLevel: number;
    filterMaxLevel: number;
    filterName: string;
  };
  connected: boolean;
}>();

const emit = defineEmits<{
  (e: "send-configure"): void;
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
    <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 12px">
      <div style="font-weight: 700; font-size: 13px; color: #f4f4f5">
        Socket 3 — Payload <code style="color: #f5a623">configure</code> (Lobby Keepalive)
      </div>
      <button
        style="
          border: none;
          background: #f5a623;
          color: #171717;
          border-radius: 7px;
          padding: 6px 12px;
          font-size: 11px;
          font-weight: 700;
        "
        :disabled="!connected"
        @click="emit('send-configure')"
      >
        Enviar <code>configure</code> Manualmente
      </button>
    </div>

    <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(120px, 1fr)); gap: 10px; font-size: 11px">
      <div>
        <label style="color: #92949b; display: block; margin-bottom: 4px">Nick</label>
        <input v-model="s3Config.nick" type="text" class="s3-input" />
      </div>
      <div>
        <label style="color: #92949b; display: block; margin-bottom: 4px">Level</label>
        <input v-model.number="s3Config.level" type="number" min="0" max="21" class="s3-input mono" />
      </div>
      <label style="display: flex; align-items: center; gap: 6px; padding-top: 18px; cursor: pointer">
        <input v-model="s3Config.verified" type="checkbox" style="accent-color: #f5a623" />
        <span>Verified</span>
      </label>
      <label style="display: flex; align-items: center; gap: 6px; padding-top: 18px; cursor: pointer">
        <input v-model="s3Config.prime" type="checkbox" style="accent-color: #f5a623" />
        <span>Prime</span>
      </label>
      <label style="display: flex; align-items: center; gap: 6px; padding-top: 18px; cursor: pointer">
        <input v-model="s3Config.filterVerified" type="checkbox" style="accent-color: #f5a623" />
        <span>Filtro Verified</span>
      </label>
      <label style="display: flex; align-items: center; gap: 6px; padding-top: 18px; cursor: pointer">
        <input v-model="s3Config.filterPrime" type="checkbox" style="accent-color: #f5a623" />
        <span>Filtro Prime</span>
      </label>
      <label style="display: flex; align-items: center; gap: 6px; padding-top: 18px; cursor: pointer">
        <input v-model="s3Config.filterNotFull" type="checkbox" style="accent-color: #f5a623" />
        <span>Filtro NotFull</span>
      </label>
      <div>
        <label style="color: #92949b; display: block; margin-bottom: 4px">Min Level</label>
        <input v-model.number="s3Config.filterMinLevel" type="number" min="0" max="21" class="s3-input mono" />
      </div>
      <div>
        <label style="color: #92949b; display: block; margin-bottom: 4px">Max Level</label>
        <input v-model.number="s3Config.filterMaxLevel" type="number" min="0" max="21" class="s3-input mono" />
      </div>
      <div style="grid-column: span 2">
        <label style="color: #92949b; display: block; margin-bottom: 4px">Filtro Nome</label>
        <input v-model="s3Config.filterName" type="text" placeholder="(vazio)" class="s3-input" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.s3-input {
  width: 100%;
  background: #151619;
  border: 1px solid rgba(255, 255, 255, 0.09);
  border-radius: 7px;
  padding: 6px 9px;
  font-size: 11px;
  color: #f4f4f5;
  outline: none;
}

.s3-input:focus {
  border-color: rgba(245, 166, 35, 0.65);
}
</style>
