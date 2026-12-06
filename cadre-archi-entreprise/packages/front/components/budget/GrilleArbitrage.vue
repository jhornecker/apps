<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import GrilleActions from '~/components/budget/GrilleActions.vue'
import GrilleCellules from '~/components/budget/GrilleCellules.vue'
import GrilleCellulesIdentite from '~/components/budget/GrilleCellulesIdentite.vue'
import GrilleEntetePortefeuille from '~/components/budget/GrilleEntetePortefeuille.vue'
import GrilleOutils from '~/components/budget/GrilleOutils.vue'
import PastilleValeur from '~/components/budget/PastilleValeur.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useSelectionGrille } from '~/composables/useSelectionGrille'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { COULEURS_PRIORITE, useGrilleGestes } from '~/composables/useGrilleGestes'
import { classesLigne, COLONNES_GRILLE, colonnesDuGroupe, GROUPES_GRILLE, lignesTableau, type BlocGrilleApi, type ColonneTri, type EnteteGrilleApi, type CriteresGrilleApi, type GrilleApi, type LigneGrilleApi, type LigneTableau } from '~/utils/grille'
import type { OngletFiche } from '~/utils/fiche-arbitrage'

/**
 * Grille d'arbitrage (F05) : une ligne par initiative de la campagne ; le cumul et la ligne de flottaison arrivent du serveur. Ce composant
 * range les lignes (`lignesTableau`) et met en forme ; les gestes (`useGrilleGestes`) sont des commandes existantes, la sélection passe
 * par `arbitrerInitiatives` (`GrilleActions`). Lecture / Édition n'est qu'un masque ; `modifiable` est annoncé par le serveur.
 */
const props = defineProps<{ grille: GrilleApi; libelle: (code: string) => string }>()
const emit = defineEmits<{ criteres: [criteres: CriteresGrilleApi]; modifie: []; ouvrir: [id: string, onglet: OngletFiche] }>()
const { t } = useI18n()
const { formaterK } = useFormatBudget()
const { edition, erreur, refusBuild, valeurPriorite, optionsPriorite, libelleOption, editablePriorite, editablePlanification, choisirPriorite, choisirDemarrage, choisirDuree, choisirBuild, libelleTrimestre, videDemarrage } = useGrilleGestes(() => emit('modifie'), undefined, () => props.grille.exercice)

const lignes = computed(() => lignesTableau(props.grille.blocs, props.grille.criteres.affichage))
const { selection, toutesCochees, ordonnables, cocher, cocherTout, vider } = useSelectionGrille(computed(() => props.grille.blocs))
const colonnes = computed<readonly Colonne[]>(() => COLONNES_GRILLE.map((c) => ({
  cle: c.cle, libelle: c.cle === 'selection' || c.cle === 'alertes' ? '' : t(`budget.grille.colonne.${c.cle}`), tri: c.tri, ...(c.numerique ? { aligne: 'droite' as const } : {}),
})))
const groupes = computed(() => GROUPES_GRILLE.map((g) => ({ libelle: g === 'alertes' ? '' : t(`budget.grille.groupe.${g}`), colonnes: colonnesDuGroupe(g) })))
const triExterne = computed(() => { const tri = props.grille.criteres.tri; return tri === null ? null : { cle: tri.colonne, sens: tri.sens } })
const trier = (tri: { cle: string; sens: 'asc' | 'desc' }): void => emit('criteres', { ...props.grille.criteres, tri: { colonne: tri.cle as ColonneTri, sens: tri.sens } })
const etendue = (l: Readonly<Record<string, unknown>>, cle: string): number => (l['_type'] !== 'ligne' && cle === 'selection' ? COLONNES_GRILLE.length : 1)
const classe = (l: Readonly<Record<string, unknown>>): string | undefined => classesLigne(l as LigneTableau, selection.value, props.grille.options.portefeuilles)
const ligne = (l: Readonly<Record<string, unknown>>): LigneGrilleApi => l as LigneGrilleApi
const genre = (l: Readonly<Record<string, unknown>>): string => String(l['_type'])
const bloc = (l: Readonly<Record<string, unknown>>): BlocGrilleApi => l['bloc'] as BlocGrilleApi
const enteteDe = (l: Readonly<Record<string, unknown>>): EnteteGrilleApi => bloc(l).entete as EnteteGrilleApi
const cochable = (l: LigneGrilleApi): boolean => edition.value && !l.reliquat && (l.modifiable.priorite || l.modifiable.planification)
const aller = (ids: readonly string[]): void => { (document.getElementById(`ligne-${ids[0] ?? ''}`) as { scrollIntoView?: () => void } | null)?.scrollIntoView?.() }
const texteFlottaison = (b: BlocGrilleApi): string =>
  t(`budget.grille.flottaison.${b.reference.nature}`, { cumul: formaterK(b.flottaison?.cumul ?? 0), reference: formaterK(b.reference.montant ?? 0) }) + (b.flottaison?.provisoire === true ? ` ${t('budget.grille.flottaison.provisoire')}` : '')
