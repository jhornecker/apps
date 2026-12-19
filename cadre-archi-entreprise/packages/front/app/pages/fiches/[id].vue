<script setup lang="ts">
import { usePreparationPorte } from '~/composables/usePreparationPorte'
import { useI18n } from 'vue-i18n'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import { useApiObjets } from '~/api/objets'
import { construireFiche } from '~/utils/fiches/construire'
import type { FicheVue } from '~/utils/fiches/types'
import BoutonExportSlide from '~/components/socle/BoutonExportSlide.vue'
import EnteteInitiative from '~/components/fiches/EnteteInitiative.vue'
import IssueDeIdee from '~/components/idees/IssueDeIdee.vue'
import FilCapacite from '~/components/fiches/FilCapacite.vue'
import GestesCapacite from '~/components/fiches/GestesCapacite.vue'
import AlertesLiensDeprecies from '~/components/fiches/AlertesLiensDeprecies.vue'
import NotationsRegle from '~/components/fiches/NotationsRegle.vue'
import BandeauEnjeuDeprecie from '~/components/fiches/BandeauEnjeuDeprecie.vue'
import GestesEnjeu from '~/components/enjeux/GestesEnjeu.vue'
import { useApiEnjeux } from '~/api/enjeux'
import { chargerCodesEnjeux, codeEnjeuAffiche, oublierCodesEnjeux } from '~/composables/useCodesEnjeux'
import { niveauCapacite, niveauEnfant, type ParentCapacite } from '~/utils/capacites-ajout'
import { estId, lienFiche, typeDeId } from '~/utils/ids'
import { rubriqueDeType } from '~/utils/menu'
import { datesIsoEnTexte } from '~/utils/dates'
import OngletsInitiative from '~/components/fiches/OngletsInitiative.vue'
import OngletsApplication from '~/components/fiches/OngletsApplication.vue'
import SyntheseFiche from '~/components/fiches/SyntheseFiche.vue'
import { ongletsFiche } from '~/utils/fiches/onglets'
import { surSaisieEnregistree, useContextePage } from '~/composables/useContextePage'
import { declarationFiche } from '~/utils/contexte-page'
import { useDecisionRevue } from '~/composables/useDecisionRevue'

/** Fiche générique : le contenu vient de la configuration d'affichage du type, jamais d'un écran codé à la main. */
const { t } = useI18n()
const route = useRoute()
const api = useApiObjets()
const apiEnjeux = useApiEnjeux()
const id = computed(() => String(route.params['id']))
/** Exercice demandé par le lien (`?exercice=`, depuis l'Arbitrage) ; sans lui, le serveur désigne l'exercice par défaut. */
const exerciceDemande = computed(() => (typeof route.query['exercice'] === 'string' ? route.query['exercice'] : undefined))
const etat = ref<'chargement' | 'introuvable' | 'refuse' | 'erreur' | 'pret'>('chargement')
const fiche = ref<FicheVue | undefined>(undefined)
/** Mode modification : la synthèse passe en saisie, seuls les champs modifiables pour cet utilisateur sont éditables. */
const edition = ref(false)
/** Décision de porte (UX-E21) : le bouton « Rendre la décision » de l'en-tête incrémente ce compteur, la synthèse ouvre son panneau. */
const rendre = ref(0)
/** Arbitrage : une option est choisie dans le tableau (le bouton « Rendre la décision » de l'en-tête reste grisé sinon). */
const optionChoisie = ref(true)
const nbOptions = ref<number | undefined>(undefined)
/** Attendus de la prochaine porte, annoncés par l'en-tête de l'initiative et rangés à droite des onglets. */
const prochainePorte = ref<{ libelle: string; fournis: number; total: number } | null>(null)
const decisionPorte = computed(() => fiche.value?.type === 'decision' && fiche.value.brut['typeDecision'] === 'porte')
/** Lecture de la décision de revue (serveur) : tuiles, synthèse et bouton « Rendre la décision » la partagent. */
const decisionRevue = useDecisionRevue(() => (decisionPorte.value && fiche.value ? fiche.value.id : null), () => fiche.value?.empreinte)
/** Décision de porte portée par une revue d'engagement : seule celle-ci prend la fiche refondue (sinon fiche générique). */
const fichePorte = computed(() => decisionPorte.value && decisionRevue.vue.value !== null)
const { active: extensionActive, charger: chargerExtensions } = useExtensions()
onMounted(chargerExtensions)

