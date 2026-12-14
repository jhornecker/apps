<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormat } from '~/composables/useFormat'
import { nomAffiche, type NomsApi } from '~/utils/personnes'

/**
 * Les trois états d'un champ, mêmes pastilles partout (UX-E26-F03, UX-E32-F01) : calculé par Cadre (gris, non modifiable), proposé par
 * l'assistant (violet, à valider), saisi par une personne (vert). Rouge réservé aux alertes. Elle remplace `PastilleProvenance`.
 * « Saisi » : nom et date en infobulle, avec l'origine (personne, assistant, import, chiffrage) ; `enligne` les écrit aussi dans la pastille.
 * SIMULÉ MANQUANT : le serveur ne stocke pas encore la trace (auteur, date, origine) de tous les champs ni ne rend `etats` ; voir UX-E32-F01.
 */
export type EtatChamp = 'calcule' | 'propose' | 'saisi'
export type OrigineChamp = 'personne' | 'assistant' | 'import' | 'chiffrage'
const props = defineProps<{ etat: EtatChamp; par?: string | null; le?: string | null; origine?: OrigineChamp | null; noms?: NomsApi | undefined; enligne?: boolean }>()
const { t } = useI18n()
const { date } = useFormat()
const nom = computed(() => (props.par ? nomAffiche(props.noms, props.par) : ''))
const jour = computed(() => (props.le ? date(props.le) : ''))
const libelle = computed(() => [t(`a_completer.etat.${props.etat}`), ...(props.etat === 'saisi' && (props.enligne ?? props.origine === undefined) ? [nom.value, jour.value].filter((x) => x !== '') : [])].join(' · '))
const lignes = computed(() => props.etat !== 'saisi' ? [] : [
  ...(nom.value === '' ? [] : [{ libelle: t('notation.provenance_par'), valeur: nom.value }]),
  ...(jour.value === '' ? [] : [{ libelle: t('notation.provenance_le'), valeur: jour.value }]),
  ...(props.origine ? [{ libelle: t('a_completer.etat.origine'), valeur: t(`a_completer.etat.origine_${props.origine}`) }] : []),
])
</script>

<template>
  <Infobulle
    v-if="lignes.length > 0"
    :titre="t('a_completer.etat.saisi')"
    :lignes="lignes"
  >
    <span
      class="etat-champ"
      :class="`etat-champ--${etat}`"
      :data-etat="etat"
    >{{ libelle }}</span>
  </Infobulle>
  <span
    v-else
    class="etat-champ"
    :class="`etat-champ--${etat}`"
    :data-etat="etat"
  >{{ libelle }}</span>
</template>

<style scoped>
.etat-champ { display: inline-block; max-width: 100%; overflow-wrap: anywhere; padding: 0.1rem 0.55rem; border-radius: 999px; font-size: 0.8rem; font-weight: 600; }
.etat-champ--calcule { background: var(--surface-douce, #eceff4); color: var(--texte-secondaire); }
.etat-champ--propose { background: var(--provenance-assistant-fond); color: var(--provenance-assistant-texte); }
.etat-champ--saisi { background: color-mix(in srgb, var(--statut-conforme) 18%, var(--surface)); color: color-mix(in srgb, var(--statut-conforme) 75%, var(--texte)); }
</style>
