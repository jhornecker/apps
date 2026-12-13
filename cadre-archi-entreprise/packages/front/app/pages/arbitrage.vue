<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauCampagnePeriode from '~/components/budget/campagne/BandeauCampagnePeriode.vue'
import EtapeArbitrer from '~/components/budget/campagne/EtapeArbitrer.vue'
import EtapeCloturer from '~/components/budget/campagne/EtapeCloturer.vue'
import EtapePlanifier from '~/components/budget/campagne/EtapePlanifier.vue'
import SansExerciceCampagne from '~/components/budget/campagne/SansExerciceCampagne.vue'
import EtapesExercice, { type EtapeExercice } from '~/components/budget/EtapesExercice.vue'
import RecapVoyants from '~/components/budget/exercice/RecapVoyants.vue'
import EnteteArbitrage from '~/components/budget/campagne/EnteteArbitrage.vue'
import FicheArbitrage from '~/components/budget/fiche/FicheArbitrage.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import { useContextePage } from '~/composables/useContextePage'
import { declarationCampagne } from '~/utils/contexte-page'
import { useCampagneCourante } from '~/composables/useCampagneCourante'
import { useFicheArbitrage } from '~/composables/useFicheArbitrage'
import { useLibellesCampagne } from '~/composables/useLibellesCampagne'
import { useModeEdition } from '~/composables/useModeEdition'
import type { ResumeExerciceApi } from '~/utils/budget'
import { vueLivree, type CleVue } from '~/utils/campagne'
import { criteresCampagneDeRequete, etapeDeVue, exerciceDeCampagne, requeteDeCriteresCampagne, vueDEtape, type CriteresCampagneApi, type EtapeCampagne } from '~/utils/grille-campagne'

/** Campagne budgétaire (UX-E04-F17, F18, F19) : étapes Arbitrer (`grille`), Planifier (`simplifiee`, `budget`, `capacitaire`), Clôturer (`cloture`) ; état dans l'URL. */
const { t } = useI18n()
const api = useApiBudget()
const route = useRoute()
const { active, charger: chargerExtensions } = useExtensions()
const { charger: chargerParametrage, libelle } = useParametrage()
const { edition } = useModeEdition()
const requete = (): Record<string, unknown> => (route.query ?? {}) as Record<string, unknown>

// Étape Arbitrer : le bandeau des quatre cases reste en haut quand on défile ; compact dès que la page a défilé au-delà de la sentinelle posée juste avant lui.
const sentinelle = ref<HTMLElement | null>(null)
const collantEl = ref<HTMLElement | null>(null)
const compact = ref(false)
const hauteurCollant = ref(0)
let observeurHauteur: ResizeObserver | null = null
const majCompact = (): void => { compact.value = sentinelle.value !== null && sentinelle.value.getBoundingClientRect().top < 0 }
onMounted(() => {
  window.addEventListener('scroll', majCompact, { passive: true })
  if (typeof ResizeObserver !== 'undefined') observeurHauteur = new ResizeObserver(([e]) => { hauteurCollant.value = Math.round(e?.contentRect.height ?? 0) })
})
onBeforeUnmount(() => { window.removeEventListener('scroll', majCompact); observeurHauteur?.disconnect() })
watch(collantEl, (el, avant) => { if (avant) observeurHauteur?.unobserve(avant); if (el) observeurHauteur?.observe(el) })

const etat = ref<'chargement' | 'erreur' | 'pret' | 'vide'>('chargement')
const exercices = ref<readonly ResumeExerciceApi[]>([])
const peutCreer = ref(false)
const parDefaut = ref<string | null>(null)
const courant = ref(exerciceDeCampagne(requete()['campagne']) ?? String(requete()['exercice'] ?? ''))
const vue = ref<CleVue>(vueLivree(requete()['vue']))
const etape = computed(() => etapeDeVue(vue.value))
const criteres = ref<CriteresCampagneApi>(criteresCampagneDeRequete(requete()))
const fiche = useFicheArbitrage((remplacer) => synchroniserUrl(remplacer))
fiche.depuisRequete(requete())
const campagnes = useCampagneCourante(criteres)
/** Campagnes de période où l'annuelle peut planifier : les ouvertes, et les prévues (proposées grisées, « à ouvrir »). */
const version = ref(0)
const resume = computed(() => exercices.value.find((x) => x.id === courant.value))
const clos = computed(() => resume.value?.statut === 'clos')
const synthese = computed(() => campagnes.synthese.value?.synthese)
const { annee, annuelle, court, nom, portee, mois, titre } = useLibellesCampagne(synthese, resume, etape, libelle)
// L'assistant connaît la campagne affichée (UX-E13-F01).
useContextePage(() => (etat.value === 'pret' && campagnes.campagne.value !== null ? declarationCampagne(campagnes.campagne.value) : null))
/** Retour aux autres étapes de l'exercice budgétaire (page Budget). */
const versEtapeExercice = (e: EtapeExercice): void => {
  if (e !== 'arbitrage') void navigateTo({ path: '/budget', query: { ...(courant.value === '' ? {} : { exercice: courant.value }), etape: e === 'suivi' ? 'suivi' : e === 'parametres' ? 'parametres' : 'choix' } })
}
const avecCapacite = computed(() => active('capacite'))

