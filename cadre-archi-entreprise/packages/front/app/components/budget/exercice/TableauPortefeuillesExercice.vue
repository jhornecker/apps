<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import TableEcartEquipes from '~/components/parametrage/TableEcartEquipes.vue'
import { useEcartEquipes } from '~/composables/useEcartEquipes'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { trimestreDeReference } from '~/utils/equipes'
import { trierLignes, type Sens } from '~/utils/tableau'
import { sensEcartCampagne, type AtterrissageApi, type LecturePortefeuilleApi } from '~/utils/exercice-campagnes'
import type { ChiffresBudgetApi } from '~/api/budget.types'

/**
 * « Par portefeuille » (F16) : campagne en cours, enveloppe, base (figée pour une campagne clôturée), retenu, projeté et atterrissage de chaque portefeuille,
 * puis la réserve non affectée et l'exercice. Toutes les valeurs viennent de `lecturePortefeuilles` et de l'atterrissage du serveur.
 */
const props = defineProps<{
  portefeuilles: readonly LecturePortefeuilleApi[]
  atterrissage: AtterrissageApi
  /** Projeté de l'annuelle (toutes initiatives) ; nul sans annuelle. */
  projete: number | null
  /** Synthèse budgétaire unique du serveur : la colonne « Retenu + projeté » en vient (le même chiffre que l'arbitrage). */
  chiffres?: ChiffresBudgetApi | undefined
  libelle: (code: string) => string
  /** Année de l'exercice : le signal « équipes » compare, pour son trimestre de référence, capacité fixée et coût des équipes (lecture seule). */
  annee?: number | undefined
  /** Le serveur permet de saisir les paramètres de l'exercice : le stylo des portefeuilles est proposé. */
  modifiable?: boolean | undefined
}>()
const emit = defineEmits<{ modifier: [portefeuille: string] }>()
const { t } = useI18n()
const { formaterK, resteOuDepassement } = useFormatBudget()
const { lignes: ecarts, charger: chargerEcart } = useEcartEquipes()
const trimestreEcart = computed(() => (props.annee === undefined ? undefined : trimestreDeReference(props.annee)))
const lireEcart = (): void => {
  if (trimestreEcart.value !== undefined) void chargerEcart(trimestreEcart.value)
}
onMounted(lireEcart)
watch(trimestreEcart, lireEcart)

type LigneP = { cle: string; nom: string; campagne: string; enveloppe: number | null; base: number | null; retenu: number | null; ecart: number | null; projete: number | null; atterrissage: number | null; ecartAtterrissage: number | null; nature: 'ptf' | 'reserve' | 'total' }

const colonnes = computed<Colonne[]>(() => (['portefeuille', 'campagne', 'enveloppe', 'base', 'retenu', 'projete', 'atterrissage', ...(props.modifiable === true ? ['actions' as const] : [])] as const).map((cle) => ({
  cle, libelle: t(`budget.exercice_campagnes.portefeuilles.colonne.${cle}`), tri: cle !== 'actions', filtre: false, entete: cle === 'portefeuille',
  ...(['portefeuille', 'campagne'].includes(cle) ? {} : { aligne: 'droite' as const }),
})))
const trierParTri = (l: LigneP[]): LigneP[] => (tri.value === null ? l : trierLignes(l, CLE_TRI[tri.value.cle] ?? tri.value.cle, tri.value.sens))
const nomCampagne = (p: LecturePortefeuilleApi['periode']): string => (p === null ? t('budget.exercice_campagnes.portefeuilles.aucune') : t(`budget.periode_campagne.${p}`))
// RG-VEX-08 : tri piloté ici (`triExterne`) pour que la réserve et la ligne « Exercice » restent en bas.
const tri = ref<{ cle: string; sens: Sens } | null>(null)
const CLE_TRI: Readonly<Record<string, keyof LigneP>> = { portefeuille: 'nom' }
const lignes = computed<LigneP[]>(() => [
  ...trierParTri(props.portefeuilles.map((p): LigneP => ({
    cle: p.portefeuille, nom: props.libelle(p.portefeuille), campagne: nomCampagne(p.periode), enveloppe: p.enveloppe, base: p.base, retenu: p.retenu, ecart: p.ecart,
    projete: props.chiffres?.portefeuilles.find((c) => c.portefeuille === p.portefeuille)?.arbitre ?? p.projete, atterrissage: p.atterrissage, ecartAtterrissage: p.ecartAtterrissage, nature: 'ptf',
  }))),
  ...(props.atterrissage.reserve === null ? [] : [{
    cle: '_reserve', nom: t('budget.exercice_campagnes.portefeuilles.reserve'), campagne: t('budget.exercice_campagnes.portefeuilles.aucune'), enveloppe: props.atterrissage.reserve,
    base: null, retenu: null, ecart: null, projete: null, atterrissage: props.atterrissage.reserveComptee, ecartAtterrissage: null, nature: 'reserve' as const,
  }]),
  {
    cle: '_exercice', nom: t('budget.exercice_campagnes.portefeuilles.exercice'), campagne: '', enveloppe: props.atterrissage.disponible, base: null, retenu: props.atterrissage.engage,
    ecart: null, projete: props.chiffres?.arbitre ?? props.projete, atterrissage: props.atterrissage.total, ecartAtterrissage: props.atterrissage.ecart, nature: 'total',
  },
])
const parCle = computed(() => new Map(lignes.value.map((l) => [l.cle, l])))
const de = (l: Readonly<Record<string, unknown>>): LigneP | undefined => parCle.value.get(String(l['cle']))
const k = (v: number | null | undefined): string => (v == null ? t('budget.exercice_campagnes.portefeuilles.aucune') : formaterK(v))
const classe = (l: Readonly<Record<string, unknown>>): string | undefined => {
  const n = de(l)?.nature
  return n === 'reserve' ? 'fixe' : n === 'total' ? 'tot' : undefined
}
</script>

