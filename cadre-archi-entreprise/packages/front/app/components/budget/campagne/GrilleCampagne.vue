<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import GrilleCampagneCellule from '~/components/budget/campagne/GrilleCampagneCellule.vue'
import GrilleCampagneRepere from '~/components/budget/campagne/GrilleCampagneRepere.vue'
import type { StatutRetention } from '~/components/budget/campagne/MenuStatutRetention.vue'
import LexiqueCampagne from '~/components/budget/campagne/LexiqueCampagne.vue'
import PastilleValeur from '~/components/budget/PastilleValeur.vue'
import Carte from '~/components/socle/Carte.vue'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useChoixCampagne } from '~/composables/useChoixCampagne'
import { COULEURS_PRIORITE, useGrilleGestes, type LigneGeste } from '~/composables/useGrilleGestes'
import { PRIORITES } from '~/utils/priorisation'
import { classeLigneCampagne, COLONNES_CAMPAGNE, GROUPES_CAMPAGNE, lignesCampagne, type ColonneTriCampagne, type CriteresCampagneApi, type GrilleCampagneApi, type LigneGrilleCampagneApi, type LigneTableauCampagne, type RepereCampagne } from '~/utils/grille-campagne'

/**
 * Vue de l'étape « 1 · Arbitrer » (UX-E04-F17) : la carte Initiatives d'une campagne. Un composant à part entière, pour qu'UX-E08 y ajoute l'interrupteur
 * « Grille / Coût × valeur ». Le serveur groupe, trie, cumule, place la ligne de base et dit ce qui est modifiable ; ce composant range (`lignesCampagne`),
 * met en forme et porte les gestes (case Retenue ou Projetée, priorité, démarrage, build), chacun une commande existante suivie d'une relecture (`modifie`).
 */
const props = defineProps<{ grille: GrilleCampagneApi; portee: string; libelle: (code: string) => string; edition: boolean }>()
const emit = defineEmits<{ criteres: [criteres: CriteresCampagneApi]; modifie: []; ouvrir: [id: string] }>()
const { t } = useI18n()
const modifie = (): void => emit('modifie')
const gestes = useGrilleGestes(modifie, computed(() => props.edition), () => props.grille.exercice)
const { refusBuild, libelleTrimestre, videDemarrage, choisirPriorite, choisirDemarrage, choisirBuild } = gestes
const choix = useChoixCampagne(modifie)
const annuelle = computed(() => props.grille.nature === 'annuelle')
const court = computed(() => t(`budget.periode_campagne.${props.grille.periode}`))
const annee = computed(() => props.grille.exercice.slice(-4))
/** Portefeuilles présents, dans un ordre stable d'un affichage à l'autre : chacun garde sa teinte (classique comme par portefeuille). */
const portefeuilles = computed(() => [...new Set(props.grille.blocs.flatMap((b) => b.groupes.flatMap((g) => g.lignes.flatMap((l) => (l.portefeuille === null ? [] : [l.portefeuille])))))].sort())
const lignes = computed(() => lignesCampagne(props.grille))
const colonnes = computed<readonly Colonne[]>(() => COLONNES_CAMPAGNE.map((c) => ({
  cle: c.cle, tri: c.tri, ...(c.cle === 'build' || c.cle === 'cumul' ? { aligne: 'droite' as const } : {}),
  libelle: c.cle === 'choix' ? t(annuelle.value ? 'budget.arbitrer.colonne.projetee' : 'budget.arbitrer.colonne.retenue') : t(`budget.arbitrer.colonne.${c.cle}`, { annee: annee.value }),
})))
const groupes = computed(() => GROUPES_CAMPAGNE.map((g) => ({ libelle: t(`budget.arbitrer.groupe_colonnes.${g.cle}`, { annee: annee.value }), colonnes: g.colonnes })))
const triExterne = computed(() => (props.grille.criteres.tri === null ? null : { cle: props.grille.criteres.tri.colonne, sens: props.grille.criteres.tri.sens }))
const trier = (tri: { cle: string; sens: 'asc' | 'desc' }): void => emit('criteres', { ...props.grille.criteres, tri: { colonne: tri.cle as ColonneTriCampagne, sens: tri.sens } })
const affichage = computed(() => [{ cle: 'classique', libelle: t('budget.arbitrer.affichage.classique') }, { cle: 'portefeuille', libelle: t('budget.arbitrer.affichage.portefeuille') }])
const afficher = (cle: string): void => emit('criteres', { ...props.grille.criteres, affichage: cle === 'portefeuille' ? 'portefeuille' : 'classique' })
const etendue = (l: Readonly<Record<string, unknown>>, cle: string): number => (l['_type'] === 'repere' && cle === 'choix' ? COLONNES_CAMPAGNE.length : 1)
const classe = (l: Readonly<Record<string, unknown>>): string | undefined => classeLigneCampagne(l as LigneTableauCampagne, props.grille.nature)
const ligne = (l: Readonly<Record<string, unknown>>): LigneGrilleCampagneApi => l as LigneGrilleCampagneApi
const repere = (l: Readonly<Record<string, unknown>>): RepereCampagne | null => (l['_type'] === 'repere' ? (l['repere'] as RepereCampagne) : null)
/** La ligne vue par les gestes communs : la priorité se choisit parmi P1 à P3 (retenir passe par la case), le démarrage, le build. */
const geste = (l: LigneGrilleCampagneApi): LigneGeste => ({
  initiative: l.initiative, empreinte: l.empreinte, retenue: true, priorite: l.priorite, demarrage: l.demarrage, souhaite: l.souhaite,
  modifiable: { priorite: l.modifiable.priorite, prioriteSiRetenue: false, planification: l.modifiable.planification, statut: false, etalement: l.modifiable.etalement, ajustement: false },
})
const cocher = (l: LigneGrilleCampagneApi, coche: boolean): Promise<void> =>
  (annuelle.value ? choix.projeter(l, props.grille.exercice, coche) : choix.retenir(l, props.grille.campagne, coche))