</script>

<template>
  <div
    class="grille"
    data-testid="grille-arbitrage"
  >
    <GrilleOutils
      :criteres="grille.criteres"
      :portefeuilles="grille.options.portefeuilles"
      :compteurs="grille.compteurs"
      :alertes="grille.alertes"
      :libelle="libelle"
      @update:criteres="emit('criteres', $event)"
      @aller="aller"
    />
    <p
      v-if="grille.criteres.tri !== null"
      class="note-tri"
      data-testid="note-tri"
    >
      {{ t('budget.grille.tri_note', { colonne: t(`budget.grille.colonne.${grille.criteres.tri.colonne}`) }) }}
      <button
        type="button"
        class="lien"
        @click="emit('criteres', { ...grille.criteres, tri: null })"
      >
        {{ t('budget.grille.tri_retour') }}
      </button>
    </p>
    <MessageErreur :message="refusBuild === null ? erreur : ''" />
    <div class="defilement">
      <Tableau
        :colonnes="colonnes"
        :lignes="lignes"
        cle-ligne="_cle"
        :groupes="groupes"
        :tri-externe="triExterne"
        :etendue="etendue"
        :classe-ligne="classe"
        dense
        lisible
        deborde
        @trier="trier"
      >
        <template #entete-selection>
          <input
            v-if="edition && ordonnables.length > 0"
            type="checkbox"
            :checked="toutesCochees"
            :aria-label="t('budget.grille.tout_cocher')"
            data-testid="tout-cocher"
            @change="cocherTout(($event.target as HTMLInputElement).checked)"
          >
        </template>
        <template #cell-selection="{ ligne: l }">
          <GrilleEntetePortefeuille
            v-if="genre(l) === 'entete'"
            :entete="enteteDe(l)"
            :libelle="libelle"
          />
          <span
            v-else-if="genre(l) === 'flottaison'"
            class="texte-flottaison"
            data-testid="flottaison"
          >{{ texteFlottaison(bloc(l)) }}</span>
          <input
            v-else-if="cochable(ligne(l))"
            type="checkbox"
            :checked="selection.has(ligne(l).initiative)"
            :aria-label="t('budget.grille.cocher', { id: ligne(l).initiative })"
            :data-testid="`cocher-${ligne(l).initiative}`"
            @change="cocher(ligne(l).initiative, ($event.target as HTMLInputElement).checked)"
          >
        </template>
        <template
          v-for="c in (['initiative', 'titre', 'portefeuille'] as const)"
          #[`cell-${c}`]="{ ligne: l }"
          :key="c"
        >
          <GrilleCellulesIdentite
            :colonne="c"
            :ligne="ligne(l)"
            :portefeuilles="grille.options.portefeuilles"
            :libelle="libelle"
            @ouvrir="(id, onglet) => emit('ouvrir', id, onglet)"
          />
        </template>
        <template #cell-priorite="{ ligne: l }">
          <PastilleValeur
            :valeur="valeurPriorite(ligne(l))"
            :options="optionsPriorite(ligne(l))"
            :libelles="libelleOption"
            :vide="t('budget.grille.non_retenue')"
            :couleurs="COULEURS_PRIORITE"
            :etiquette="t('budget.grille.changer_priorite', { id: ligne(l).initiative })"
            :menu="t('budget.grille.menu_priorite')"
            :modifiable="editablePriorite(ligne(l))"
            @choisi="(v) => choisirPriorite(ligne(l), v)"
          />
        </template>
        <template #cell-demarrage="{ ligne: l }">
          <PastilleValeur
            :valeur="ligne(l).demarrage"
            :options="grille.options.demarrages"
            :libelles="libelleTrimestre"
            :vide="videDemarrage(ligne(l))"
            :etiquette="t('budget.grille.changer_demarrage', { id: ligne(l).initiative })"
            :menu="t('budget.grille.menu_demarrage')"
            :modifiable="editablePlanification(ligne(l))"
            :effacable="ligne(l).demarrage !== null"
            @choisi="(v) => choisirDemarrage(ligne(l), v)"
          />
        </template>
        <template #cell-duree="{ ligne: l }">
          <PastilleValeur
            :valeur="String(ligne(l).dureeReference)"
            :options="grille.options.durees.map(String)"
            :libelles="(c) => t('budget.grille.duree', { n: c })"
            :vide="''"
            :etiquette="t('budget.grille.changer_duree', { id: ligne(l).initiative })"
            :menu="t('budget.grille.menu_duree')"
            :modifiable="editablePlanification(ligne(l))"
            @choisi="(v) => choisirDuree(ligne(l), v)"
          />
          <small
            v-if="ligne(l).etalee && ligne(l).report > 0"
            class="discret"
          >{{ t('budget.grille.etalee', { de: ligne(l).dureeReference, a: ligne(l).dureeEffective }) }}</small>
        </template>
        <template #cell-build="{ ligne: l }">
          <GrilleCellules
            colonne="build"
            :ligne="ligne(l)"
            :modifiable="edition && ligne(l).modifiable.etalement"
            :refus="refusBuild?.initiative === ligne(l).initiative ? refusBuild.message : ''"
            @build="(v) => choisirBuild(ligne(l), v)"
          />
        </template>
        <template #cell-total="{ ligne: l }">
          <GrilleCellules
            colonne="total"
            :ligne="ligne(l)"
          />
        </template>
        <template #cell-cumul="{ ligne: l }">
          <GrilleCellules
            colonne="cumul"
            :ligne="ligne(l)"
          />
        </template>
        <template #cell-coutTotal="{ ligne: l }">
          <GrilleCellules
            colonne="coutTotal"
            :ligne="ligne(l)"
            :modifiable="edition && ligne(l).modifiable.ajustement"
            @ajuster="emit('ouvrir', ligne(l).initiative, 'ajuster')"
          />
        </template>
        <template #cell-report="{ ligne: l }">
          <GrilleCellules
            colonne="report"
            :ligne="ligne(l)"
          />
        </template>
        <template #cell-alertes="{ ligne: l }">
          <GrilleCellules
            colonne="alertes"
            :ligne="ligne(l)"
          />
        </template>
      </Tableau>
    </div>
    <GrilleActions
      v-if="edition && selection.size > 0"
      :exercice="grille.exercice"
      :selection="[...selection]"
      :demarrages="grille.options.demarrages"
      @fait="emit('modifie')"
      @effacer="vider"
    />
  </div>