/** URL de la page ; elle remplace l'entrée courante, sauf à l'ouverture de la fiche (le retour arrière la ferme, V7-6). */
const synchroniserUrl = (remplacer = true): void => {
  void navigateTo({ path: '/arbitrage', query: {
    ...(courant.value === '' ? {} : { exercice: courant.value }), ...(campagnes.campagne.value === null ? {} : { campagne: campagnes.campagne.value }), vue: vue.value,
    ...requeteDeCriteresCampagne(criteres.value), ...fiche.requete(),
  } }, { replace: remplacer })
}
const lireExercices = async (): Promise<void> => {
  ({ exercices: exercices.value, peutCreer: peutCreer.value, campagneParDefaut: parDefaut.value } = await api.listerExercices())
}
/** Relit la campagne et les exercices (statut clos après la clôture de l'annuelle). */
const relire = async (): Promise<void> => {
  version.value++
  await Promise.all([campagnes.relire(etape.value === 'arbitrer'), lireExercices().catch(() => undefined)])
}
const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  await chargerExtensions()
  if (!active('budget')) {
    await navigateTo('/flash')
    return
  }
  await chargerParametrage()
  try {
    await lireExercices()
  } catch {
    etat.value = 'erreur'
    return
  }
  // Sans exercice dans l'URL (menu « Arbitrage ») : celui que le serveur désigne, qui a une campagne en cours de préférence.
  if (!exercices.value.some((x) => x.id === courant.value)) courant.value = parDefaut.value ?? ''
  if (courant.value === '') {
    etat.value = 'vide'
    return
  }
  await campagnes.charger(courant.value, requete()['campagne'], etape.value === 'arbitrer')
  etat.value = 'pret'
  synchroniserUrl()
}
onMounted(charger)

const choisirEtape = (e: EtapeCampagne): void => {
  vue.value = vueDEtape(e)
  synchroniserUrl()
  if (e === 'arbitrer') void campagnes.relire()
}
const choisirVue = (v: CleVue): void => {
  vue.value = vueLivree(v)
  synchroniserUrl()
}
/** Autre exercice : ses campagnes se rechargent, la campagne revient à son défaut, l'URL et le fil d'Ariane suivent (la fiche ouverte se ferme, elle porte l'ancien exercice). */
const choisirExercice = async (id: string): Promise<void> => {
  courant.value = id
  fiche.fermer()
  await campagnes.charger(id, undefined, etape.value === 'arbitrer')
  synchroniserUrl(false)
}
const choisirCampagne = (c: string): void => {
  void campagnes.choisir(c, etape.value === 'arbitrer')
  synchroniserUrl()
}
const changerCriteres = (c: CriteresCampagneApi): void => {
  criteres.value = c
  synchroniserUrl()
  void campagnes.relire()
}
// « Capacitaire » n'existe qu'avec l'extension Capacité : sans elle, vue Simplifiée.
watch([vue, avecCapacite, etat], () => { if (etat.value === 'pret' && vue.value === 'capacitaire' && !avecCapacite.value) choisirVue('simplifiee') })
/** `exercice` ou `campagne` a changé dans l'URL (retour arrière, lien collé) : la page recharge les campagnes de cet exercice, ou change de campagne. */
const suivreExerciceEtCampagne = async (): Promise<void> => {
  if (etat.value !== 'pret') return
  const demandee = requete()['campagne']
  const exercice = exerciceDeCampagne(demandee) ?? requete()['exercice']
  if (typeof exercice === 'string' && exercice !== courant.value && exercices.value.some((x) => x.id === exercice)) {
    courant.value = exercice
    await campagnes.charger(exercice, demandee, etape.value === 'arbitrer')
  } else if (typeof demandee === 'string' && demandee !== campagnes.campagne.value && campagnes.ouvertes.value.some((x) => x.campagne === demandee)) {
    await campagnes.choisir(demandee, etape.value === 'arbitrer')
  }
}
// Retour arrière, lien collé : l'URL redevient la source de la vue, des critères et de la fiche.
watch(() => route.query, () => {
  void suivreExerciceEtCampagne()
  const c = criteresCampagneDeRequete(requete())
  if (JSON.stringify(c) !== JSON.stringify(criteres.value)) {
    criteres.value = c
    void campagnes.relire()
  }
  vue.value = vueLivree(requete()['vue'])
  fiche.depuisRequete(requete())
})
const ouvert = async (resultat: unknown): Promise<void> => {
  const id = (resultat as { id?: unknown } | null)?.id
  if (typeof id === 'string') courant.value = id
  await charger()
}
</script>