// Menu de la pastille de l'annuelle : « non retenue » retire la planification puis le statut (planifiée, reliquat) ou la retenue ; « retenue » retient dans l'annuelle ; « planifiée »
// place l'initiative dans la campagne de période choisie dans le menu (jamais dans l'annuelle).
const changerStatut = (l: LigneGrilleCampagneApi, c: StatutRetention): Promise<void> => {
  if (c.statut === 'non_retenue') return l.choix.nature === 'retenue' ? choix.declasser(l) : choix.projeter(l, props.grille.exercice, false)
  if (c.statut === 'retenue') return choix.projeter(l, props.grille.exercice, true)
  return c.campagne === undefined ? Promise.resolve() : choix.retenir(l, c.campagne, true)
}
const message = computed(() => choix.erreur.value || (refusBuild.value === null ? gestes.erreur.value : ''))
</script>

<template>
  <Carte data-testid="grille-campagne">
    <header class="tete">
      <h2>{{ t('budget.arbitrer.titre_carte') }}</h2>
      <LexiqueCampagne :annuelle="annuelle" />
      <span class="aide">{{ t(annuelle ? 'budget.arbitrer.aide_annuelle' : 'budget.arbitrer.aide_periode', { portee }) }}</span>
      <InterrupteurChoix
        class="affichage"
        :model-value="grille.criteres.affichage"
        :options="affichage"
        :etiquette="t('budget.arbitrer.affichage.etiquette')"
        @update:model-value="afficher"
      />
    </header>
    <MessageErreur :message="message" />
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
        animee
        @trier="trier"
      >
        <template #cell-choix="{ ligne: l }">
          <GrilleCampagneRepere
            v-if="repere(l)"
            :repere="repere(l)!"
            :grille="grille"
            :court="court"
            :portefeuilles="portefeuilles"
            :libelle="libelle"
          />
          <GrilleCampagneCellule
            v-else
            colonne="choix"
            :ligne="ligne(l)"
            :annuelle="annuelle"
            :court="court"
            :portefeuilles="portefeuilles"
            :libelle="libelle"
            :edition="edition"
            @choix="(c) => cocher(ligne(l), c)"
            @statut="(c) => changerStatut(ligne(l), c)"
          />
        </template>
        <template
          v-for="c in (['initiative', 'titre', 'portefeuille', 'build', 'cumul'] as const)"
          #[`cell-${c}`]="{ ligne: l }"
          :key="c"
        >
          <GrilleCampagneCellule
            :colonne="c"
            :ligne="ligne(l)"
            :annuelle="annuelle"
            :court="court"
            :portefeuilles="portefeuilles"
            :libelle="libelle"
            :edition="edition"
            :refus="refusBuild?.initiative === ligne(l).initiative ? refusBuild.message : ''"
            @ouvrir="emit('ouvrir', ligne(l).initiative)"
            @build="(v) => choisirBuild(geste(ligne(l)), v)"
          />
        </template>
        <template #cell-priorite="{ ligne: l }">
          <PastilleValeur
            :valeur="ligne(l).priorite"
            :options="[...PRIORITES]"
            :libelles="(c) => t(`priorisation.court.${c}`)"
            :vide="''"
            :couleurs="edition ? COULEURS_PRIORITE : undefined"
            :etiquette="t('budget.grille.changer_priorite', { id: ligne(l).initiative })"
            :menu="t('budget.grille.menu_priorite')"
            :modifiable="edition && ligne(l).modifiable.priorite"
            @choisi="(v) => choisirPriorite(geste(ligne(l)), v)"
          />
        </template>
        <template #cell-demarrage="{ ligne: l }">
          <PastilleValeur
            :valeur="ligne(l).demarrage"
            :options="grille.options.demarrages"
            :libelles="libelleTrimestre"
            :vide="videDemarrage(geste(ligne(l)))"
            :etiquette="t('budget.grille.changer_demarrage', { id: ligne(l).initiative })"
            :menu="t('budget.grille.menu_demarrage')"
            :modifiable="edition && ligne(l).modifiable.planification"
            :effacable="ligne(l).demarrage !== null"
            @choisi="(v) => choisirDemarrage(geste(ligne(l)), v)"
          />
        </template>
      </Tableau>
    </div>
    <section
      v-if="grille.horsCampagne.length > 0"
      class="hors-campagne"
      data-testid="hors-campagne"
    >
      <h3>{{ t('budget.arbitrer.hors_campagne.titre', { n: grille.horsCampagne.length }) }}</h3>
      <p class="aide-hors">
        {{ t('budget.arbitrer.hors_campagne.explication') }}
      </p>
      <ul>
        <li
          v-for="i in grille.horsCampagne"
          :key="i.id"
        >
          <a
            href="#"
            @click.prevent="emit('ouvrir', i.id)"
          >{{ i.id }} · {{ i.titre }}</a>
          — {{ t(`budget.arbitrer.hors_campagne.raison.${i.raison}`) }}
        </li>
      </ul>
    </section>
  </Carte>
