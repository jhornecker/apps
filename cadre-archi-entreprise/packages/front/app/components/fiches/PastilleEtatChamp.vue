<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Les trois états d'un champ, mêmes pastilles partout (UX-E26-F03, PNG a-completer) : calculé par Cadre (gris, non modifiable), proposé par
 * l'assistant (violet, à valider), saisi par une personne (vert). Rouge réservé aux alertes. Nom et date : seulement quand on les donne.
 * SIMULÉ MANQUANT : le serveur ne stocke pas l'auteur ni la date d'une réponse de qualification, « Saisi » reste donc seul (à ajouter à la LLD).
 */
export type EtatChamp = 'calcule' | 'propose' | 'saisi'
const props = defineProps<{ etat: EtatChamp; par?: string | null; le?: string | null }>()
const { t } = useI18n()
const libelle = computed(() => [t(`a_completer.etat.${props.etat}`), ...(props.etat === 'saisi' ? [props.par, props.le].filter((x): x is string => typeof x === 'string' && x !== '') : [])].join(' · '))
</script>

<template>
  <span
    class="etat-champ"
    :class="`etat-champ--${etat}`"
    :data-etat="etat"
  >{{ libelle }}</span>
</template>

<style scoped>
.etat-champ { display: inline-block; white-space: nowrap; padding: 0.1rem 0.55rem; border-radius: 999px; font-size: 0.8rem; font-weight: 600; }
.etat-champ--calcule { background: var(--surface-douce, #eceff4); color: var(--texte-secondaire); }
.etat-champ--propose { background: var(--provenance-assistant-fond); color: var(--provenance-assistant-texte); }
.etat-champ--saisi { background: color-mix(in srgb, var(--statut-conforme) 18%, var(--surface)); color: color-mix(in srgb, var(--statut-conforme) 75%, var(--texte)); }
</style>
