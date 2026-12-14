<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { ECHELLE_TAILLE, ECHELLE_VALEUR } from '~/utils/priorisation'
import { AXES_VALEUR, type AxeValeur, type NotesValeurApi } from '~/utils/valeur'

/**
 * Les quatre axes de valeur de l'onglet Valeur (UX-E08-F03, RG-OVA-02, maquette écran 1) : libellé, boutons 1 à 5 (`aria-pressed`, « Urgence 3 sur 5 »),
 * « effacer », aide d'une ligne ; puis la taille WSJF (UX-E12-L4 : boutons 1, 2, 3, 5, 8 et « effacer », même présentation). Hors droit d'écrire : boutons grisés. Le composant ne fait qu'émettre la note choisie.
 */
const props = defineProps<{ notes: NotesValeurApi; taille: number | null; modifiable: boolean; compact?: boolean }>()
const emit = defineEmits<{ noter: [axe: AxeValeur, note: number | null]; taille: [taille: number | null] }>()
const { t } = useI18n()
const choisir = (axe: AxeValeur, note: number | null): void => {
  // Compact : un clic sur la note déjà choisie l'efface (pas de bouton « effacer »).
  if (props.modifiable) emit('noter', axe, props.compact === true && props.notes[axe] === note ? null : note)
}
const choisirTaille = (taille: number | null): void => {
  if (props.modifiable) emit('taille', props.compact === true && props.taille === taille ? null : taille)
}
</script>

<template>
  <div
    class="axes"
    :class="{ compact }"
  >
    <div
      v-for="a in AXES_VALEUR"
      :key="a"
      class="axe"
    >
      <b :id="`axe-${a}`">{{ t(`valeur.axe.${a}.libelle`) }}</b>
      <span
        class="notes"
        role="group"
        :aria-labelledby="`axe-${a}`"
      >
        <button
          v-for="n in ECHELLE_VALEUR"
          :key="n"
          type="button"
          :aria-pressed="notes[a] === n"
          :aria-label="t('valeur.note.choisir', { axe: t(`valeur.axe.${a}.libelle`), note: n })"
          :disabled="!modifiable"
          @click="choisir(a, n)"
        >
          {{ n }}
        </button>
        <button
          v-if="!compact"
          type="button"
          class="effacer"
          :aria-label="t('valeur.note.effacer_axe', { axe: t(`valeur.axe.${a}.libelle`) })"
          :disabled="!modifiable"
          @click="choisir(a, null)"
        >
          {{ t('valeur.note.effacer') }}
        </button>
      </span>
      <small>{{ t(`valeur.axe.${a}.aide`) }}</small>
    </div>
    <div class="axe">
      <b id="axe-taille">{{ t('valeur.taille.libelle') }}</b>
      <span
        class="notes"
        role="group"
        aria-labelledby="axe-taille"
      >
        <button
          v-for="n in ECHELLE_TAILLE"
          :key="n"
          type="button"
          :aria-pressed="taille === n"
          :aria-label="t('valeur.taille.choisir', { note: n })"
          :disabled="!modifiable"
          @click="choisirTaille(n)"
        >
          {{ n }}
        </button>
        <button
          v-if="!compact"
          type="button"
          class="effacer"
          :aria-label="t('valeur.taille.effacer_taille')"
          :disabled="!modifiable"
          @click="choisirTaille(null)"
        >
          {{ t('valeur.note.effacer') }}
        </button>
      </span>
      <small>{{ t('valeur.taille.aide', { wsjf: t('valeur.wsjf.sigle') }) }}</small>
    </div>
  </div>
</template>

<style scoped>
.axe { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.3rem 1rem; align-items: center; padding: 0.65rem 0; border-top: 1px solid var(--bordure); }
.axe:first-child { border-top: 0; }
.axe b { font-size: 0.92rem; }
.axe small { grid-column: 1 / -1; color: var(--texte-secondaire); font-size: 0.8rem; }
.notes { display: inline-flex; flex-wrap: wrap; gap: 0.25rem; }
.notes button { font: inherit; width: 2rem; height: 2rem; border: 1px solid var(--bordure-controle); border-radius: 7px; background: var(--surface); color: var(--texte); cursor: pointer; }
.notes button[aria-pressed='true'] { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); font-weight: 700; }
.notes button.effacer { width: auto; padding: 0 0.5rem; font-size: 0.78rem; color: var(--texte-secondaire); }
.notes button:disabled { cursor: not-allowed; opacity: 0.6; }
.notes button[aria-pressed='true']:disabled { opacity: 0.8; }
.compact .axe { padding: 0.35rem 0; border-top: 0; grid-template-columns: 11rem auto minmax(0, 1fr); }
.compact .axe small { grid-column: auto; }
.compact .axe b { font-weight: 500; color: var(--texte-secondaire); white-space: nowrap; }
@media (max-width: 30rem) { .axe, .compact .axe { grid-template-columns: minmax(0, 1fr); } }
</style>
