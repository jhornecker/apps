<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useFormat } from '~/composables/useFormat'
import type { CleNumerique } from '~/utils/seuils'

/** Un seuil numérique (texte : `v-model` d'un champ `number` rendrait un nombre ; le serveur valide) (maquette 08) : libellé, aide, saisie, unité, défaut ; marqué quand il diffère de la valeur enregistrée. */
defineProps<{ cle: CleNumerique; defaut: number; modifie: boolean; lecture: boolean; invalide?: boolean }>()
const valeur = defineModel<string>({ required: true })
const { t } = useI18n()
const { nombre } = useFormat()
</script>

<template>
  <div class="champ">
    <label :for="`seuil-${cle}`">
      <b>{{ t(`parametrage.seuils.champ.${cle}.libelle`) }}</b>
      <small>{{ t(`parametrage.seuils.champ.${cle}.aide`) }}</small>
    </label>
    <span class="saisie">
      <input
        :id="`seuil-${cle}`"
        :value="valeur"
        type="number"
        inputmode="numeric"
        min="0"
        :class="{ modifie }"
        :readonly="lecture"
        :aria-invalid="invalide ? 'true' : undefined"
        :data-cle="cle"
        @input="valeur = ($event.target as HTMLInputElement).value"
      >
      <span class="unite">{{ t(`parametrage.seuils.champ.${cle}.unite`) }}</span>
      <small class="defaut">{{ t('parametrage.seuils.defaut', { valeur: nombre(defaut) }) }}</small>
    </span>
  </div>
</template>

<style scoped>
.champ { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 1rem; align-items: center; padding: 0.7rem 0; border-top: 1px solid var(--bordure); }
.champ:first-of-type { border-top: 0; }
label { display: grid; gap: 0.2rem; font-size: 0.88rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
small { color: var(--texte-secondaire); font-size: 0.8rem; }
.saisie { display: grid; grid-template-columns: 5.5rem auto; gap: 0.15rem 0.4rem; align-items: center; }
.defaut { grid-column: 1 / -1; }
input { font: inherit; width: 100%; box-sizing: border-box; padding: 0.35rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
input.modifie { border-color: var(--couleur-accent); box-shadow: 0 0 0 1px var(--couleur-accent); }
input[aria-invalid='true'] { border-color: var(--statut-ecart); }
.unite { font-size: 0.85rem; color: var(--texte-secondaire); }
@media (max-width: 640px) { .champ { grid-template-columns: minmax(0, 1fr); gap: 0.4rem; } }
</style>