const charger = async (): Promise<void> => {
  const demande = id.value
  // Une idée n'a pas de fiche générique : son écran est /idees/<ID> (lien ancien, saisie à la main).
  // Une technologie n'a pas de fiche : son panneau latéral est ouvert dans /technologies?tec=<ID> (UX technologies, 18 déc.).
  if (demande.startsWith('TEC-')) {
    await navigateTo(lienFiche(demande), { replace: true })
    return
  }
  if (demande.startsWith('IDE-')) {
    await navigateTo(lienFiche(demande), { replace: true })
    return
  }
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
    // Enjeu (M8) : un seul identifiant à l'écran, son code (O1.3) ; ENJ-xx ne reste que dans l'adresse. Sans code (déprécié, non rattaché) : l'ID.
    if (fiche.value.type === 'enjeu') await chargerCodesEnjeux(() => apiEnjeux.lireArbreEnjeux())
    if (demande !== id.value) return
    const affiche = fiche.value.type === 'enjeu' ? (codeEnjeuAffiche(fiche.value.id) ?? fiche.value.id) : fiche.value.id
    // Application : le nom en titre (l'identifiant est dans le bandeau), le fil se limite à la rubrique ; le titre ne se coupe plus à « A. ».
    const parNom = fiche.value.type === 'application'
    definirEcran({
      titre: datesIsoEnTexte(parNom ? fiche.value.titre : `${affiche} · ${fiche.value.titre}`),
      fil: fiche.value.type === 'initiative' && r
        ? []
        : [
            ...(r ? [{ libelle: t(`navigation.${r.cle}`), to: r.route }] : []),
            ...(parNom ? [] : [{ libelle: affiche }]),
          ],
      // L'en-tête de la fiche initiative porte déjà identifiant et titre : la barre haute n'affiche que la rubrique.
      ...(fiche.value.type === 'initiative' && r ? { titreBarre: t(`navigation.${r.cle}`) } : {}),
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
/** Après un geste de dépréciation : les codes d'enjeu changent (un déprécié n'en a plus), on les relit avec la fiche. */
const apresGesteEnjeu = async (): Promise<void> => {
  oublierCodesEnjeux()
  await charger()
}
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

const type = computed(() => typeDeId(id.value))
/** Une séance de comité (architecture, investissement, MEP) garde, au-dessus de son titre, la barre de l'écran Instances : Calendrier, Liste et son comité (PNG instances-formats). */
const barreComite = computed(() => {
  const f = fiche.value
  const cle = f?.type === 'instance' ? ({ revue_architecture: 'architecture', comite_investissement: 'investissement', comite_mep: 'comite' } as Record<string, string>)[String(f.brut['typeInstance'] ?? '')] : undefined
  if (cle === undefined) return null
  return { courant: cle, options: [{ cle: 'calendrier', libelle: t('instances.affichage.calendrier') }, { cle: 'liste', libelle: t('instances.affichage.liste') }, { cle, libelle: t(`instances.affichage.${cle}`) }] }
})
const preparation = usePreparationPorte()
// Le parcours s'ouvre sur place, dans la Synthèse : un lien venu d'un autre onglet (Gouvernance, frise) y ramène.
watch(() => preparation.ouverte.value, (o) => { if (o && onglet.value !== 'synthese') onglet.value = 'synthese' })
const onglets = computed(() => ongletsFiche(fiche.value, t, extensionActive('budget')))
const onglet = useOngletUrl(id, computed(() => onglets.value.map((o) => o.cle)), computed(() => type.value === 'initiative'))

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
    <InterrupteurChoix
      v-if="barreComite !== null"
      :model-value="barreComite.courant"
      :options="barreComite.options"
      :etiquette="t('instances.affichage.etiquette')"
      data-testid="barre-instances"
      @update:model-value="(v) => v === 'calendrier' || v === 'liste' ? navigateTo({ path: '/instances', query: { affichage: v === 'liste' ? 'liste' : undefined } }) : undefined"
    />
    <div class="entete-ini">
      <FicheBandeau
        :fiche="fiche"
        :figee="edition"
        :avec-titre="true"
        @change="charger"
      />
      <ActionsFiche
        :objet="fiche.brut"
        :modifiable="fiche.modifiable"
        :en-edition="edition"
        :rendre-geste="decisionRevue.vue.value?.gestes.rendre"
        :rouvrir-geste="decisionRevue.vue.value?.revue.gestes.rouvrir"
        :option-choisie="optionChoisie"
        :nb-options="nbOptions"
        @change="charger"
        @modifier="edition = true; onglet = 'synthese'"
        @ouvrir="onglet = $event"
        @rendre="rendre++"
      >
        <template
          v-if="parentCapacite || fiche.type === 'instance' || fiche.gestesEnjeu"
          #autres
        >
          <GestesEnjeu
            v-if="fiche.gestesEnjeu"
            :id="fiche.id"
            :titre="fiche.titre"
            :gestes="fiche.gestesEnjeu"
            :empreinte="fiche.empreinte"
            @change="apresGesteEnjeu"
            @supprime="oublierCodesEnjeux(); navigateTo('/enjeux')"
          />
          <BoutonExportSlide
            v-if="fiche.type === 'instance'"
            commande="exporterSlideInstance"
            :libelle="t('export.slide_instance')"
            :corps="{ revue: fiche.id }"
            testid="exporter-slide-instance"
          />
          <GestesCapacite
            v-if="parentCapacite"
            :capacite="parentCapacite"
            :orpheline="orpheline"
            :nb-enfants="fiche.hierarchie?.enfants.length ?? 0"
            @change="charger"
            @supprimee="navigateTo('/capacites')"
          />
        </template>
      </ActionsFiche>
    </div>
    <NotationsRegle
      v-if="fiche.notations"
      :notations="fiche.notations"
    />
    <BandeauEnjeuDeprecie
      v-if="fiche.depreciation"
      :depreciation="fiche.depreciation"
      :noms="fiche.noms ?? {}"
    />
    <AlertesLiensDeprecies
      v-if="(fiche.alertesLiens?.length ?? 0) > 0"
      :alertes="fiche.alertesLiens ?? []"
    />
    <TuilesDecisionPorte
      v-if="fichePorte && decisionRevue.vue.value && !edition"
      :vue="decisionRevue.vue.value"
    />
    <EnteteInitiative
      v-if="!edition && fiche.type === 'initiative'"
      :id="fiche.id"
      :objet="fiche.brut"
      :version="fiche.empreinte"
      :exercice-id="exerciceDemande"
      :budget="extensionActive('budget')"
      @ouvrir="onglet = $event"
      @prochaine="prochainePorte = $event"
    />
    <IssueDeIdee
      v-if="fiche.type === 'initiative' && typeof fiche.brut['ideeOrigine'] === 'string'"
      :idee="fiche.brut['ideeOrigine']"
    />
    <Onglets
      v-model="onglet"
      :class="{ 'onglets--edition': edition }"
      :onglets="onglets"
      :etiquette="t('fiche.onglets')"
    >
      <template
        v-if="!edition && fiche.type === 'initiative' && prochainePorte"
        #droite
      >
        <span data-testid="attendus-porte">{{ t('fiche.entete.attendus_porte', { porte: prochainePorte.libelle, fournis: prochainePorte.fournis, total: prochainePorte.total }) }}</span>
      </template>
      <!-- Instance : un seul onglet Synthèse sur 2 colonnes : la séance à gauche (bouton « Démarrer » en tête, blocs par type de décision), ses caractéristiques à droite. -->
      <div
        v-if="onglet === 'synthese' && fiche.type === 'instance' && !edition"
        class="instance-2col"
      >
        <OngletSeance
          :fiche="fiche"
          @change="charger"
        />
        <SyntheseFiche
          :fiche="fiche"
          :edition="edition"
          :budget="extensionActive('budget')"
          :parent-capacite="parentCapacite"
          :enfants-visibles="enfantsVisibles"
          :rendre="rendre"
          :decision-revue="decisionRevue.vue.value"
          @change="charger"
          @option-choisie="optionChoisie = $event"
          @nb-options="nbOptions = $event"
          @ouvrir="onglet = $event"
          @annule="edition = false"
          @enregistre="edition = false; charger()"
        />
      </div>
      <SyntheseFiche
        v-else-if="onglet === 'synthese'"
        :fiche="fiche"
        :edition="edition"
        :budget="extensionActive('budget')"
        :parent-capacite="parentCapacite"
        :enfants-visibles="enfantsVisibles"
        :rendre="rendre"
        :decision-revue="decisionRevue.vue.value"
        @change="charger"
        @option-choisie="optionChoisie = $event"
        @ouvrir="onglet = $event"
        @annule="edition = false"
        @enregistre="edition = false; charger()"
      />
      <OngletsInitiative
        v-else-if="fiche.type === 'initiative'"
        :fiche="fiche"
        :onglet="onglet"
        :budget="extensionActive('budget')"
        :exercice-id="exerciceDemande"
        @change="charger"
        @ouvrir="onglet = $event"
        @retour="onglet = 'synthese'"
      />
      <OngletDecisions
        v-else-if="onglet === 'decisions'"
        :fiche="fiche"
        @change="charger"
      />
      <OngletsApplication
        v-else-if="['adequation-fonctionnelle', 'adequation-technique'].includes(onglet) && fiche.type === 'application'"
        :id="fiche.id"
        @change="charger"
      />
      <!-- Échanges : même présentation que l'initiative (commentaires et documents côte à côte), UX-E27. -->
      <OngletsInitiative
        v-else-if="onglet === 'commentaires'"
        :fiche="fiche"
        onglet="echanges"
        :budget="false"
        @change="charger"
      />
      <template v-else>
        <p>
          <button
            type="button"
            class="retour"
            @click="onglet = 'synthese'"
          >
            {{ t('fiche.historique_retour') }}
          </button>
        </p>
        <OngletHistorique :id="fiche.id" />
      </template>
    </Onglets>
  </div>
</template>

<style scoped>
.instance-2col > * { min-width: 0; }
.instance-2col > :first-child { overflow-x: auto; }
.instance-2col :deep(.attributs) { grid-template-columns: minmax(0, 1fr); gap: 0.1rem; }
.instance-2col :deep(.attributs dd) { margin-bottom: 0.6rem; }
.instance-2col { display: grid; grid-template-columns: minmax(0, 3fr) minmax(15rem, 1fr); gap: 1.25rem; align-items: start; }
@media (max-width: 1100px) { .instance-2col { grid-template-columns: minmax(0, 1fr); } }
.onglets--edition :deep([role='tablist']) { display: none; }
.retour::before { content: '← '; }
.retour { font: inherit; background: none; border: 0; color: var(--couleur-accent); cursor: pointer; padding: 0; }
.entete-ini > :first-child { flex: 1 1 24rem; min-width: 0; }
.entete-ini > :last-child { flex: 0 1 auto; min-width: 0; max-width: 100%; }
.entete-ini { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem 1.5rem; }
.fiche { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
</style>