<template>
  <div
    v-if="active('budget')"
    class="campagne"
    :style="etape === 'arbitrer' ? { '--collant-haut': `${hauteurCollant}px` } : undefined"
  >
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      :texte="t('budget.campagne.erreur_chargement')"
      @reessayer="charger"
    />
    <SansExerciceCampagne
      v-else-if="etat === 'vide'"
      :peut-creer="peutCreer"
      :exercices="exercices"
      @ouvert="ouvert"
    />
    <template v-else>
      <p
        v-if="resume"
        class="titre-exercice"
      >
        {{ t('budget.exercice_titre', { annee: resume.annee }) }}
      </p>
      <EtapesExercice
        etape="arbitrage"
        @choisir="versEtapeExercice"
      />
      <EnteteArbitrage
        v-bind="{ nom, mois, titre, etape, vue, libelle, exercices, clos, annuelle, avecCapacite }"
        :annee="resume?.annee ?? ''"
        :etat="synthese?.etat ?? null"
        :cloture-en-fin-exercice="campagnes.synthese.value?.bandeau.clotureEnFinExercice ?? false"
        :exercice="courant"
        :campagnes="campagnes.ouvertes.value"
        :campagne="campagnes.campagne.value"
        @etape="choisirEtape"
        @vue="choisirVue"
        @exercice="choisirExercice"
        @campagne="choisirCampagne"
      />
      <EtatVide
        v-if="campagnes.campagne.value === null && !campagnes.erreur.value"
        :titre="t('budget.arbitrer.aucune_campagne')"
        :texte="t('budget.arbitrer.aucune_campagne_texte')"
      />
      <Erreur
        v-else-if="campagnes.erreur.value"
        :texte="t('budget.arbitrer.erreur_lecture')"
        @reessayer="campagnes.relire(etape === 'arbitrer')"
      />
      <template v-else>
        <span
          ref="sentinelle"
          class="sentinelle"
          aria-hidden="true"
        />
        <div
          v-if="campagnes.synthese.value"
          ref="collantEl"
          class="bandeau-collant"
          :class="{ fige: etape === 'arbitrer', compact: etape === 'arbitrer' && compact }"
          data-testid="bandeau-collant"
        >
          <BandeauCampagnePeriode
            :synthese="campagnes.synthese.value"
            :portee="portee"
            :libelle="libelle"
          />
        </div>
        <RecapVoyants
          v-if="courant !== '' && resume"
          :exercice="courant"
          :annee="Number(resume.annee)"
          mode="arbitrage"
          :libelle="libelle"
        />
        <EtapeArbitrer
          v-if="etape === 'arbitrer'"
          v-bind="{ grille: campagnes.grille.value, criteres, nom }"
          :portee="portee"
          :libelle="libelle"
          :edition="edition && !clos"
          @criteres="changerCriteres"
          @modifie="relire"
          @ouvrir="(id) => fiche.afficher(id)"
        />
        <EtapePlanifier
          v-else-if="etape === 'planifier'"
          :exercice="courant"
          :campagne="campagnes.campagne.value"
          :vue="vue === 'capacitaire' && !avecCapacite ? 'simplifiee' : vue"
          :annuelle="annuelle"
          :portee="portee"
          :libelle="libelle"
          :version="version"
          @ouvrir="(id) => fiche.afficher(id)"
          @modifie="relire"
        />
        <EtapeCloturer
          v-else-if="campagnes.campagne.value !== null"
          :campagne="campagnes.campagne.value"
          :exercice="courant"
          :annee="annee"
          :nom="nom"
          :court="court"
          :portee="portee"
          :libelle="libelle"
          :version="version"
          @revenir="choisirEtape('arbitrer')"
          @modifie="relire"
        />
      </template>
      <FicheArbitrage
        v-if="fiche.initiative.value !== null && courant !== ''"
        :id="fiche.initiative.value"
        :exercice="courant"
        :campagne="campagnes.campagne.value"
        :onglet="fiche.onglet.value"
        :libelle="libelle"
        @ferme="fiche.masquer"
        @onglet="fiche.allerA"
        @modifie="relire"
      />
    </template>
  </div>
</template>

<style scoped>
.titre-exercice { margin: 0; font-size: 1.45rem; font-weight: 700; }
.campagne { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
.sentinelle { display: block; height: 0; margin-bottom: -1rem; }
.bandeau-collant.fige { position: sticky; top: 0; z-index: 6; background: var(--fond, var(--surface)); box-shadow: 0 0.4rem 0.4rem -0.4rem rgb(0 0 0 / 0.12); }
/* Version compacte une fois la page défilée : les quatre totaux seulement. */
.bandeau-collant.compact :deep(.nature), .bandeau-collant.compact :deep(.note), .bandeau-collant.compact :deep(.phrase-acc) { display: none; }
.bandeau-collant.compact :deep(.case) { padding-top: 0.4rem; padding-bottom: 0.4rem; }
.bandeau-collant.compact :deep(.grand) { margin: 0; font-size: 1.25rem; }
</style>
