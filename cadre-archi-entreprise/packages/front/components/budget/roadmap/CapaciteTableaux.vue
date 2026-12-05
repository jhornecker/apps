<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { RoadmapCapacitaireApi } from '~/utils/roadmap-campagne'
import { partiesTrimestre } from '~/utils/trimestres'

/** Vue Capacitaire (F09) : tableaux du besoin par portefeuille et des pools transverses, en ETP sur huit trimestres. Tout vient du serveur (base accompagnement comprise, V9-9). */
const props = defineProps<{ donnees: RoadmapCapacitaireApi; libelle: (code: string) => string }>()
const { t } = useI18n()
const f = useFormatBudget()
const etp = (v: number): string => f.formaterNombre(v, 2)
const trimestres = computed(() => props.donnees.total.trimestres.map((q) => q.trimestre))
const colonnes = (premiere: string): readonly Colonne[] => [
  { cle: 'nom', libelle: premiere, entete: true },
  { cle: 'capacite', libelle: t('budget.roadmap.capacite_etp'), aligne: 'droite' },
  ...trimestres.value.map((q, i) => ({ cle: `q${String(i)}`, libelle: t('budget.roadmap.trimestre_court', { n: partiesTrimestre(q).trimestre, an: partiesTrimestre(q).an }), aligne: 'droite' as const })),
]
const lignesBesoin = computed(() => props.donnees.series.map((s) => ({
  cle: s.portefeuille ?? '_', nom: s.portefeuille === null ? t('budget.roadmap.sans_portefeuille') : props.libelle(s.portefeuille), capacite: s.capaciteEtp === null ? '—' : etp(s.capaciteEtp),
  ...Object.fromEntries(s.trimestres.map((q, i) => [`q${String(i)}`, etp(q.besoin)])), depasses: s.trimestres.map((q) => q.depasse),
})))
const lignesTransverses = computed(() => props.donnees.transverses.map((p) => ({
  cle: p.code, nom: `${p.code} (${f.formaterNombre(p.pourcentage, 0)} %)`, capacite: p.capaciteEtp === null ? '—' : etp(p.capaciteEtp),
  ...Object.fromEntries(p.charge.map((c, i) => [`q${String(i)}`, etp(c)])), depasses: p.depasse,
})))
const classe = (l: Readonly<Record<string, unknown>>): string | undefined => ((l['depasses'] as boolean[]).some(Boolean) ? 'depasse' : undefined)
</script>

<template>
  <div class="tableaux">
    <Tableau
      :colonnes="colonnes(t('budget.param.portefeuille'))"
      :lignes="lignesBesoin"
      cle-ligne="cle"
      :classe-ligne="classe"
      dense
      data-testid="tableau-besoin"
    />
    <template v-if="lignesTransverses.length > 0">
      <h3>{{ t('budget.roadmap.transverses') }}</h3>
      <Tableau
        :colonnes="colonnes(t('budget.roadmap.pool'))"
        :lignes="lignesTransverses"
        cle-ligne="cle"
        :classe-ligne="classe"
        dense
        data-testid="tableau-transverses"
      />
    </template>
  </div>
</template>

<style scoped>
.tableaux { display: grid; gap: 0.75rem; min-width: 0; max-width: 100%; overflow-x: auto; }
.tableaux > :deep(.tableau) { min-width: 0; }
h3 { margin: 0.5rem 0 0; font-size: 1.05rem; }
.tableaux :deep(tr.depasse td) { color: var(--statut-ecart); }
</style>
