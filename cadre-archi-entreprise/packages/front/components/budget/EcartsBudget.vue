<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { ecartK, flechePriorite, sensEcart, type ComparaisonBudgetApi, type EcartBudgetApi, type Formateur } from '~/utils/budget'
import type { Ligne } from '~/utils/tableau'

/**
 * Écarts d'une comparaison de la campagne (maquette 32) : enveloppes, initiatives, « créée après la photo » et total du build de
 * l'exercice, en K€ (l'unité est dans l'en-tête, jamais dans la cellule). Partagé par le panneau « Comparer » d'un snapshot et par le
 * différentiel d'une décision d'arbitrage budgétaire. Présentation seule : `avant`, `apres` et la synthèse viennent du serveur.
 */
const props = defineProps<{
  comparaison: ComparaisonBudgetApi
  annee: number
  /** En-têtes des deux valeurs comparées (« Snapshot » / « Courant », « Avant » / « Après »). */
  avant: string
  apres: string
  libelle: (code: string) => string
}>()
const { t, te, n } = useI18n()
const { formaterK } = useFormatBudget()
const f: Formateur = { n: (v, format) => n(v, format), t: (cle, parametres) => t(cle, parametres ?? {}) }

const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'objet', libelle: t('budget.comparaison.colonne.objet'), tri: false, filtre: false },
  { cle: 'champ', libelle: t('budget.comparaison.colonne.champ'), tri: false, filtre: false },
  { cle: 'avant', libelle: props.avant, tri: false, filtre: false, aligne: 'droite' },
  { cle: 'apres', libelle: props.apres, tri: false, filtre: false, aligne: 'droite' },
  { cle: 'ecart', libelle: t('budget.comparaison.colonne.ecart'), tri: false, filtre: false, aligne: 'droite' },
])

const ESPACE_CODE: Readonly<Record<string, string>> = { priorite: 'code.priorite_initiative.', statutBudget: 'budget.statut.' }
/** Valeur d'une cellule : un montant en K€ sans unité, un code neutre traduit, « — » si la valeur manque. */
const valeur = (champ: string, v: number | string | null): string => {
  if (v === null) return t('socle.cellule.vide')
  if (typeof v === 'number') return formaterK(v)
  const cle = `${ESPACE_CODE[champ] ?? ''}${v}`
  return ESPACE_CODE[champ] !== undefined && te(cle) ? t(cle) : v
}
const champ = (e: EcartBudgetApi): string => t(`budget.comparaison.champ.${e.champ}`, { annee: props.annee })

const ligneEcart = (e: EcartBudgetApi, i: number): Ligne => ({
  cle: `ecart-${String(i)}`,
  nature: 'ecart',
  initiative: e.portee === 'initiative' ? e.initiative : '',
  titre: e.portee === 'initiative' ? e.titre : '',
  objet: e.portee === 'portefeuille' ? props.libelle(e.portefeuille) : e.portee === 'exercice' ? t('budget.comparaison.exercice') : '',
  champ: champ(e),
  avant: valeur(e.champ, e.avant),
  apres: valeur(e.champ, e.apres),
  ecart: e.champ === 'priorite' ? flechePriorite(e.avant, e.apres, f) : ecartK(e.avant, e.apres, f),
  sens: sensEcart(e.avant, e.apres) ?? '',
})

