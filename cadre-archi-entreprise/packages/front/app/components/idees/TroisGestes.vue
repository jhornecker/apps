<script setup lang="ts">
/** Trois gestes ronds à choisir (rapprochement : « pas la même », « lier », « fusionner »). Les libellés et aides viennent de l'appelant. */
export type Geste = { cle: string; symbole: string; libelle: string; aide: string; ton: 'refus' | 'neutre' | 'accord' }
defineProps<{ gestes: readonly Geste[]; occupe?: boolean }>()
const emit = defineEmits<{ choisir: [cle: string] }>()
</script>

<template>
  <div class="gestes">
    <button
      v-for="g in gestes"
      :key="g.cle"
      type="button"
      class="geste"
      :class="`ton-${g.ton}`"
      :disabled="occupe"
      @click="emit('choisir', g.cle)"
    >
      <span
        class="rond"
        aria-hidden="true"
      >{{ g.symbole }}</span>
      <strong>{{ g.libelle }}</strong>
      <span class="aide">{{ g.aide }}</span>
    </button>
  </div>
</template>

<style scoped>
.gestes { display: flex; flex-wrap: wrap; justify-content: center; gap: 1rem; }
.geste { display: grid; justify-items: center; gap: 0.3rem; width: 10rem; padding: 0; border: 0; background: none; font: inherit; color: var(--texte); cursor: pointer; text-align: center; }
.rond { display: grid; place-items: center; width: 4.5rem; height: 4.5rem; border-radius: 50%; border: 3px solid var(--geste); font-size: 1.8rem; color: var(--geste); background: var(--surface); }
.geste:hover .rond, .geste:focus-visible .rond { background: var(--surface-douce); }
.aide { font-size: 0.78rem; color: var(--texte-secondaire); }
.ton-refus { --geste: var(--statut-bloque, #c0392b); }
.ton-neutre { --geste: var(--couleur-accent); }
.ton-accord { --geste: var(--statut-conforme); }
</style>
