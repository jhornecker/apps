<script setup lang="ts">
import ApplicationsDeLEnjeu from '~/components/fiches/ApplicationsDeLEnjeu.vue'
import CeQueToucheApplication from '~/components/fiches/CeQueToucheApplication.vue'
import CeQueToucheInitiative from '~/components/fiches/CeQueToucheInitiative.vue'
import FriseOuOnEnEst from '~/components/fiches/FriseOuOnEnEst.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import PreparationPorte from '~/components/preparation/PreparationPorte.vue'
import { usePreparationPorte } from '~/composables/usePreparationPorte'
import BandeauProchaineEtape from '~/components/preparation/BandeauProchaineEtape.vue'
import CreerOpportunite from '~/components/preparation/CreerOpportunite.vue'
import CarteTags from '~/components/fiches/CarteTags.vue'
import GesteDecision from '~/components/decision/GesteDecision.vue'
import DifferentielArbitrage from '~/components/fiches/DifferentielArbitrage.vue'
import AlertesRattachement from '~/components/fiches/AlertesRattachement.vue'
import EnfantsCapacite from '~/components/fiches/EnfantsCapacite.vue'
import ScoreCardInitiative from '~/components/fiches/ScoreCardInitiative.vue'
import Indicateur from '~/components/socle/Indicateur.vue'
import SyntheseNotation from '~/components/notation/SyntheseNotation.vue'
import type { ParentCapacite } from '~/utils/capacites-ajout'
import { afficheEnArbre } from '~/utils/environnement'
import type { FicheVue } from '~/utils/fiches/types'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { DecisionRevueApi } from '~/api/revues.types'
import { libelleTrimestre } from '~/utils/edition-rubriques'
import { nomAffiche } from '~/utils/personnes'
import PastillePortefeuille from './PastillePortefeuille.vue'

/**
 * Onglet Synthèse de la fiche générique (sorti de `pages/fiches/[id].vue`, audit UX-E10-L4 m7) : formulaire d'édition, cartes propres au
 * type (score, notation, alertes, arbitrage), corps, attributs, enfants d'une capacité, liens et citations. Configuration par type.
 */
const emit = defineEmits<{ change: []; ouvrir: [onglet: string]; annule: []; enregistre: []; optionChoisie: [boolean]; nbOptions: [number] }>()
const { t } = useI18n()
const preparation = usePreparationPorte()
/** « Compléter la demande d'opportunité » : le parcours de création rouvert sur cette initiative. */
const completer = ref(false)
const formater = useFormatChamp()
const props = defineProps<{ fiche: FicheVue; edition: boolean; budget: boolean; parentCapacite: ParentCapacite | undefined; enfantsVisibles: boolean; /** Compteur du bouton « Rendre la décision » (décision de porte). */ rendre?: number; decisionRevue?: DecisionRevueApi | null }>()

/**
 * Initiative (UX-E20) : les « Caractéristiques » ne gardent que ce que l'en-tête et les autres blocs ne disent pas. Le début, la durée et la fin
 * (calculée par le serveur) forment une ligne Calendrier (début → fin, durée) ; le porteur porte le badge « annuaire » quand il y est. Valeur, origine et classement sont ailleurs.
 */
