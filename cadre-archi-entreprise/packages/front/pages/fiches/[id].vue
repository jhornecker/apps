<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { construireFiche } from '~/utils/fiches/construire'
import type { FicheApi, FicheVue } from '~/utils/fiches/types'
import EnteteBudgetInitiative from '~/components/budget/EnteteBudgetInitiative.vue'
import OngletBudget from '~/components/budget/OngletBudget.vue'
import DifferentielArbitrage from '~/components/fiches/DifferentielArbitrage.vue'
import OngletLots from '~/components/fiches/OngletLots.vue'
import OngletPlanning from '~/components/fiches/OngletPlanning.vue'
import CarteValeur from '~/components/fiches/CarteValeur.vue'
import ArbreLiens from '~/components/fiches/ArbreLiens.vue'
import { SEUIL_ARBRE } from '~/utils/environnement'
import ScoreCardInitiative from '~/components/fiches/ScoreCardInitiative.vue'
import OngletValidation from '~/components/validation/OngletValidation.vue'
import PanneauScenario from '~/components/scenarios/PanneauScenario.vue'
import AlertesRattachement from '~/components/fiches/AlertesRattachement.vue'
import EnfantsCapacite from '~/components/fiches/EnfantsCapacite.vue'
import GestesCapacite from '~/components/fiches/GestesCapacite.vue'
import { estOrphelineBrute } from '~/utils/capacites'
import { niveauCapacite, niveauEnfant, type ParentCapacite } from '~/utils/capacites-ajout'
import { estId, lienFiche, typeDeId } from '~/utils/ids'
import { rubriqueDeType } from '~/utils/menu'
import OngletNotation from '~/components/notation/OngletNotation.vue'
import SyntheseNotation from '~/components/notation/SyntheseNotation.vue'

/** Fiche générique : le contenu vient de la configuration d'affichage du type, jamais d'un écran codé à la main. */
const { t } = useI18n()
const route = useRoute()
const api = useApi()
const id = computed(() => String(route.params['id']))
const etat = ref<'chargement' | 'introuvable' | 'refuse' | 'erreur' | 'pret'>('chargement')
const fiche = ref<FicheVue | undefined>(undefined)
// `?onglet=budget` : lien « chiffrer » de l'étape Arbitrer (UX-E04-F17) et lien de la fiche latérale (F20), ouverts dans un nouvel onglet.
// `?onglet=notation` : liens « Noter » de la carte TIME et du parc (UX-E10-F08, F09).
const ONGLETS_URL = ['budget', 'notation'] as const
const ongletUrl = (): string => {
  const q = route.query['onglet']
  return typeof q === 'string' && (ONGLETS_URL as readonly string[]).includes(q) ? q : 'synthese'
}
const onglet = ref(ongletUrl())
/** Mode modification : la synthèse passe en saisie, seuls les champs modifiables pour cet utilisateur sont éditables. */
const edition = ref(false)
const formater = useFormatChamp()
const { active: extensionActive, charger: chargerExtensions } = useExtensions()
onMounted(chargerExtensions)

const charger = async (): Promise<void> => {
  const demande = id.value
  if (!estId(demande)) {
    etat.value = 'introuvable'
    return
  }
  try {
    const lue = construireFiche(await api.lire<FicheApi>(`objets/${encodeURIComponent(demande)}`))
    // Réponse périmée (navigation vers un autre objet entre-temps) : on l'ignore, la fiche affichée doit être celle de l'URL.
    if (demande !== id.value) return
    fiche.value = lue
    etat.value = 'pret'
    const r = rubriqueDeType(fiche.value.type)
    definirEcran({
      titre: `${fiche.value.id} · ${fiche.value.titre}`,
      fil: [
        ...(r ? [{ libelle: t(`navigation.${r.cle}`), to: r.route }] : []),
        // Capacité : zone > quartier > îlot, chacun menant à sa fiche.
        // Orpheline : pas d'ancêtre, le fil passe par le bloc « Capacités orphelines » de la carte.
        ...(fiche.value.type === 'capacite' && estOrphelineBrute(fiche.value.brut) ? [{ libelle: t('capacites.orphelines.fil'), to: '/capacites#orphelines' }] : []),
        ...(fiche.value.hierarchie?.ancetres ?? []).map((a) => ({ libelle: a.titre, to: lienFiche(a.id) })),
        { libelle: fiche.value.id },
      ],
    })
  } catch (e) {
    if (demande !== id.value) return
    definirEcran({ titre: demande, fil: [{ libelle: demande }] })
    const statut = (e as { statusCode?: number; status?: number }).statusCode ?? (e as { status?: number }).status
    if (statut === 404) etat.value = 'introuvable'
    else if (statut === 403) etat.value = 'refuse'
    else etat.value = 'erreur'
  }
}
onMounted(charger)
watch(id, () => {
  etat.value = 'chargement'
  onglet.value = ongletUrl()
  edition.value = false
  void charger()
})

