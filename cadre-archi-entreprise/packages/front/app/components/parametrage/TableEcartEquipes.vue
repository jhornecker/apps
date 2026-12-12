<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import PastilleEcartEquipes from '~/components/parametrage/PastilleEcartEquipes.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { LigneEcartEquipesApi } from '~/utils/equipes'

/**
 * Table « capacité fixée et coût des équipes, par portefeuille » pour un trimestre (Budget, Suivi). Lecture seule : le serveur calcule l'écart et le
 * statut ; la table ne fait que les écrire. Un signal de pilotage, jamais une limite ni une affectation.
 */
const props = defineProps<{ portefeuilles: readonly { code: string; nom: string }[]; ecarts: ReadonlyMap<string, LigneEcartEquipesApi>; trimestre: string }>()
const { t } = useI18n()
const { formaterMontantK } = useFormatBudget()
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'portefeuille', libelle: t('equipes.table_ecart.col.portefeuille'), entete: true, tri: false, filtre: false },
  { cle: 'capacite', libelle: t('equipes.table_ecart.col.capacite'), aligne: 'droite', tri: false, filtre: false },
  { cle: 'cout', libelle: t('equipes.table_ecart.col.cout'), aligne: 'droite', tri: false, filtre: false },
  { cle: 'ecart', libelle: t('equipes.table_ecart.col.ecart'), tri: false, filtre: false },
  { cle: 'lecture', libelle: t('equipes.table_ecart.col.lecture'), tri: false, filtre: false },
])
const lignes = computed(() => props.portefeuilles.map((p) => ({ cle: p.code, nom: p.nom })))
const de = (l: Readonly<Record<string, unknown>>): LigneEcartEquipesApi | undefined => props.ecarts.get(String(l['cle']))
const k = (v: number | null | undefined, vide: string): string => (v == null ? vide : formaterMontantK(v))
const lecture = (l: LigneEcartEquipesApi | undefined): string => {
  const s = l?.statut ?? 'aucune_equipe'
  return s === 'cout_non_renseigne' ? t('equipes.table_ecart.lecture.cout_manquant')
    : s === 'capacite_non_fixee' ? t('equipes.table_ecart.lecture.sans_capacite')
      : s === 'aucune_equipe' ? t('equipes.table_ecart.lecture.aucune') : ''
}
const taux = (l: LigneEcartEquipesApi | undefined): number | null => (l?.capaciteTrimestre != null && l.capaciteTrimestre > 0 && l.coutTrimestre != null && (l.statut === 'disponible' || l.statut === 'depassement' || l.statut === 'equilibre') ? Math.min(100, Math.round((l.coutTrimestre / l.capaciteTrimestre) * 100)) : null)
</script>

<template>
  <section
    class="table-ecart"
    data-testid="table-ecart-equipes"
  >
    <h3>{{ t('equipes.table_ecart.titre') }}</h3>
    <p class="aide">
      {{ t('equipes.table_ecart.aide', { trimestre: trimestre.split('-').toReversed().join(' ') }) }}
    </p>
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="cle"
      lisible
    >
      <template #cell-portefeuille="{ ligne }">
        <strong>{{ ligne['nom'] }}</strong>
      </template>
      <template #cell-capacite="{ ligne }">
        {{ k(de(ligne)?.capaciteTrimestre, t('equipes.table_ecart.pas_fixee')) }}
      </template>
      <template #cell-cout="{ ligne }">
        {{ de(ligne)?.statut === 'aucune_equipe' || de(ligne) === undefined ? t('socle.cellule.vide') : k(de(ligne)?.coutTrimestre, t('equipes.table_ecart.non_renseigne')) }}
      </template>
      <template #cell-ecart="{ ligne }">
        <PastilleEcartEquipes
          :ligne="de(ligne)"
          :trimestre="trimestre"
        />
      </template>
      <template #cell-lecture="{ ligne }">
        <span
          v-if="taux(de(ligne)) !== null"
          class="barre"
          :class="`barre--${de(ligne)?.statut}`"
        ><i :style="{ width: `${String(taux(de(ligne)))}%` }" /></span>
        <span
          v-else
          class="aide"
        >{{ lecture(de(ligne)) }}</span>
      </template>
    </Tableau>
  </section>
</template>

<style scoped>
.table-ecart { margin-top: 1.2rem; }
h3 { margin: 0 0 0.2rem; font-size: 1rem; }
.aide { margin: 0 0 0.6rem; color: var(--texte-secondaire); font-size: 0.8125rem; }
.barre { display: inline-block; width: 8rem; height: 0.5rem; border-radius: 99px; background: var(--surface-douce); overflow: hidden; vertical-align: middle; }
.barre i { display: block; height: 100%; background: var(--statut-conforme); }
.barre--depassement i { background: var(--statut-attente); }
</style>