const RETIRES_INITIATIVE = ['origine', 'dateSouhaitee', 'dureeTrimestres', 'echeance', 'classementEcheance'] as const
/** Début → fin et durée, lus dans le `calendrier` que le serveur calcule (rien n'est additionné ici). */
const calendrier = computed(() => {
  const c = props.fiche.calendrier
  if (c === null || c === undefined || (c.debut === null && c.fin === null)) return ''
  const debut = c.debut === null ? '—' : libelleTrimestre(c.debut)
  const fin = c.fin === null ? '—' : libelleTrimestre(c.fin)
  // Un seul trimestre : pas de flèche vers le même trimestre (« T2 2027 · 1 trimestre »).
  if (c.debut !== null && c.debut === c.fin) return t('fiche.calendrier_valeur_unique', { plage: debut, n: c.duree }, c.duree)
  const plage = `${debut} → ${fin}`
  return c.debut === null ? plage : t('fiche.calendrier_valeur', { plage, n: c.duree }, c.duree)
})
/** Décision de porte (UX-E21) : la fiche refondue remplace description, caractéristiques, arbre et jurisprudence. */
/** Une décision de porte sans revue d'engagement (refus `decision_sans_revue`) garde la fiche générique. */
const decisionArbitrage = computed(() => props.fiche.type === 'decision' && props.fiche.brut['typeDecision'] === 'arbitrage')
const decisionPorte = computed(() => props.fiche.type === 'decision' && props.fiche.brut['typeDecision'] === 'porte' && props.decisionRevue != null)
/** Porte ou arbitrage : même fiche refondue (sans attributs, arbre ni jurisprudence génériques). */
const decisionAdr = computed(() => props.fiche.type === 'decision' && props.fiche.brut['typeDecision'] === 'adr')
/** Fiche décision unique (PNG `fiche-adr`, `fiche-arbitrage`) : l'ADR et l'arbitrage partagent le même geste de décision. */
const decisionGeste = computed(() => decisionArbitrage.value || decisionAdr.value)
const decisionRefondue = computed(() => decisionPorte.value || decisionGeste.value)
const attributsInitiative = computed(() => {
  const gardes = props.fiche.attributs.filter((a) => !(RETIRES_INITIATIVE as readonly string[]).includes(a.cle))
  const lignes = gardes.map((a) => ({ cle: a.cle, libelle: t(`fiche.champ.${a.cle}`), texte: formater(a), annuaire: a.cle === 'porteur' && typeof a.valeur === 'string' && props.fiche.noms?.[a.valeur] !== undefined, nom: a.cle === 'porteur' ? nomAffiche(props.fiche.noms, typeof a.valeur === 'string' ? a.valeur : null) : null }))
  const aMettre = { cle: 'calendrier', libelle: t('fiche.champ.calendrier'), texte: calendrier.value, annuaire: false, nom: null }
  const i = lignes.findIndex((l) => l.cle === 'porteur')
  const tous = calendrier.value === '' ? lignes : [...lignes.slice(0, i + 1), aMettre, ...lignes.slice(i + 1)]
  return tous.map((l) => (l.nom !== null && l.annuaire ? { ...l, texte: l.nom } : l))
})
/** Règle et non-conformité : les faits courts passent en tuiles (4 au plus, comme sur les autres fiches) ; la carte garde le reste. */
const TUILES_PAR_TYPE: Readonly<Record<string, readonly string[]>> = { regle: ['verification', 'origine', 'version'], nc: ['responsable', 'echeance'], decision: ['decideur', 'dateDecision', 'validePar'] }
/** Décision : le décideur est déjà dans le cartouche d'en-tête (et dans la validation) ; la tuile du bas ferait doublon (17 déc.). */
const masquees = computed<readonly string[]>(() => (props.fiche.type === 'decision' ? ['decideur'] : []))
const clesTuiles = computed(() => (TUILES_PAR_TYPE[props.fiche.type] ?? []).filter((c) => !masquees.value.includes(c)))
const tuiles = computed(() => props.fiche.attributs.filter((a) => clesTuiles.value.includes(a.cle) && formater(a) !== '').map((a) => ({ cle: a.cle, libelle: t(`fiche.champ.${a.cle}`), valeur: formater(a) })))
const attributsCarte = computed(() => props.fiche.attributs.filter((a) => !tuiles.value.some((x) => x.cle === a.cle) && !masquees.value.includes(a.cle)))
/**
 * C13 (5e passe) : une application avait deux sources pour ses technologies. La carte cite désormais les technologies référencées (lien `utilise`) et la fin de
 * support calculée par le serveur ; le texte libre et l'année saisie ne restent qu'en repli, signalés comme tels.
 */