<template>
  <Carte
    :titre="t('budget.exercice_campagnes.portefeuilles.titre')"
    data-testid="portefeuilles-exercice"
  >
    <p class="m">
      {{ t('budget.exercice_campagnes.portefeuilles.precision') }}
    </p>
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="cle"
      :classe-ligne="classe"
      :tri-externe="tri"
      lisible
      @trier="(x) => { tri = x }"
    >
      <template #cell-portefeuille="{ ligne }">
        {{ de(ligne)?.nom }}
      </template>
      <template #cell-enveloppe="{ ligne }">
        <span class="n">{{ k(de(ligne)?.enveloppe) }}</span>
      </template>
      <template #cell-base="{ ligne }">
        <span class="n">{{ de(ligne)?.nature === 'total' ? '' : k(de(ligne)?.base) }}</span>
      </template>
      <template #cell-retenu="{ ligne }">
        <span class="n">{{ de(ligne)?.nature === 'reserve' ? formaterK(0) : k(de(ligne)?.retenu) }}</span>
        <span
          v-if="de(ligne)?.ecart != null"
          class="petit"
          :class="sensEcartCampagne(de(ligne)!.ecart)"
        > {{ t('budget.exercice_campagnes.portefeuilles.ecart', { ecart: resteOuDepassement(de(ligne)!.ecart) }) }}</span>
      </template>
      <template #cell-projete="{ ligne }">
        <span class="n">{{ de(ligne)?.nature === 'reserve' ? formaterK(0) : k(de(ligne)?.projete) }}</span>
      </template>
      <template #cell-atterrissage="{ ligne }">
        <span class="n">{{ k(de(ligne)?.atterrissage) }}</span>
        <span
          v-if="de(ligne)?.nature !== 'reserve' && de(ligne)?.ecartAtterrissage != null"
          class="petit"
          :class="sensEcartCampagne(de(ligne)!.ecartAtterrissage)"
        > {{ t('budget.exercice_campagnes.portefeuilles.ecart', { ecart: resteOuDepassement(de(ligne)!.ecartAtterrissage) }) }}</span>
      </template>
      <template #cell-actions="{ ligne }">
        <button
          v-if="de(ligne)?.nature === 'ptf'"
          type="button"
          class="crayon"
          :data-testid="`modifier-${String(ligne['cle'])}`"
          :aria-label="t('budget.exercice_campagnes.portefeuilles.modifier', { portefeuille: de(ligne)?.nom })"
          :title="t('budget.exercice_campagnes.portefeuilles.modifier', { portefeuille: de(ligne)?.nom })"
          @click="emit('modifier', String(ligne['cle']))"
        >
          <span aria-hidden="true">{{ t('budget.exercice_campagnes.portefeuilles.glyphe_modifier') }}</span>
        </button>
      </template>
    </Tableau>
    <TableEcartEquipes
      v-if="trimestreEcart !== undefined"
      :portefeuilles="lignes.filter((l) => l.nature === 'ptf').map((l) => ({ code: l.cle, nom: l.nom }))"
      :ecarts="ecarts"
      :trimestre="trimestreEcart"
    />
  </Carte>
</template>

<style scoped>
.crayon { display: inline-grid; place-items: center; width: 2rem; height: 2rem; padding: 0; font: inherit; color: var(--couleur-accent); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); cursor: pointer; }
.crayon:hover { border-color: var(--couleur-accent); background: var(--surface-douce); }
.crayon:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.m { color: var(--texte-secondaire); font-size: 0.85rem; }
.n { font-variant-numeric: tabular-nums; }
.petit { font-size: 0.78rem; margin-left: 0.25rem; }
.depasse { color: var(--texte-ecart); font-weight: 600; }
.sous { color: var(--statut-conforme); font-weight: 600; }
:deep(tr.fixe) { color: var(--texte-secondaire); }
:deep(tr.tot) { font-weight: 700; border-top: 2px solid var(--bordure); }
</style>