/** Capacité de la fiche (niveau lu de la donnée) : sert de parent au « + » de la liste des enfants. */
const parentCapacite = computed<ParentCapacite | undefined>(() => {
  const f = fiche.value
  const niveau = niveauCapacite(f?.brut['niveau'])
  return f?.type !== 'capacite' || niveau === undefined ? undefined : { id: f.id, titre: f.titre, niveau }
})
/** Une capacité métier n'a pas d'enfants possibles : pas de section ; les autres niveaux ont toujours la leur, vide ou non. */
const enfantsVisibles = computed(() => parentCapacite.value !== undefined && niveauEnfant(parentCapacite.value.niveau) !== null)

const onglets = computed(() => [
  { cle: 'synthese', libelle: t('fiche.onglet.synthese') },
  ...(fiche.value?.type === 'initiative' ? [{ cle: 'qualification', libelle: t('fiche.onglet.qualification') }, { cle: 'lots', libelle: t('fiche.onglet.lots'), compteur: Array.isArray(fiche.value.brut['lots']) ? fiche.value.brut['lots'].length : 0 }, { cle: 'planning', libelle: t('fiche.onglet.planning') }, ...(extensionActive('budget') ? [{ cle: 'budget', libelle: t('fiche.onglet.budget') }] : []), { cle: 'gouvernance', libelle: t('fiche.onglet.gouvernance') }, { cle: 'schemas', libelle: t('fiche.onglet.schemas') }, { cle: 'decisions', libelle: t('fiche.onglet.decisions') }] : []),
  ...(fiche.value?.type === 'application' ? [{ cle: 'notation', libelle: t('fiche.onglet.notation') }] : []),
  ...(fiche.value?.type === 'scenario' ? [{ cle: 'placements', libelle: t('fiche.onglet.placements'), compteur: Array.isArray(fiche.value.brut['placements']) ? fiche.value.brut['placements'].length : 0 }] : []),
  ...(fiche.value?.type === 'instance' ? [{ cle: 'seance', libelle: t('fiche.onglet.seance') }] : []),
  ...(fiche.value?.type === 'decision' ? [{ cle: 'decisions', libelle: t('fiche.onglet.decisions'), compteur: (Array.isArray(fiche.value.brut['taches']) ? (fiche.value.brut['taches'] as { statut: string }[]).filter((x) => x.statut === 'todo').length : 0) }] : []),
  { cle: 'commentaires', libelle: t('fiche.onglet.commentaires'), compteur: fiche.value?.commentaires.length ?? 0 },
  { cle: 'documents', libelle: t('fiche.onglet.documents'), compteur: fiche.value?.piecesJointes.length ?? 0 },
  { cle: 'historique', libelle: t('fiche.onglet.historique') },
])
const type = computed(() => typeDeId(id.value))
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <EtatVide
    v-else-if="etat === 'introuvable'"
    :titre="t('fiche.introuvable_titre')"
    :texte="t('fiche.introuvable_texte', { id })"
  />
  <EtatVide
    v-else-if="etat === 'refuse'"
    :titre="t('fiche.introuvable_titre')"
    :texte="t('fiche.non_autorise')"
  />
  <Erreur
    v-else-if="etat === 'erreur' || !fiche"
    @reessayer="charger"
  />
  <div
    v-else
    class="fiche"
    :data-type="type"
  >
    <FicheBandeau
      :fiche="fiche"
      :figee="edition"
      @change="charger"
    />
    <ActionsFiche
      :objet="fiche.brut"
      :modifiable="fiche.modifiable"
      :en-edition="edition"
      @change="charger"
      @modifier="edition = true; onglet = 'synthese'"
    />
    <GestesCapacite
      v-if="!edition && parentCapacite"
      :capacite="{ ...parentCapacite, parent: fiche.brut['parent'] }"
      :nb-enfants="fiche.hierarchie?.enfants.length ?? 0"
      @change="charger"
      @supprimee="navigateTo('/capacites')"
    />
    <EnteteBudgetInitiative
      v-if="!edition && fiche.type === 'initiative' && extensionActive('budget')"
      :id="fiche.id"
      :objet="fiche.brut"
      :version="fiche.empreinte"
    />
    <Onglets
      v-model="onglet"
      :onglets="onglets"
      :etiquette="t('fiche.onglets')"
    >
      <div
        v-if="onglet === 'synthese'"
        class="synthese"
      >
        <FormulaireEdition
          v-if="edition"
          :fiche="fiche"
          @annule="edition = false"
          @enregistre="edition = false; charger()"
        />
        <ScoreCardInitiative
          v-if="!edition && fiche.type === 'initiative'"
          :fiche="fiche"
          @ouvrir="onglet = $event"
        />
        <SyntheseNotation
          v-if="!edition && fiche.type === 'application'"
          :id="fiche.id"
          :version="fiche.empreinte"
          @noter="onglet = 'notation'"
        />
        <AlertesRattachement
          v-if="!edition && fiche.type === 'initiative'"
          :id="fiche.id"
          :empreinte="fiche.empreinte ?? undefined"
        />
        <AlertesDecision
          v-if="!edition && fiche.type === 'decision'"
          :id="fiche.id"
          :empreinte="fiche.empreinte ?? undefined"
        />
        <BlocArbitrage
          v-if="!edition && fiche.type === 'decision' && fiche.brut['arbitrage']"
          :arbitrage="fiche.brut['arbitrage'] as never"
        />
        <DifferentielArbitrage
          v-if="!edition && fiche.type === 'decision' && extensionActive('budget') && fiche.brut['arbitrageBudgetaire']"
          :arbitrage="fiche.brut['arbitrageBudgetaire'] as never"
        />
        <Carte
          v-if="!edition && fiche.corps"
          :titre="t('fiche.synthese.corps')"
        >
          <Markdown :source="fiche.corps" />
        </Carte>
        <div
          :class="fiche.type === 'initiative' ? 'deuxcol' : ''"
          class="bloc"
        >
          <Carte
            v-if="!edition && fiche.attributs.length > 0"
            :titre="t('fiche.synthese.attributs')"
          >
            <dl class="attributs">
              <template
                v-for="a in fiche.attributs"
                :key="a.cle"
              >
                <dt>{{ t(`fiche.champ.${a.cle}`) }}</dt>
                <dd>
                  <TexteAvecIds
                    v-if="a.format === 'texte'"
                    :texte="formater(a)"
                  />
                  <template v-else>
                    {{ formater(a) }}
                  </template>
                </dd>
              </template>
            </dl>
          </Carte>
          <CarteValeur
            v-if="!edition && fiche.type === 'initiative'"
            :valeur="fiche.brut['valeur'] as never"
          />
        </div>
        <EnfantsCapacite
          v-if="!edition && enfantsVisibles && parentCapacite"
          :parent="parentCapacite"
          :enfants="fiche.hierarchie?.enfants ?? []"
          @change="charger"
        />
        <ArbreLiens
          v-if="!edition && fiche.sections.length >= SEUIL_ARBRE"
          :fiche="fiche"
          @change="charger"
          @ouvrir="onglet = $event"
        />
        <SectionLiens
          v-for="s in fiche.sections.length >= SEUIL_ARBRE ? [] : fiche.sections"
          :key="s.cle"
          :section="s"
          :id-objet="fiche.id"
          @change="charger"
        />
        <BlocJurisprudence
          v-if="!edition && (fiche.type === 'regle' || fiche.type === 'decision')"
          :id="fiche.id"
        />
        <CitePar
          :groupes="fiche.citePar"
          @change="charger"
        />
      </div>
      <BlocJurisprudence
        v-else-if="onglet === 'decisions' && fiche.type === 'initiative'"
        :id="fiche.id"
      />
      <OngletDecisions
        v-else-if="onglet === 'decisions'"
        :fiche="fiche"
        @change="charger"
      />
      <OngletSeance
        v-else-if="onglet === 'seance'"
        :fiche="fiche"
        @change="charger"
      />
      <OngletNotation
        v-else-if="onglet === 'notation' && fiche.type === 'application'"
        :id="fiche.id"
        @change="charger"
      />
      <OngletLots
        v-else-if="onglet === 'lots'"
        :id="fiche.id"
      />
      <OngletPlanning
        v-else-if="onglet === 'planning' && fiche.type === 'initiative'"
        :id="fiche.id"
        @change="charger"
      />
      <OngletBudget
        v-else-if="onglet === 'budget' && fiche.type === 'initiative' && extensionActive('budget')"
        :id="fiche.id"
        @change="charger"
      />
      <OngletValidation
        v-else-if="onglet === 'gouvernance' && fiche.type === 'initiative'"
        :id="fiche.id"
      />
      <PanneauScenario
        v-else-if="onglet === 'placements'"
        :id="fiche.id"
        @change="charger"
      />
      <OngletSchemas
        v-else-if="onglet === 'schemas'"
        :id="fiche.id"
        @change="charger"
      />
      <OngletQualification
        v-else-if="onglet === 'qualification'"
        :id="fiche.id"
        :qualification="(fiche.brut['qualification'] ?? {}) as never"
        :completude="Number(fiche.brut['completude'] ?? 0)"
        @change="charger"
      />
      <OngletCommentaires
        v-else-if="onglet === 'commentaires'"
        :id="fiche.id"
        :commentaires="fiche.commentaires"
        @change="charger"
      />
      <OngletDocuments
        v-else-if="onglet === 'documents'"
        :id="fiche.id"
        :pieces="fiche.piecesJointes"
        @change="charger"
      />
      <OngletHistorique
        v-else
        :id="fiche.id"
      />
    </Onglets>
  </div>
</template>

<style scoped>
.fiche { display: grid; gap: 1.25rem; }
.synthese { display: grid; gap: 1.25rem; }
.bloc { display: grid; gap: 1.25rem; }
.deuxcol { grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr)); align-items: start; }
.attributs { display: grid; grid-template-columns: minmax(10rem, 14rem) 1fr; gap: 0.5rem 1.5rem; margin: 0; }
dt { color: var(--texte-secondaire); }
dd { margin: 0; overflow-wrap: anywhere; }
</style>
