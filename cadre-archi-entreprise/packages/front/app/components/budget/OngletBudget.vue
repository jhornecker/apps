<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import AjustementInitiative from '~/components/budget/AjustementInitiative.vue'
import CalendrierInitiative from '~/components/budget/CalendrierInitiative.vue'
import ChargesInitiative from '~/components/budget/ChargesInitiative.vue'
import PhasageInitiative from '~/components/budget/PhasageInitiative.vue'
import RunInitiative from '~/components/budget/RunInitiative.vue'
import SansBudgetInitiative from '~/components/budget/SansBudgetInitiative.vue'
import SousEnveloppesInitiative from '~/components/budget/SousEnveloppesInitiative.vue'
import BasculeEdition from '~/components/socle/BasculeEdition.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import { useModeEdition } from '~/composables/useModeEdition'
import type { SaisieInitiative } from '~/api/budget.types'
import { lireBudgetInitiative, type LectureMontantsInitiativeApi, type ResumeExerciceApi, type RunApi, type SousEnveloppeApi, type StatutBudget } from '~/utils/budget'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { creerFileSerie } from '~/utils/file-serie'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Onglet « Budget » de la fiche initiative (maquette 31, extension Budget) : le chiffrage de l'initiative sur l'exercice que le serveur désigne par défaut
 * (campagne en cours ; le cartouche des chiffres clés est dans l'en-tête de la fiche : `EnteteBudgetInitiative`). Les chiffres viennent de
 * `GET /budget/initiatives/:id/montants` ; les saisies (sous-enveloppes, calendrier, run, % transverses, statut budget) sont des
 * commandes avec l'empreinte de la dernière lecture, suivies d'une relecture. Le serveur annonce ce que l'utilisateur peut saisir
 * (`complements.droits`) ; le front n'affiche les champs qu'à ceux-là (le contrôle reste dans les use cases). Les saisies n'existent aussi
 * qu'en mode édition (masque d'affichage de la campagne, `BasculeEdition` : mêmes cookie et bascule que la page Budget) ; en lecture,
 * aucune commande n'est proposée ni envoyée, même si le serveur annonce le droit.
 */
const props = withDefaults(defineProps<{
  id: string
  /** Exercice à lire (fiche d'arbitrage) ; sinon le plus récent ouvert. */
  exerciceId?: string
  /** Sans la bascule Lecture / Édition (déjà dans l'en-tête de la fiche d'arbitrage). */
  sansBascule?: boolean
  /** Droit de chiffrer de la fiche d'arbitrage (`droits.chiffrage`) : `false` ferme les saisies, même si le serveur annonce `chiffrer`. Absent : le droit du serveur seul. */
  modifiable?: boolean
  /** Dans le tiroir de la fiche d'arbitrage : la mise en page suit la largeur du tiroir. Sinon (fiche complète) elle suit celle de la fenêtre, comme avant la fiche commune. */
  tiroir?: boolean
}>(), { exerciceId: undefined, sansBascule: false, modifiable: true, tiroir: false })
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiBudget()
const apiObjets = useApiObjets()
const { libelle, charger: chargerParametrage } = useParametrage()
const { edition, mode } = useModeEdition()

const etat = ref<'chargement' | 'erreur' | 'pret' | 'vide'>('chargement')
const exercice = ref<ResumeExerciceApi | undefined>(undefined)
const lecture = ref<LectureMontantsInitiativeApi | undefined>(undefined)
const objet = ref<Record<string, unknown>>({})
const { erreur: message, dire } = useEnvoi()
const occupe = ref(false)
/** Incrémenté à chaque relecture : l'ajustement du coût (F20) se relit avec l'onglet. */
const version = ref(0)
/** RV5 (UX-E04-F20) : sans montant, l'initiative n'entre dans aucune campagne ; « Chiffrer » passe en Édition et mène aux sous-enveloppes. */
const sansBudget = computed(() => lecture.value !== undefined && lecture.value.montants.coutTotalDemande === 0)
const racine = ref<HTMLElement | null>(null)
const chiffrer = async (): Promise<void> => {
  mode.value = 'edition'
  await nextTick()
  const cible = racine.value?.querySelector<HTMLElement>('[data-testid="sous-enveloppes"] [data-champ-montant] input, [data-testid="sous-enveloppes"] button')
  cible?.scrollIntoView?.({ block: 'center' })
  cible?.focus()
}

/** Droit annoncé par le serveur **et** mode édition : le mode ne fait que masquer, il n'ajoute aucun droit. */
const peutChiffrer = computed(() => edition.value && props.modifiable && lecture.value?.complements.droits.chiffrer === true)
const peutStatuer = computed(() => edition.value && lecture.value?.complements.droits.statuer === true)

