<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { lirePlanning } from '~/composables/planning/contexte'

/** Colonne d'étiquettes du graphique : l'initiative, ses lots, « nouveau lot », puis les autres projets liés (cibles du mode « lier »). */
const { t } = useI18n()
const { compact, identifiant, englobe, placement, lignes, modifiable, modeLien, rangeeLot, rangeeNouveau, rangeeExterne, libelleDuree, ouvrirNouveau, choisirCible } = lirePlanning()
</script>

<template>
  <div
    class="etiquette-ligne"
    :style="{ gridRow: '1' }"
  >
    <strong><IdLink :id="identifiant" /><template v-if="compact !== undefined"> {{ compact.titre }}</template></strong>
    <span v-if="compact === undefined">{{ englobe ? t('planning.initiative', { debut: englobe.debut, fin: englobe.fin }) : t('planning.sans_lot') }}</span>
  </div>
  <div
    v-for="(l, i) in placement"
    :key="l.id"
    class="etiquette-ligne"
    :style="{ gridRow: String(rangeeLot(i) + 1) }"
    :title="`${l.id} · ${l.titre}`"
  >
    <strong v-if="compact !== undefined">{{ l.id.slice(l.id.lastIndexOf('-') + 1) }} · {{ l.titre }}</strong>
    <strong v-else><IdLink :id="l.id" /> {{ l.titre }}</strong>
    <span v-if="compact === undefined">{{ libelleDuree(l.duree) }}{{ l.debut === null ? ' · ' + t('planning.a_dater') : i > 0 ? ' · ' + t('planning.apres', { lot: placement[i - 1]?.id.split('-').pop() ?? '' }) : '' }}</span>
  </div>
  <div
    v-if="modifiable"
    class="etiquette-ligne"
    :style="{ gridRow: String(rangeeNouveau + 1) }"
  >
    <button
      type="button"
      class="lien-lot"
      @click="ouvrirNouveau()"
    >
      {{ t('planning.lot_plus') }}
    </button>
    <span>{{ t('planning.nouveau.aide') }}</span>
  </div>
  <div
    v-for="(x, i) in lignes"
    :key="x.cle"
    class="etiquette-ligne externe-ligne"
    :class="{ premiere: i === 0, cible: modeLien }"
    :style="{ gridRow: String(rangeeExterne(x.cle) + 1) }"
    :title="`${x.cle} · ${x.titre}`"
    @click="modeLien && choisirCible(x.cle)"
  >
    <span
      v-if="i === 0"
      class="section"
    >{{ t('planning.autres_projets') }}</span>
    <strong><IdLink :id="x.cle" /> {{ x.titre }}</strong>
    <span v-if="x.periodeAffichee === null">{{ t('planning.non_place') }}</span>
    <span v-else-if="x.periodeAffichee.estimee">{{ t('planning.estimee') }}</span>
  </div>
</template>

<style scoped>
.etiquette-ligne { display: grid; align-content: center; gap: 0.1rem; min-width: 0; padding-right: 0.75rem; font-size: 0.875rem; line-height: 1.25; border-bottom: 1px solid var(--bordure); }
@media (max-width: 56.25rem) { .etiquette-ligne { grid-template-columns: minmax(0, 1fr); } }
.etiquette-ligne strong, .etiquette-ligne > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.etiquette-ligne > span:not(.section) { color: var(--texte-secondaire); font-size: 0.8125rem; }
.externe-ligne.premiere { border-top: 2px solid var(--bordure-forte); }
.externe-ligne.cible { cursor: pointer; }
.externe-ligne.cible:hover { background: color-mix(in srgb, var(--statut-nuance) 10%, transparent); }
.section { font-size: 0.68rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.lien-lot { justify-self: start; padding: 0; font: inherit; font-weight: 600; color: var(--couleur-accent); background: none; border: 0; cursor: pointer; }
</style>
