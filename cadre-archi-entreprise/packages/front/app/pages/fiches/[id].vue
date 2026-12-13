<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { construireFiche } from '~/utils/fiches/construire'
import type { FicheVue } from '~/utils/fiches/types'
import BoutonExportSlide from '~/components/socle/BoutonExportSlide.vue'
import EnteteBudgetInitiative from '~/components/budget/EnteteBudgetInitiative.vue'
import IssueDeIdee from '~/components/idees/IssueDeIdee.vue'
import OngletBudget from '~/components/budget/OngletBudget.vue'
import OngletLots from '~/components/fiches/OngletLots.vue'
import OngletPlanning from '~/components/fiches/OngletPlanning.vue'
import OngletMisesEnProduction from '~/components/mep/OngletMisesEnProduction.vue'
import OngletValidation from '~/components/validation/OngletValidation.vue'
import FilCapacite from '~/components/fiches/FilCapacite.vue'
import GestesCapacite from '~/components/fiches/GestesCapacite.vue'
import { niveauCapacite, niveauEnfant, type ParentCapacite } from '~/utils/capacites-ajout'
import { estId, typeDeId } from '~/utils/ids'
import { rubriqueDeType } from '~/utils/menu'
import OngletsApplication from '~/components/fiches/OngletsApplication.vue'
import OngletValeur from '~/components/valeur/OngletValeur.vue'
import SyntheseFiche from '~/components/fiches/SyntheseFiche.vue'
import { ongletsFiche, propsOngletValeur } from '~/utils/fiches/onglets'
import { surSaisieEnregistree, useContextePage } from '~/composables/useContextePage'
import { declarationFiche } from '~/utils/contexte-page'

/** Fiche générique : le contenu vient de la configuration d'affichage du type, jamais d'un écran codé à la main. */
const { t } = useI18n()
const route = useRoute()
const api = useApiObjets()
const id = computed(() => String(route.params['id']))
/** Exercice demandé par le lien (`?exercice=`, depuis l'Arbitrage) ; sans lui, le serveur désigne l'exercice par défaut. */
const exerciceDemande = computed(() => (typeof route.query['exercice'] === 'string' ? route.query['exercice'] : undefined))
const etat = ref<'chargement' | 'introuvable' | 'refuse' | 'erreur' | 'pret'>('chargement')
const fiche = ref<FicheVue | undefined>(undefined)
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
    const lue = construireFiche(await api.lireFiche({ id: demande }))
    // Réponse périmée (navigation vers un autre objet entre-temps) : on l'ignore, la fiche affichée doit être celle de l'URL.
    if (demande !== id.value) return
    fiche.value = lue
    etat.value = 'pret'
    const r = rubriqueDeType(fiche.value.type)
    // Application : le nom en titre (l'identifiant est dans le bandeau), le fil se limite à la rubrique ; le titre ne se coupe plus à « A. ».
    const parNom = fiche.value.type === 'application'
    definirEcran({
      titre: parNom ? fiche.value.titre : `${fiche.value.id} · ${fiche.value.titre}`,
      fil: [
        ...(r ? [{ libelle: t(`navigation.${r.cle}`), to: r.route }] : []),
        ...(parNom ? [] : [{ libelle: fiche.value.id }]),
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
watch(id, () => { etat.value = 'chargement'; edition.value = false; void charger() })

/** Capacité de la fiche (niveau lu de la donnée) : sert de parent au « + » de la liste des enfants. */
const parentCapacite = computed<ParentCapacite | undefined>(() => {
  const f = fiche.value
  const niveau = niveauCapacite(f?.brut['niveau'])
  return f?.type !== 'capacite' || niveau === undefined ? undefined : { id: f.id, titre: f.titre, niveau }
})
/** Capacité hors zone sans parent : statut fourni par le serveur (`hierarchie.orpheline`), le front ne fait que le lire. */
const orpheline = computed(() => fiche.value?.type === 'capacite' && fiche.value.hierarchie?.orpheline === true)
/** Le fil n'a de sens que pour une capacité située dans l'arbre : une zone (ni ancêtre ni orpheline) n'en a pas. */
const filVisible = computed(() => fiche.value?.type === 'capacite' && (orpheline.value || (fiche.value.hierarchie?.ancetres.length ?? 0) > 0))
/** Une capacité métier n'a pas d'enfants possibles : pas de section ; les autres niveaux ont toujours la leur, vide ou non. */
const enfantsVisibles = computed(() => parentCapacite.value !== undefined && niveauEnfant(parentCapacite.value.niveau) !== null)

const onglets = computed(() => ongletsFiche(fiche.value, t, extensionActive('budget')))
const onglet = useOngletUrl(id, computed(() => onglets.value.map((o) => o.cle)))
const type = computed(() => typeDeId(id.value))

// L'assistant connaît la fiche affichée et son onglet (UX-E13-F01) ; quand il enregistre cet objet, la fiche se relit.
useContextePage(() => (etat.value === 'pret' ? declarationFiche(id.value, onglet.value, onglets.value.find((o) => o.cle === onglet.value)?.libelle ?? null) : null))
surSaisieEnregistree(() => id.value, () => { void charger() })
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
    <FilCapacite
      v-if="filVisible"
      :ancetres="fiche.hierarchie?.ancetres ?? []"
      :orpheline="orpheline"
      :titre="fiche.titre"
    />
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
    <BoutonExportSlide
      v-if="!edition && fiche.type === 'instance'"
      commande="exporterSlideInstance"
      :libelle="t('export.slide_instance')"
      :corps="{ revue: fiche.id }"
      testid="exporter-slide-instance"
    />
    <GestesCapacite
      v-if="!edition && parentCapacite"
      :capacite="parentCapacite"
      :orpheline="orpheline"
      :nb-enfants="fiche.hierarchie?.enfants.length ?? 0"
      @change="charger"
      @supprimee="navigateTo('/capacites')"
    />
    <EnteteBudgetInitiative
      v-if="!edition && fiche.type === 'initiative' && extensionActive('budget')"
      :id="fiche.id"
      :objet="fiche.brut"
      :version="fiche.empreinte"
      :exercice-id="exerciceDemande"
    />
    <IssueDeIdee
      v-if="fiche.type === 'initiative' && typeof fiche.brut['ideeOrigine'] === 'string'"
      :idee="fiche.brut['ideeOrigine']"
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
      <OngletsApplication
        v-else-if="['adequation-fonctionnelle', 'adequation-technique'].includes(onglet) && fiche.type === 'application'"
        :id="fiche.id"
        @change="charger"
      />
      <OngletValeur
        v-else-if="onglet === 'valeur' && fiche.type === 'initiative'"
        v-bind="propsOngletValeur(fiche)"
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
        :exercice-id="exerciceDemande"
        @change="charger"
      />
      <OngletValidation
        v-else-if="onglet === 'gouvernance' && fiche.type === 'initiative'"
        :id="fiche.id"
      />
      <OngletMisesEnProduction
        v-else-if="onglet === 'mep' && fiche.type === 'initiative'"
        :id="fiche.id"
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
        :noms="fiche.noms"
        @change="charger"
      />
      <OngletDocuments
        v-else-if="onglet === 'documents'"
        :id="fiche.id"
        :pieces="fiche.piecesJointes"
        :noms="fiche.noms"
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
.fiche { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
</style>