</template>

<style scoped>
.tete { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 1rem; margin-bottom: 0.6rem; }
.tete h2 { margin: 0; font-size: 1.1rem; }
.hors-campagne { margin-top: 0.8rem; font-size: 0.9rem; }
.hors-campagne .aide-hors { margin: 0 0 0.3rem; color: var(--texte-secondaire); }
.hors-campagne h3 { margin: 0 0 0.3rem; font-size: 0.95rem; }
.hors-campagne ul { margin: 0; padding-left: 1.2rem; }
.aide { color: var(--texte-secondaire); font-size: 0.85rem; flex: 1 1 18rem; }
/* Plus large que la carte (téléphone) : la grille défile ici, la page non. */ .defilement { overflow-x: auto; max-width: 100%; }
/* Écran large (la grille tient sans défiler, ≥ 1300 px) : l'en-tête du tableau reste figé en haut, sous la fine ligne de l'écran (`--collant-haut`) ; un conteneur qui défile empêcherait le collage. Plus étroit, la grille défile ici. */
@media (min-width: 1300px) {
  .defilement, .defilement :deep(.tableau) { overflow-x: visible; }
  :deep(thead) { position: sticky; top: var(--collant-haut, 0); z-index: 5; }
}
/* RV4 : une teinte par groupe de colonnes, pleine sur la ligne du groupe, pâle sur ses sous-colonnes ; filets alignés (Identité 5, Planification 1, Budget 2). */
:deep(thead th) { color: var(--grille-groupe-texte); }
:deep(thead tr.groupes th) { text-align: center; background: var(--grille-groupe-id-fort); }
:deep(thead tr.groupes th:nth-child(2)) { background: var(--grille-groupe-plan-fort); border-left: 3px solid var(--surface); }
:deep(thead tr.groupes th:nth-child(3)) { background: var(--grille-groupe-budget-fort); border-left: 3px solid var(--surface); }
:deep(thead tr:not(.groupes) th) { background: var(--grille-groupe-id); border-bottom: 2px solid var(--grille-groupe-filet); }
:deep(thead tr:not(.groupes) th:nth-child(6)) { background: var(--grille-groupe-plan); border-left: 3px solid var(--surface); }
:deep(thead tr:not(.groupes) th:nth-child(n+7)) { background: var(--grille-groupe-budget); }
:deep(thead tr:not(.groupes) th:nth-child(7)) { border-left: 3px solid var(--surface); }
:deep(.ligne.repere.groupe > *) { background: var(--surface-douce); padding-top: 0.35rem; padding-bottom: 0.35rem; }
:deep(.ligne.repere.base > *) { border-top: 2px dashed var(--grille-base); }
:deep(.ligne.repere.atterrissage > *) { border-top: 2px solid var(--grille-atterrissage); }
:deep(.ligne.repere.bloc > *) { background: var(--grille-entete-fond); color: var(--grille-entete-texte); }
:deep(.ligne.au-dela > *) { background: var(--grille-au-dela); }
:deep(.ligne.au-dela > :first-child) { box-shadow: inset 3px 0 0 var(--grille-au-dela-trait); }
:deep(.ligne.ecartee > *) { color: var(--texte-secondaire); }
:deep(.ligne.ecartee .titre) { text-decoration: line-through; }
</style>
