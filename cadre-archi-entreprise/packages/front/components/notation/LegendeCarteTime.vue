<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { CRITICITES, type CarteTimeApi } from '~/utils/notation'

/** Légende de la carte TIME (maquette 02) : couleurs du mode choisi, tailles rendues par le serveur, contour, anneau, à revoir, marques. */
/** `echelle` : celle du dessin, pour que les bulles de taille aient la taille de celles de la carte. */
const props = withDefaults(defineProps<{ legende: CarteTimeApi['legende']; mode: 'criticite' | 'fin'; echelle?: number }>(), { echelle: 1 })
const cote = (rayon: number): number => Math.round((rayon * 2 + 2) * props.echelle * 10) / 10
const { t, n } = useI18n()
const couleurs = computed(() => (props.mode === 'criticite'
  ? [...CRITICITES].reverse().map((c) => ({ cle: c, libelle: t(`code.criticite.${c}`) }))
  : props.legende.tranches.map((tr) => ({ cle: tr.code, libelle: t(`notation.carte.legende.tranche.${tr.code}`, { de: tr.de ?? '', a: tr.a ?? '' }) }))))
</script>

<template>
  <div class="legende">
    <span class="couleurs">
      <span
        v-for="c in couleurs"
        :key="c.cle"
      ><svg
        class="pt"
        viewBox="0 0 12 12"
        aria-hidden="true"
      ><circle
        cx="6"
        cy="6"
        r="6"
        :class="`t-${c.cle}`"
      /></svg>{{ c.libelle }}</span>
    </span>
    <span class="tailles">
      <span
        v-for="x in legende.tailles"
        :key="x.utilisateurs"
      ><svg
        :viewBox="`0 0 ${x.rayon * 2 + 2} ${x.rayon * 2 + 2}`"
        :width="cote(x.rayon)"
        :height="cote(x.rayon)"
        aria-hidden="true"
        class="taille"
      ><circle
        :cx="x.rayon + 1"
        :cy="x.rayon + 1"
        :r="x.rayon"
      /></svg>{{ t('notation.carte.legende.taille', { n: n(x.utilisateurs, 'entier') }) }}</span>
    </span>
    <span><svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      aria-hidden="true"
    ><circle
      cx="9"
      cy="9"
      r="7"
      class="inconnu"
    /></svg>{{ t('notation.carte.legende.inconnus') }}</span>
    <span><svg
      width="18"
      height="18"
      viewBox="0 0 18 18"
      aria-hidden="true"
    ><circle
      cx="9"
      cy="9"
      r="7"
      class="anneau"
    /></svg>{{ t('notation.carte.legende.ecart') }}</span>
    <span><svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      aria-hidden="true"
    ><circle
      cx="7"
      cy="7"
      r="5"
      class="revoir"
    /></svg>{{ t('notation.carte.legende.a_revoir') }}</span>
    <span class="discret">{{ t('notation.carte.legende.marques') }}</span>
  </div>
</template>

<style scoped>
.legende { display: flex; flex-wrap: wrap; align-items: center; gap: 0.9rem; margin-top: 0.6rem; font-size: 0.8rem; color: var(--texte-secondaire); }
.legende > span, .couleurs > span, .tailles > span { display: inline-flex; align-items: center; gap: 0.3rem; }
.couleurs, .tailles { display: inline-flex; flex-wrap: wrap; align-items: flex-end; gap: 0.8rem; }
.pt { width: 0.75rem; height: 0.75rem; }
.t-haute, .t-proche { fill: var(--statut-ecart); }
.t-moyenne { fill: var(--statut-attente); }
.t-basse { fill: var(--carte-time-basse); }
.t-lointaine { fill: var(--statut-conforme); }
.t-sans_objet { fill: var(--carte-time-sans-objet); }
.taille circle { fill: var(--bordure-forte); }
.inconnu { fill: var(--surface); stroke: var(--texte-secondaire); stroke-width: 2; stroke-dasharray: 4 3; }
.anneau { fill: none; stroke: var(--statut-ecart); stroke-width: 2; stroke-dasharray: 5 3; }
.revoir { fill: var(--statut-attente); stroke: var(--surface); stroke-width: 2; }
.discret { color: var(--texte-secondaire); }
</style>
