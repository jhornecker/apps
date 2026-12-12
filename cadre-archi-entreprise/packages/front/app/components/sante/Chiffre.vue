<script setup lang="ts">
/** Un chiffre clé : libellé, valeur (slot par défaut ou texte) et indice facultatif. */
defineProps<{ libelle: string; valeur?: string | number; indice?: string }>()
</script>

<template>
  <div class="chiffre">
    <dt>{{ libelle }}</dt>
    <dd>
      <slot>{{ valeur }}</slot>
    </dd>
    <p
      v-if="indice"
      class="indice"
    >
      {{ indice }}
    </p>
  </div>
</template>

<style scoped>
.chiffre { min-width: 0; }
dt { font-size: 0.8125rem; color: var(--texte-secondaire); }
dd { margin: 0.15rem 0 0; font-size: 1.5rem; font-weight: 600; overflow-wrap: anywhere; }
.indice { margin: 0.1rem 0 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
</style>
