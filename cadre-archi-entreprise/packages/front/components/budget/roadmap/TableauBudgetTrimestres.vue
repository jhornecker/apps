<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { LigneTableauTrimestresApi, RoadmapBudgetApi } from '~/utils/roadmap-campagne'
import { trierAvecFixes, type Ligne, type Sens } from '~/utils/tableau'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Vue Budget (UX-E04-F18, V18-6) : portefeuille × trimestre de l'exercice, consommation des retenues face à la base du trimestre (en petit), en rouge quand
 * le serveur dit qu'elle dépasse ; enveloppe et total. Triable ; la ligne de total reste en bas. Tout chiffre vient du serveur.
 */
const props = defineProps<{ donnees: RoadmapBudgetApi; nom: (code: string | null) => string }>()
const { t } = useI18n()
const f = useFormatBudget()
const tri = ref<{ cle: string; sens: Sens } | null>(null)
const exercice = computed(() => props.donnees.trimestres.filter((q) => q.dansExercice).map((q) => q.trimestre).slice(0, 4))
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'nom', libelle: t('budget.param.portefeuille'), entete: true, tri: true },
  { cle: 'enveloppe', libelle: t('budget.roadmap.tableau.enveloppe'), aligne: 'droite', tri: true },
  ...exercice.value.map((q, i) => ({ cle: `q${String(i)}`, libelle: t('budget.roadmap.trimestre_court', { n: partiesTrimestre(q).trimestre, an: partiesTrimestre(q).an }), aligne: 'droite' as const, tri: true })),
  { cle: 'total', libelle: exercice.value[0] === undefined ? t('budget.roadmap.total') : t('budget.roadmap.tableau.total', { annee: partiesTrimestre(exercice.value[0]).annee }), aligne: 'droite', tri: true },
])
const ligne = (l: LigneTableauTrimestresApi, cle: string): Ligne => ({
  cle, nom: l.portefeuille === null ? t('budget.roadmap.total') : props.nom(l.portefeuille), enveloppe: l.enveloppe, total: l.total, fixe: l.portefeuille === null,
  ...Object.fromEntries(l.trimestres.map((c, i) => [`q${String(i)}`, c.montant])), cases: l.trimestres,
})
const lignes = computed(() => trierAvecFixes(
  [...props.donnees.tableauTrimestres.portefeuilles.map((l) => ligne(l, l.portefeuille ?? '_')), ligne(props.donnees.tableauTrimestres.total, '__total')],
  tri.value, (l) => l['fixe'] === true,
))
const caseDe = (l: Ligne, i: number) => (l['cases'] as LigneTableauTrimestresApi['trimestres'])[i]
const k = (v: unknown): string => (typeof v === 'number' ? f.formaterK(v) : t('budget.roadmap.indefini'))
</script>

<template>
  <div
    class="tableau-trimestres"
    data-testid="tableau-trimestres"
  >
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="cle"
      :tri-externe="tri"
      :classe-ligne="(l) => (l['fixe'] === true ? 'total' : undefined)"
      dense
      @trier="(x) => { tri = x }"
    >
      <template #cell-enveloppe="{ ligne: l }">
        {{ k(l['enveloppe']) }}
      </template>
      <template #cell-total="{ ligne: l }">
        {{ k(l['total']) }}
      </template>
      <template
        v-for="(_, i) in exercice"
        :key="i"
        #[`cell-q${i}`]="{ ligne: l }"
      >
        <span
          :class="{ depasse: caseDe(l, i)?.depasse }"
          :data-depasse="caseDe(l, i)?.depasse ? '' : undefined"
        >{{ k(caseDe(l, i)?.montant) }}</span>
        <small v-if="caseDe(l, i)?.reference != null"> {{ t('budget.roadmap.tableau.sur_base', { base: k(caseDe(l, i)?.reference) }) }}</small>
      </template>
    </Tableau>
  </div>
</template>

<style scoped>
.tableau-trimestres { min-width: 0; overflow-x: auto; }
.depasse { color: var(--texte-ecart); font-weight: 600; }
small { color: var(--texte-secondaire); }
.tableau-trimestres :deep(tr.total) { font-weight: 600; }
</style>
