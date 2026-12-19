<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { LigneSousEnveloppesApi } from '~/utils/budget'

/**
 * Tableau des sous-enveloppes de la fiche initiative (UX-E04-F20, RV6) : lignes capex, opex, interne, externe et accompagnement (15 % de l'externe, Q1) ;
 * colonnes total, années précédentes (seulement si non nulles, Q3), exercice et années suivantes (report). Chaque découpage retombe sur le coût total : les
 * montants arrivent arrondis du serveur, rien n'est additionné ici.
 */
const props = defineProps<{ tableau: readonly LigneSousEnveloppesApi[]; annee: number; accompagnementPct: number }>()
const { t } = useI18n()
const { formaterK } = useFormatBudget()
const avecAnterieur = computed(() => props.tableau.some((l) => l.anterieur !== 0))
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'libelle', libelle: t('budget.initiative.tableau.ligne'), entete: true, tri: false },
  { cle: 'total', libelle: t('budget.initiative.tableau.total'), aligne: 'droite', tri: false },
  ...(avecAnterieur.value ? [{ cle: 'anterieur', libelle: t('budget.initiative.tableau.anterieur'), aligne: 'droite' as const, tri: false }] : []),
  { cle: 'exercice', libelle: t('budget.initiative.tableau.exercice', { annee: props.annee }), aligne: 'droite', tri: false },
  { cle: 'report', libelle: t('budget.initiative.tableau.report'), aligne: 'droite', tri: false },
])
const lignes = computed(() => props.tableau.map((l) => ({
  cle: l.ligne, libelle: t(`budget.initiative.tableau.${l.ligne}`, { pct: props.accompagnementPct }),
  total: formaterK(l.total), anterieur: formaterK(l.anterieur), exercice: formaterK(l.exercice), report: formaterK(l.report),
})))
const classe = (l: Readonly<Record<string, unknown>>): string | undefined => (String(l['cle']).startsWith('total') ? 'total' : l['cle'] === 'accompagnement' || l['cle'] === 'transverses' ? 'accompagnement' : undefined)
</script>

<template>
  <div
    class="tableau-sous-enveloppes"
    data-testid="tableau-sous-enveloppes"
  >
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="cle"
      :classe-ligne="classe"
      dense
      compact
    />
    <p class="aide">
      {{ t('budget.initiative.tableau.note', { pct: accompagnementPct }) }}
    </p>
  </div>
</template>

<style scoped>
.tableau-sous-enveloppes { display: grid; gap: 0.5rem; overflow-x: auto; }
@media (max-width: 56.25rem) { .tableau-sous-enveloppes { grid-template-columns: minmax(0, 1fr); } }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.82rem; }
:deep(.ligne.total > *) { font-weight: 700; border-top: 1px solid var(--bordure); }
:deep(.ligne.accompagnement > *) { font-style: italic; color: var(--texte-secondaire); }
</style>
