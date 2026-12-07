<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { construireFiche } from '~/utils/fiches/construire'
import type { FicheApi, FicheVue } from '~/utils/fiches/types'
import EnteteBudgetInitiative from '~/components/budget/EnteteBudgetInitiative.vue'
import OngletBudget from '~/components/budget/OngletBudget.vue'
import OngletLots from '~/components/fiches/OngletLots.vue'
import OngletPlanning from '~/components/fiches/OngletPlanning.vue'
import OngletValidation from '~/components/validation/OngletValidation.vue'
import PanneauScenario from '~/components/scenarios/PanneauScenario.vue'
import GestesCapacite from '~/components/fiches/GestesCapacite.vue'
import { estOrphelineBrute } from '~/utils/capacites'
import { niveauCapacite, niveauEnfant, type ParentCapacite } from '~/utils/capacites-ajout'
import { estId, lienFiche, typeDeId } from '~/utils/ids'
import { rubriqueDeType } from '~/utils/menu'
import OngletNotation from '~/components/notation/OngletNotation.vue'
import OngletValeur from '~/components/valeur/OngletValeur.vue'
import SyntheseFiche from '~/components/fiches/SyntheseFiche.vue'
import { ongletDeUrl, ongletsFiche } from '~/utils/fiches/onglets'
import type { InitiativeValeur } from '~/utils/valeur'

/** Fiche générique : le contenu vient de la configuration d'affichage du type, jamais d'un écran codé à la main. */
const { t } = useI18n()
const route = useRoute()
const api = useApi()
const id = computed(() => String(route.params['id']))
const etat = ref<'chargement' | 'introuvable' | 'refuse' | 'erreur' | 'pret'>('chargement')
const fiche = ref<FicheVue | undefined>(undefined)
const ongletUrl = (): string => ongletDeUrl(route.query['onglet'])
const onglet = ref(ongletUrl())
/** Mode modification : la synthèse passe en saisie, seuls les champs modifiables pour cet utilisateur sont éditables. */
const edition = ref(false)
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
// Lien vers un onglet de la même fiche (« Compléter » de la porte B, « Noter » de la synthèse, UX-E08) : l'URL change, pas l'objet. Un autre onglet choisi
// à la main retire `?onglet=` de l'URL, pour que le même lien rouvre l'onglet.
watch(() => route.query['onglet'], (q) => { if (q !== undefined) onglet.value = ongletUrl() })
watch(onglet, (o) => { if (route.query['onglet'] !== undefined && route.query['onglet'] !== o) void navigateTo({ query: { ...route.query, onglet: undefined } }, { replace: true }) })

/** Capacité de la fiche (niveau lu de la donnée) : sert de parent au « + » de la liste des enfants. */
const parentCapacite = computed<ParentCapacite | undefined>(() => {
  const f = fiche.value
  const niveau = niveauCapacite(f?.brut['niveau'])
  return f?.type !== 'capacite' || niveau === undefined ? undefined : { id: f.id, titre: f.titre, niveau }
})
/** Une capacité métier n'a pas d'enfants possibles : pas de section ; les autres niveaux ont toujours la leur, vide ou non. */
const enfantsVisibles = computed(() => parentCapacite.value !== undefined && niveauEnfant(parentCapacite.value.niveau) !== null)

const onglets = computed(() => ongletsFiche(fiche.value, t, extensionActive('budget')))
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
      <SyntheseFiche
        v-if="onglet === 'synthese'"
        :fiche="fiche"
        :edition="edition"
        :budget="extensionActive('budget')"
        :parent-capacite="parentCapacite"
        :enfants-visibles="enfantsVisibles"
        @change="charger"
        @ouvrir="onglet = $event"
        @annule="edition = false"
        @enregistre="edition = false; charger()"
      />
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
      <OngletValeur
        v-else-if="onglet === 'valeur' && fiche.type === 'initiative'"
        :id="fiche.id"
        :titre="fiche.titre"
        :portefeuille="(fiche.brut['portefeuille'] as string | null | undefined) ?? null"
        :initiative="fiche.brut as InitiativeValeur"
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
</style>
