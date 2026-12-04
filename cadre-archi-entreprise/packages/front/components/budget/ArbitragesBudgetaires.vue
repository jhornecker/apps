<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { LigneArbitrageApi } from '~/utils/budget'

/**
 * « Décisions d'arbitrage budgétaire — au registre des décisions » (maquette 33) : une ligne par décision qui acte un snapshot, avec le
 * différentiel qu'elle a produit. Les synthèses viennent du serveur ; les zéros sont montrés « — », le build en K€ avec son unité.
 */
const props = defineProps<{ exercice: string; actualisation: number }>()
const { t, d } = useI18n()
const api = useApi()
const { formaterMontantK } = useFormatBudget()
const lignes = ref<readonly LigneArbitrageApi[]>([])
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')

const charger = async (): Promise<void> => {
  try {
    lignes.value = await api.lire<LigneArbitrageApi[]>(`budget/exercices/${encodeURIComponent(props.exercice)}/arbitrages`)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch([() => props.exercice, () => props.actualisation], charger)

const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'decision', libelle: t('budget.arbitrages.colonne.decision'), tri: false, filtre: false },
  { cle: 'instance', libelle: t('budget.arbitrages.colonne.instance'), tri: false, filtre: false },
  { cle: 'snapshot', libelle: t('budget.arbitrages.colonne.snapshot'), tri: false, filtre: false },
  { cle: 'enveloppes', libelle: t('budget.arbitrages.colonne.enveloppes'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'initiatives', libelle: t('budget.arbitrages.colonne.initiatives'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'build', libelle: t('budget.arbitrages.colonne.build'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'statut', libelle: t('budget.arbitrages.colonne.statut'), tri: false, filtre: false },
])
const nombre = (n: number): string => (n === 0 ? t('socle.cellule.vide') : String(n))
const build = (l: LigneArbitrageApi): string => {
  const { buildExerciceAvant: av, buildExerciceApres: ap } = l.synthese
  if (av === ap) return t('socle.cellule.vide')
  const ecart = ap - av
  return t(ecart > 0 ? 'budget.arbitrages.build_plus' : 'budget.arbitrages.build_moins', { valeur: formaterMontantK(Math.abs(ecart)) })
}
const lignesTableau = computed(() =>
  lignes.value.map((l) => ({
    id: l.decision,
    decision: l.decision,
    titre: l.titre,
    instance: l.seance === null ? t('socle.cellule.vide') : t('budget.arbitrages.instance', { titre: l.seance.titre, date: d(new Date(l.seance.date), 'court') }),
    snapshot: l.snapshot.nom,
    officiel: l.snapshot.officiel,
    enveloppes: nombre(l.synthese.enveloppesModifiees),
    initiatives: nombre(l.synthese.initiativesModifiees),
    build: build(l),
    statut: l.statut,
  })),
)
</script>

<template>
  <Carte :titre="t('budget.arbitrages.titre')">
    <template #action>
      <small class="aide">{{ t('budget.arbitrages.registre') }}</small>
    </template>
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      :texte="t('budget.arbitrages.erreur')"
      @reessayer="charger"
    />
    <EtatVide
      v-else-if="lignes.length === 0"
      :titre="t('budget.arbitrages.vide_titre')"
      :texte="t('budget.arbitrages.vide_texte')"
    />
    <Tableau
      v-else
      :colonnes="colonnes"
      :lignes="lignesTableau"
      cle-ligne="id"
      data-testid="arbitrages"
    >
      <template #cell-decision="{ ligne }">
        <IdLink
          :id="String(ligne['decision'])"
          :titre="String(ligne['titre'])"
        />
      </template>
      <template #cell-snapshot="{ ligne }">
        {{ ligne['snapshot'] }}
        <Pill
          v-if="ligne['officiel'] === true"
          :libelle="t('budget.snapshot.pastille.officiel')"
          couleur="accent"
        />
      </template>
      <template #cell-statut="{ ligne }">
        <Pill
          type="decision"
          :code="String(ligne['statut'])"
        />
      </template>
    </Tableau>
  </Carte>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); }
</style>