const { date: formaterDate } = useFormat()
const technologiesReferencees = computed(() => props.fiche.sections.filter((x) => x.sens === 'sortant').flatMap((x) => x.lignes).filter((l) => l.lien.type === 'utilise' && l.titre !== null).map((l) => l.titre as string))
const valeurAttribut = (a: (typeof attributsCarte.value)[number]): string => {
  if (props.fiche.type !== 'application') return formater(a)
  if (a.cle === 'stack') {
    if (technologiesReferencees.value.length > 0) return technologiesReferencees.value.join(', ')
    const libre = formater(a)
    return libre === '' ? '' : t('fiche.app_techno.saisie_libre', { texte: libre })
  }
  if (a.cle === 'finSupport') {
    const f = props.fiche.finDeSupport ?? null
    if (f === null) return formater(a)
    if (f.technologie === null) return formater(a) === '' ? '' : t('fiche.app_techno.annee_saisie', { annee: formater(a) })
    const date = f.le === null ? (f.niveauLibelle ?? '') : formaterDate(f.le)
    return t('fiche.app_techno.fin_calculee', { date, techno: f.technologie.titre, delai: f.delaiLibelle ?? f.niveauLibelle ?? '' })
  }
  return formater(a)
}
/** Le titre de la carte dit déjà « Description » : un titre identique en tête du texte n'est pas répété. */
const sansTitreRedondant = (corps: string): string => corps.replace(/^\s*#{1,6}\s*Description\s*\n+/i, '')
</script>

<template>
  <div class="synthese">
    <FormulaireEdition
      v-if="edition"
      :fiche="fiche"
      @annule="emit('annule')"
      @enregistre="emit('enregistre')"
      @calendrier="emit('annule'); emit('ouvrir', 'planning')"
    />
    <BandeauProchaineEtape
      v-if="!edition && fiche.type === 'initiative'"
      :fiche="fiche"
      :ouvert="preparation.ouverte.value"
      @ouvrir="emit('ouvrir', $event)"
      @completer="completer = true"
    />
    <CreerOpportunite
      v-if="completer && !edition && fiche.type === 'initiative'"
      :fiche="fiche"
      @ferme="completer = false"
      @fait="completer = false; emit('change')"
    />
    <Dialogue
      v-if="!edition && fiche.type === 'initiative' && preparation.ouverte.value"
      :titre="t('preparation.panneau')"
      variante="tiroir"
      largeur="plein"
      voile
      croix
      @ferme="preparation.fermer()"
    >
      <PreparationPorte
        :fiche="fiche"
        :porte="preparation.porte.value"
        :etape="preparation.etape.value"
        :avec-budget="budget"
        @change="emit('change')"
        @ouvrir-fiche="(o) => { preparation.fermer(); emit('ouvrir', o) }"
      />
    </Dialogue>
    <FriseOuOnEnEst
      v-if="!edition && fiche.type === 'initiative'"
      :id="fiche.id"
    />
    <ScoreCardInitiative
      v-if="!edition && fiche.type === 'initiative'"
      :fiche="fiche"
      @ouvrir="emit('ouvrir', $event)"
    />
    <SyntheseNotation
      v-if="!edition && fiche.type === 'application'"
      :id="fiche.id"
      :version="fiche.empreinte"
      :criticite="typeof fiche.brut['criticite'] === 'string' ? fiche.brut['criticite'] : null"
      @noter="emit('ouvrir', `adequation-${$event}`)"
    />
    <AlertesRattachement
      v-if="!edition && fiche.type === 'initiative'"
      :id="fiche.id"
      :empreinte="fiche.empreinte ?? undefined"
    />
    <FicheDecisionPorte
      v-if="!edition && fiche.type === 'decision' && fiche.brut['typeDecision'] === 'porte' && decisionRevue"
      :fiche="fiche"
      :vue="decisionRevue"
      :rendre="rendre"
      @change="emit('change')"
    />
    <AlertesDecision
      v-if="!edition && fiche.type === 'decision'"
      :id="fiche.id"
      :empreinte="fiche.empreinte ?? undefined"
    />
    <GesteDecision
      v-if="!edition && decisionGeste"
      :fiche="fiche"
      @change="emit('change')"
      @choisie="emit('optionChoisie', $event)"
      @nb-options="emit('nbOptions', $event)"
    />
    <BlocArbitrage
      v-else-if="!edition && fiche.type === 'decision' && fiche.brut['arbitrage']"
      :arbitrage="fiche.brut['arbitrage'] as never"
    />
    <CeQueToucheArbitrage
      v-if="!edition && decisionGeste"
      :fiche="fiche"
    />
    <DifferentielArbitrage
      v-if="!edition && fiche.type === 'decision' && budget && fiche.brut['arbitrageBudgetaire']"
      :arbitrage="fiche.brut['arbitrageBudgetaire'] as never"
    />
    <div
      v-if="!edition && fiche.type === 'initiative'"
      class="deuxcol bloc"
    >
      <Carte :titre="t('fiche.synthese.corps')">
        <Markdown
          v-if="fiche.corps"
          :source="sansTitreRedondant(fiche.corps)"
        />
        <CarteTags
          :fiche="fiche"
          integre
          @change="emit('change')"
        />
      </Carte>
      <Carte :titre="t('fiche.synthese.attributs')">
        <dl class="attributs">
          <template
            v-for="a in attributsInitiative"
            :key="a.cle"
          >
            <dt>{{ a.libelle }}</dt>
            <dd>
              <PastillePortefeuille
                v-if="a.cle === 'portefeuille' && !edition"
                :objet="fiche.brut"
                :modifiable="fiche.modifiable"
                :empreinte="fiche.empreinte"
                @change="emit('change')"
              />
              <template v-else>
                {{ a.texte }}
              </template>
              <Pill
                v-if="a.annuaire"
                couleur="conforme"
                :libelle="t('fiche.annuaire')"
              />
            </dd>
          </template>
        </dl>
      </Carte>
    </div>
    <div
      v-if="!edition && tuiles.length > 0"
      class="tuiles"
      data-testid="tuiles-fiche"
    >
      <Indicateur
        v-for="x in tuiles"
        :key="x.cle"
        :libelle="x.libelle"
        :valeur="x.valeur"
      />
    </div>
    <Carte
      v-if="!edition && fiche.type !== 'initiative' && !decisionPorte && !decisionGeste && fiche.corps"
      :titre="t('fiche.synthese.corps')"
    >
      <Markdown :source="sansTitreRedondant(fiche.corps)" />
    </Carte>
    <div
      v-if="fiche.type !== 'initiative' && !decisionRefondue"
      class="bloc"
    >
      <Carte
        v-if="!edition && attributsCarte.length > 0"
        :titre="t('fiche.synthese.attributs')"
      >
        <dl class="attributs">
          <template
            v-for="a in attributsCarte"
            :key="a.cle"
          >
            <dt>{{ t(`fiche.champ.${a.cle}`) }}</dt>
            <dd>
              <TexteAvecIds
                v-if="a.format === 'texte'"
                :texte="valeurAttribut(a)"
              />
              <template v-else>
                {{ valeurAttribut(a) }}
              </template>
            </dd>
          </template>
        </dl>
      </Carte>
    </div>
    <EnfantsCapacite
      v-if="!edition && enfantsVisibles && parentCapacite"
      :parent="parentCapacite"
      :enfants="fiche.hierarchie?.enfants ?? []"
      @change="emit('change')"
    />
    <CeQueToucheInitiative
      v-if="!edition && fiche.type === 'initiative'"
      :fiche="fiche"
      @change="emit('change')"
      @ouvrir="emit('ouvrir', $event)"
    />
    <CeQueToucheApplication
      v-if="!edition && fiche.type === 'application'"
      :fiche="fiche"
      @change="emit('change')"
      @ouvrir="emit('ouvrir', $event)"
    />
    <CeQueToucheLiens
      v-if="!edition && fiche.type !== 'initiative' && fiche.type !== 'application' && fiche.type !== 'instance' && !decisionRefondue && afficheEnArbre(fiche.type, fiche.sections.length)"
      :fiche="fiche"
      @change="emit('change')"
    />
    <SectionLiens
      v-for="s in fiche.type === 'initiative' || fiche.type === 'application' || fiche.type === 'capacite' || fiche.type === 'instance' || decisionRefondue || afficheEnArbre(fiche.type, fiche.sections.length) ? [] : fiche.sections"
      :key="s.cle"
      :section="s"
      :id-objet="fiche.id"
      @change="emit('change')"
    />
    <ApplicationsDeLEnjeu
      v-if="!edition && fiche.type === 'enjeu'"
      :fiche="fiche"
    />
    <BlocJurisprudence
      v-if="!edition && !decisionRefondue && (fiche.type === 'regle' || fiche.type === 'decision')"
      :id="fiche.id"
    />
    <CitePar
      v-if="fiche.type !== 'initiative' && fiche.type !== 'application' && fiche.type !== 'instance' && !decisionRefondue"
      :groupes="fiche.citePar"
      @change="emit('change')"
    />
    <p
      v-if="!edition"
      class="lien-historique"
    >
      <NuxtLink :to="{ query: { onglet: 'historique' } }">
        {{ t('fiche.historique_lien') }}
      </NuxtLink>
    </p>
  </div>
</template>

<style scoped>
.synthese { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
@media (max-width: 56.25rem) { .synthese { grid-template-columns: minmax(0, 1fr); } }
.lien-historique { margin: 0; }
.tuiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(12rem, 100%), 1fr)); gap: 0.75rem; }
/* Sous 56 rem : les tuiles passent à la ligne et chaque rangée est pleine (pas de tuile seule à moitié de largeur). */
@media (max-width: 56.25rem) { .tuiles { display: flex; flex-wrap: wrap; } .tuiles > * { flex: 1 1 11rem; min-width: 0; } }
.bloc { display: grid; gap: 1.25rem; }
@media (max-width: 56.25rem) { .bloc { grid-template-columns: minmax(0, 1fr); } }
.deuxcol { grid-template-columns: repeat(auto-fit, minmax(min(20rem, 100%), 1fr)); align-items: start; }
.attributs { display: grid; grid-template-columns: minmax(10rem, 14rem) 1fr; gap: 0.5rem 1.5rem; margin: 0; }
dt { color: var(--texte-secondaire); }
dd { margin: 0; overflow-wrap: anywhere; }
@media (max-width: 30rem) {
  .attributs { grid-template-columns: minmax(0, 1fr); gap: 0.15rem; }
  dd { margin-bottom: 0.6rem; }
}
</style>