const sousEnveloppes = computed<readonly SousEnveloppeApi[]>(() => (Array.isArray(objet.value['sousEnveloppes']) ? (objet.value['sousEnveloppes'] as SousEnveloppeApi[]) : []))
const run = computed<RunApi | null>(() => (objet.value['run'] as RunApi | null | undefined) ?? null)
const demarrage = computed<string | null>(() => (typeof objet.value['demarrage'] === 'string' ? objet.value['demarrage'] : null))
const duree = computed<number | null>(() => (typeof objet.value['dureeTrimestres'] === 'number' ? objet.value['dureeTrimestres'] : null))
const souhaite = computed<string | null>(() => (typeof objet.value['dateSouhaitee'] === 'string' ? objet.value['dateSouhaitee'] : null))
const surcharges = computed<Record<string, number>>(() => (objet.value['transversesPct'] ?? {}) as Record<string, number>)
const portefeuille = computed(() => (typeof objet.value['portefeuille'] === 'string' ? libelle(objet.value['portefeuille']) : ''))

const lire = async (): Promise<void> => {
  const lu = await lireBudgetInitiative(api, props.id, props.exerciceId)
  if (lu === null) {
    etat.value = 'vide'
    return
  }
  const fiche = await apiObjets.lireFiche({ id: props.id })
  exercice.value = lu.exercice
  lecture.value = lu.lecture
  objet.value = fiche.objet
  version.value++
  etat.value = 'pret'
}
const charger = async (): Promise<void> => {
  try {
    await chargerParametrage()
    await lire()
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(() => props.id, () => {
  etat.value = 'chargement'
  void charger()
})

/** Une saisie : commande de l'initiative avec l'empreinte de la dernière lecture ; l'onglet est relu (refus compris) et la fiche prévenue. Les commandes de chiffrage portent l'exercice affiché : le serveur refuse l'écriture s'il est clos. */
/** « Enregistré » après une saisie : sans bouton, rien ne dit sinon qu'elle est prise en compte. */
const enregistre = ref(false)
let minuteurEnregistre: ReturnType<typeof setTimeout> | undefined
const annoncerEnregistre = (): void => {
  enregistre.value = true
  clearTimeout(minuteurEnregistre)
  minuteurEnregistre = setTimeout(() => { enregistre.value = false }, 3000)
}
const ecrireMaintenant = async (...saisie: SaisieInitiative): Promise<void> => {
  const l = lecture.value
  if (l === undefined) return
  const cible = { id: props.id, empreinte: l.empreinte }
  const chiffrage = exercice.value === undefined ? {} : { exercice: exercice.value.id }
  occupe.value = true
  message.value = ''
  try {
    // Les commandes de chiffrage portent l'exercice affiché : le serveur refuse l'écriture s'il est clos.
    switch (saisie[0]) {
      case 'definirSousEnveloppes': await api.definirSousEnveloppes({ ...cible, ...chiffrage, ...saisie[1] }); break
      case 'definirRunInitiative': await api.definirRunInitiative({ ...cible, ...chiffrage, ...saisie[1] }); break
      case 'definirTransversesInitiative': await api.definirTransversesInitiative({ ...cible, ...chiffrage, ...saisie[1] }); break
      case 'definirDemarrage': await api.definirDemarrage({ ...cible, ...saisie[1] }); break
      case 'definirStatutBudget': await api.definirStatutBudget({ ...cible, ...saisie[1] }); break
    }
    annoncerEnregistre()
  } catch (e) {
    refus.value++
    dire(e)
  } finally {
    occupe.value = false
  }
  try {
    await lire()
  } catch {
    etat.value = 'erreur'
  }
  emit('change')
}
/** Change à chaque refus : les listes en cours de saisie repartent de ce que le serveur a gardé. */
const refus = ref(0)
const enFile = creerFileSerie()
/** Les saisies partent l'une après l'autre : aucune n'est ignorée, chacune reprend l'empreinte de la lecture qui suit la précédente. */
const ecrire = (...saisie: SaisieInitiative): Promise<void> => enFile(() => ecrireMaintenant(...saisie))
const surcharger = (code: string, pourcentage: number | null): Promise<void> => {
  const autres = Object.fromEntries(Object.entries(surcharges.value).filter(([c]) => c !== code))
  return ecrire('definirTransversesInitiative', { transversesPct: pourcentage === null ? autres : { ...autres, [code]: pourcentage } })
}
const demarrer = (d: string | null, dureeTrimestres: number | null): Promise<void> => ecrire('definirDemarrage', { demarrage: d, ...(dureeTrimestres === null ? {} : { dureeTrimestres }) })
</script>

<template>
  <div
    ref="racine"
    class="budget-initiative"
    :class="{ 'en-tiroir': tiroir }"
  >
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      :texte="t('budget.initiative.erreur_chargement')"
      @reessayer="charger"
    />
    <EtatVide
      v-else-if="etat === 'vide'"
      :titre="t('budget.initiative.titre')"
      :texte="t('budget.initiative.aucun_exercice')"
    />
    <template v-else-if="lecture && exercice">
      <div
        v-if="sansBascule !== true"
        class="mode"
      >
        <BasculeEdition compact />
      </div>
      <MessageErreur
        :message="message"
      />
      <p
        v-if="enregistre"
        class="enregistre"
        role="status"
        data-testid="enregistre"
      >
        {{ t('fiche.planning_budget.enregistre') }}
      </p>
      <SansBudgetInitiative
        v-if="sansBudget"
        :peut-chiffrer="lecture.complements.droits.chiffrer && modifiable"
        @chiffrer="chiffrer"
      />
      <ul
        v-if="lecture.montants.alertes.length > 0"
        class="alertes"
      >
        <li
          v-for="(a, i) in lecture.montants.alertes"
          :key="`${a.code}-${i}`"
          role="status"
          class="alerte"
        >
          <span aria-hidden="true">{{ t('budget.symbole.alerte') }}</span>
          {{ t(`budget.alerte.${a.code}`, a.code === 'statut_budget_incoherent' ? { statut: t(`budget.statut.${a.statut}`) } : a.code === 'transverse_inconnue' ? { fonction: a.fonction } : {}) }}
        </li>
      </ul>
      <div class="bloc">
        <SousEnveloppesInitiative
          :key="refus"
          :sous-enveloppes="sousEnveloppes"
          :montants="lecture.montants"
          :complements="lecture.complements"
          :annee="exercice.annee"
          :modifiable="peutChiffrer"
          @changer="(liste) => ecrire('definirSousEnveloppes', { sousEnveloppes: liste })"
        />
        <div class="colonne">
          <CalendrierInitiative
            :demarrage="demarrage"
            :duree="duree"
            :souhaite="souhaite"
            :statut="(lecture.montants.statutBudget as StatutBudget | null)"
            :annee="exercice.annee"
            :modifiable="peutChiffrer"
            :statut-modifiable="peutStatuer"
            @demarrer="demarrer"
            @statuer="(s) => ecrire('definirStatutBudget', { statut: s })"
          />
          <RunInitiative
            :run="run"
            :modifiable="peutChiffrer"
            @changer="(r) => ecrire('definirRunInitiative', { run: r })"
          />
        </div>
      </div>
      <PhasageInitiative
        :montants="lecture.montants"
        :complements="lecture.complements"
        :annee="exercice.annee"
      />
      <ChargesInitiative
        :montants="lecture.montants"
        :complements="lecture.complements"
        :annee="exercice.annee"
        :libelle="portefeuille"
        :modifiable="peutChiffrer"
        @surcharger="surcharger"
      />
      <AjustementInitiative
        v-if="!tiroir"
        :id="id"
        :exercice="exercice.id"
        :version="version"
        @modifie="charger(); emit('change')"
      />
    </template>
  </div>
</template>

<style scoped>
.budget-initiative { display: grid; gap: 1.1rem; }
@media (max-width: 56.25rem) { .budget-initiative { grid-template-columns: minmax(0, 1fr); } }
.budget-initiative.en-tiroir { container-type: inline-size; }
.bloc { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr)); gap: 1.1rem; align-items: start; }
.bloc > :first-child { grid-column: span 1; }
.colonne { display: grid; gap: 1.1rem; align-content: start; }
@media (max-width: 56.25rem) { .colonne { grid-template-columns: minmax(0, 1fr); } }
.mode { display: flex; justify-content: flex-end; }
.enregistre { margin: 0; font-size: 0.85rem; font-weight: 600; color: var(--texte-secondaire); }
.erreur { margin: 0; padding: 0.6rem 0.9rem; border-radius: var(--rayon); border: 1px solid var(--statut-ecart); color: inherit; }
.alertes { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .alertes { grid-template-columns: minmax(0, 1fr); } }
.alerte { padding: 0.6rem 0.8rem; border-radius: var(--rayon); border: 1px solid color-mix(in srgb, var(--statut-attente) 50%, var(--bordure)); background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); font-size: 0.86rem; }
/* Fiche complète : deux colonnes dès 70 rem de fenêtre (comportement d'origine). Dans le tiroir de la fiche d'arbitrage : selon la largeur du tiroir, non celle de la fenêtre. */
@media (min-width: 70rem) { .budget-initiative:not(.en-tiroir) .bloc { grid-template-columns: 1.55fr 1fr; } }
@container (min-width: 56rem) { .bloc { grid-template-columns: 1.55fr 1fr; } }
</style>