</template>

<style scoped>
.grille { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.9rem; }
/* Plus large que la page : la grille défile ici, la page non. */ .defilement { overflow-x: auto; max-width: 100%; }
.note-tri { margin: 0; color: var(--texte-secondaire); font-size: 0.9rem; } .discret { color: var(--texte-secondaire); display: block; font-size: 0.78rem; }
.lien { font: inherit; border: 0; background: none; color: var(--couleur-accent); text-decoration: underline; cursor: pointer; padding: 0; }
.texte-flottaison { color: var(--grille-flottaison); font-weight: 700; } :deep(.ligne.flottaison > *) { background: none; border-top: 2px dashed var(--grille-flottaison); }
:deep(.ligne.entete-portefeuille > *) { background: var(--grille-entete-fond); color: var(--grille-entete-texte); border-top: 0.9rem solid var(--fond); border-bottom: 2px solid var(--grille-entete-bordure); }
:deep(tbody > .ligne.entete-portefeuille:first-child > *) { border-top: 0; }
:deep(.ligne.entete-portefeuille > :first-child) { box-shadow: inset 4px 0 0 var(--portefeuille-0); }
:deep(.ligne.entete-portefeuille.teinte-1 > :first-child) { box-shadow: inset 4px 0 0 var(--portefeuille-1); }
:deep(.ligne.entete-portefeuille.teinte-2 > :first-child) { box-shadow: inset 4px 0 0 var(--portefeuille-2); }
:deep(.ligne.entete-portefeuille.teinte-3 > :first-child) { box-shadow: inset 4px 0 0 var(--portefeuille-3); }
:deep(.ligne.entete-portefeuille.teinte-4 > :first-child) { box-shadow: inset 4px 0 0 var(--portefeuille-4); }
:deep(.ligne.entete-portefeuille.teinte-5 > :first-child) { box-shadow: inset 4px 0 0 var(--portefeuille-5); }
:deep(.ligne.entete-portefeuille.teinte-6 > :first-child) { box-shadow: inset 4px 0 0 var(--portefeuille-6); }
:deep(.ligne.reliquat > *) { background: var(--grille-reliquat); }
:deep(.ligne.non-retenue > *) { color: var(--texte-secondaire); text-decoration: line-through; }
:deep(.ligne.modifiee > *) { background: var(--grille-modifiee); }
:deep(.ligne.provisoire > *) { background: var(--grille-provisoire); }
:deep(.ligne.selectionnee > *) { background: var(--grille-selection); }
</style>