const lignes = computed<readonly Ligne[]>(() => {
  const { ecarts, apresLaPhoto, sortiesDeLaCampagne, synthese } = props.comparaison
  const enveloppes = ecarts.map((e, i) => [e, i] as const).filter(([e]) => e.portee !== 'initiative')
  const initiatives = ecarts.map((e, i) => [e, i] as const).filter(([e]) => e.portee === 'initiative')
  return [
    ...(enveloppes.length === 0 ? [] : [{ cle: 'sec-enveloppes', nature: 'section', objet: t('budget.comparaison.section.enveloppes') }, ...enveloppes.map(([e, i]) => ligneEcart(e, i))]),
    ...(initiatives.length + apresLaPhoto.length + sortiesDeLaCampagne.length === 0
      ? []
      : [
          { cle: 'sec-initiatives', nature: 'section', objet: t('budget.comparaison.section.initiatives') },
          ...initiatives.map(([e, i]) => ligneEcart(e, i)),
          ...apresLaPhoto.map((c) => ({ cle: `apres-${c.id}`, nature: 'citee', initiative: c.id, titre: c.titre, pastille: t('budget.comparaison.apres_la_photo'), aide: t('budget.comparaison.apres_la_photo_aide') })),
          ...sortiesDeLaCampagne.map((c) => ({ cle: `sortie-${c.id}`, nature: 'citee', initiative: c.id, titre: c.titre, pastille: t('budget.comparaison.sortie'), aide: t('budget.comparaison.sortie_aide') })),
        ]),
    {
      cle: 'total', nature: 'total', objet: t('budget.comparaison.total', { annee: props.annee }), champ: '',
      avant: formaterK(synthese.buildExerciceAvant), apres: formaterK(synthese.buildExerciceApres),
      ecart: ecartK(synthese.buildExerciceAvant, synthese.buildExerciceApres, f), sens: sensEcart(synthese.buildExerciceAvant, synthese.buildExerciceApres) ?? '',
    },
  ]
})
/** Sections, ligne « créée après la photo » et total : une cellule étendue (maquette 32), pas une cellule vide à droite. */
const etendue = (l: Ligne, cle: string): number => {
  if (cle === 'objet') return l['nature'] === 'section' ? 5 : l['nature'] === 'total' ? 2 : 1
  if (cle === 'champ' && l['nature'] === 'citee') return 4
  return 1
}
const classeLigne = (l: Ligne): string | undefined => (l['nature'] === 'total' ? 'total' : l['nature'] === 'section' ? 'secondaire' : undefined)
const est = (l: Ligne, nature: string): boolean => l['nature'] === nature
</script>

<template>
  <Tableau
    class="ecarts-budget"
    :colonnes="colonnes"
    :lignes="lignes"
    cle-ligne="cle"
    dense
    :classe-ligne="classeLigne"
    :etendue="etendue"
  >
    <template #cell-objet="{ ligne }">
      <strong v-if="est(ligne, 'section')">{{ ligne['objet'] }}</strong>
      <span
        v-else-if="ligne['initiative'] !== undefined && ligne['initiative'] !== ''"
        class="initiative"
      >
        <IdLink
          :id="String(ligne['initiative'])"
          :titre="String(ligne['titre'])"
          en-ligne
        />
      </span>
      <template v-else>
        {{ ligne['objet'] }}
      </template>
    </template>
    <template #cell-champ="{ ligne }">
      <template v-if="est(ligne, 'citee')">
        <Pill
          :libelle="String(ligne['pastille'])"
          couleur="attente"
        />
        <span class="aide">{{ ligne['aide'] }}</span>
      </template>
      <template v-else>
        {{ ligne['champ'] }}
      </template>
    </template>
    <template #cell-avant="{ ligne }">
      <template v-if="est(ligne, 'ecart') || est(ligne, 'total')">
        {{ ligne['avant'] }}
      </template>
    </template>
    <template #cell-apres="{ ligne }">
      <template v-if="est(ligne, 'ecart') || est(ligne, 'total')">
        {{ ligne['apres'] }}
      </template>
    </template>
    <template #cell-ecart="{ ligne }">
      <span
        v-if="est(ligne, 'ecart') || est(ligne, 'total')"
        class="ecart"
        :class="ligne['sens'] ? `ecart--${ligne['sens']}` : undefined"
        data-testid="ecart"
      >{{ ligne['ecart'] }}</span>
    </template>
  </Tableau>
</template>

<style scoped>
.aide { margin-left: 0.5rem; color: var(--texte-secondaire); font-size: 0.84rem; }
.ecart { font-weight: 600; }
.ecart--plus { color: color-mix(in srgb, var(--statut-conforme) 75%, var(--texte)); }
.ecart--moins { color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
</style>
