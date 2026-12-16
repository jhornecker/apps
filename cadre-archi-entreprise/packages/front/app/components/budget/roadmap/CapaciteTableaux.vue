<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import EtpArrondi from '~/components/budget/roadmap/EtpArrondi.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { RoadmapCapacitaireApi } from '~/utils/roadmap-campagne'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Vue Capacitaire (F09, UX-E04-F18) : tableaux du besoin par portefeuille (puis le total) et des pools transverses, en ETP sur huit trimestres ; chaque case
 * donne l'arrondi au demi-ETP en gras (rouge s'il dépasse) et la valeur calculée en petit. Capacité en rouge quand un trimestre dépasse. Tout vient du serveur.
 */
const props = defineProps<{ donnees: RoadmapCapacitaireApi; libelle: (code: string) => string }>()
const { t } = useI18n()
const f = useFormatBudget()
type Case = { arrondi: number; besoin: number; depasse: boolean }
const trimestres = computed(() => props.donnees.total.trimestres.map((q) => q.trimestre))
const colonnes = (premiere: string, capacite: string): readonly Colonne[] => [
  { cle: 'nom', libelle: premiere, entete: true },
  { cle: 'capacite', libelle: capacite, aligne: 'droite' },
  ...trimestres.value.map((q, i) => ({ cle: `q${String(i)}`, libelle: t('budget.roadmap.trimestre_court', { n: partiesTrimestre(q).trimestre, an: partiesTrimestre(q).an }), aligne: 'droite' as const })),
]
const ligne = (cle: string, nom: string, capacite: string, cases: readonly Case[], total = false) => ({
  cle, nom, capacite, total, depasse: cases.some((c) => c.depasse), ...Object.fromEntries(cases.map((c, i) => [`q${String(i)}`, c])),
})
const lignesBesoin = computed(() => [
  ...props.donnees.series.map((s) => ligne(s.portefeuille ?? '_', s.portefeuille === null ? t('budget.roadmap.sans_portefeuille') : props.libelle(s.portefeuille), s.capaciteEtp === null ? t('budget.roadmap.indefini') : f.formaterNombre(s.capaciteEtp, 1), s.trimestres)),
  ligne('__total', t('budget.roadmap.total'), props.donnees.total.capaciteEtp === null ? t('budget.roadmap.indefini') : f.formaterNombre(props.donnees.total.capaciteEtp, 1), props.donnees.total.trimestres.map((q) => ({ ...q, depasse: false })), true),
])
const lignesTransverses = computed(() => props.donnees.transverses.map((p) => ligne(
  p.code, p.code, t('budget.roadmap.part_besoin', { pct: f.formaterNombre(p.pourcentage, 0) }),
  p.charge.map((c, i) => ({ besoin: c, arrondi: p.chargeArrondie[i] ?? c, depasse: p.depasse[i] ?? false })),
)))
const caseDe = (l: Readonly<Record<string, unknown>>, i: number): Case | undefined => l[`q${String(i)}`] as Case | undefined
const classe = (l: Readonly<Record<string, unknown>>): string | undefined => (l['total'] === true ? 'total' : undefined)
</script>

<template>
  <div class="tableaux">
    <Tableau
      :colonnes="colonnes(t('budget.param.portefeuille'), t('budget.roadmap.capacite_etp'))"
      :lignes="lignesBesoin"
      cle-ligne="cle"
      :classe-ligne="classe"
      dense
      data-testid="tableau-besoin"
    >
      <template #cell-capacite="{ ligne: l }">
        <span :class="{ depasse: l['depasse'] }">{{ l['capacite'] }}</span>
      </template>
      <template
        v-for="(_, i) in trimestres"
        :key="i"
        #[`cell-q${i}`]="{ ligne: l }"
      >
        <EtpArrondi
          v-if="caseDe(l, i)"
          :arrondi="caseDe(l, i)?.arrondi ?? 0"
          :besoin="caseDe(l, i)?.besoin ?? 0"
          :depasse="caseDe(l, i)?.depasse ?? false"
        />
      </template>
    </Tableau>
    <template v-if="lignesTransverses.length > 0">
      <h3>{{ t('budget.roadmap.transverses') }}</h3>
      <Tableau
        :colonnes="colonnes(t('budget.roadmap.pool'), t('budget.roadmap.part_du_besoin'))"
        :lignes="lignesTransverses"
        cle-ligne="cle"
        dense
        data-testid="tableau-transverses"
      >
        <template
          v-for="(_, i) in trimestres"
          :key="i"
          #[`cell-q${i}`]="{ ligne: l }"
        >
          <EtpArrondi
            v-if="caseDe(l, i)"
            :arrondi="caseDe(l, i)?.arrondi ?? 0"
            :besoin="caseDe(l, i)?.besoin ?? 0"
            :depasse="caseDe(l, i)?.depasse ?? false"
          />
        </template>
      </Tableau>
    </template>
  </div>
</template>

<style scoped>
.tableaux { display: grid; gap: 0.75rem; min-width: 0; max-width: 100%; overflow-x: auto; }
@media (max-width: 56.25rem) { .tableaux { grid-template-columns: minmax(0, 1fr); } }
.tableaux > :deep(.tableau) { min-width: 0; }
h3 { margin: 0.5rem 0 0; font-size: 1.05rem; }
.depasse { color: var(--texte-ecart); font-weight: 600; }
.tableaux :deep(tr.total) { font-weight: 600; }
</style>
