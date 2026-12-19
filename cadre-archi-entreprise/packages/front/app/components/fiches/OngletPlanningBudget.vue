<script setup lang="ts">
import { computed, nextTick, onMounted, ref, unref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import { useApiObjets } from '~/api/objets'
import FormulaireDependance from '~/components/dependances/FormulaireDependance.vue'
import ChargesInitiative from '~/components/budget/ChargesInitiative.vue'
import RunInitiative from '~/components/budget/RunInitiative.vue'
import SansBudgetInitiative from '~/components/budget/SansBudgetInitiative.vue'
import SousEnveloppesInitiative from '~/components/budget/SousEnveloppesInitiative.vue'
import Carte from '~/components/socle/Carte.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { creerFileSerie } from '~/utils/file-serie'
import { creerPlanning, fournirPlanning } from '~/composables/planning/contexte'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { useModeEdition } from '~/composables/useModeEdition'
import { lireBudgetInitiative, type LectureMontantsInitiativeApi, type ResumeExerciceApi, type RunApi, type SousEnveloppeApi } from '~/utils/budget'
import type { SaisieInitiative } from '~/api/budget.types'
import type { SaisieCalendrierApi } from '~/api/objets.types'
import type { CalendrierApi } from '~/utils/fiches/types'
import { lireTrimestre } from '~/utils/trimestres'
import BarreCalendrier from './planning-budget/BarreCalendrier.vue'
import ConsommeAtterrissage from './planning-budget/ConsommeAtterrissage.vue'
import DemandesBudget from './planning-budget/DemandesBudget.vue'
import TableauCout from './planning-budget/TableauCout.vue'
import PlanningGrille from './planning/PlanningGrille.vue'

/**
 * Onglet « Planning et budget » de la fiche initiative (UX-E20) : le calendrier se saisit ici, une seule fois ; dessous, les lots dans le temps
 * (en lecture : ils se créent dans Réalisation), le coût en k€ en cinq lignes, la répartition dans le temps et la charge des équipes.
 * Tous les chiffres viennent de la synthèse du serveur (`GET /budget/initiatives/:id/montants`) ; rien n'est recalculé ici, y compris la fin du
 * calendrier (calculée et aperçue par le serveur, `definirCalendrier`). Les montants se modifient dans un volet qu'ouvre « Modifier les montants ».
 * `sansDoublons` (onglet Budget par lot, UX-E40) : le Gantt des lots et la répartition par trimestre sont déjà servis plus haut, ils ne sont pas répétés ici.
 */
const props = withDefaults(defineProps<{ id: string; budget?: boolean; exerciceId?: string | undefined; sansDoublons?: boolean }>(), { budget: true, exerciceId: undefined, sansDoublons: false })
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiBudget()
const apiObjets = useApiObjets()
const { formaterMontantK, formaterNombre } = useFormatBudget()
const { mode } = useModeEdition()
const { erreur: message, dire } = useEnvoi()

const plan = creerPlanning(() => props.id, () => emit('change'), { get titre(): string { return String(objet.value['titre'] ?? '') } })
// Les lots se créent et se règlent dans Réalisation : le graphique est en lecture ; seule « + Dépendance » reste (le mode « lier » ne dépend pas de `modifiable`).
fournirPlanning({ ...plan, modifiable: computed(() => false) } as typeof plan)
const { etat: etatPlan, lots, deps, erreur: erreurPlan, lienDepuis, cibleLien, placement, choisi, modifiable: planModifiable, demarrerLien, rechercherCible, annulerLien, apresFormulaire, identifiant, nbNonTenues, charger: chargerPlan } = plan

const etat = ref<'chargement' | 'erreur' | 'pret' | 'vide'>('chargement')
const exercice = ref<ResumeExerciceApi | undefined>(undefined)
const lecture = ref<LectureMontantsInitiativeApi | undefined>(undefined)
const objet = ref<Record<string, unknown>>({})
const calendrier = ref<CalendrierApi | null>(null)
const empreinteFiche = ref<string | undefined>(undefined)
const montantsOuverts = ref(false)
const transverseOuverte = ref(false)
/** « Modifier les montants » ouvre aussi la charge transverse : ses pourcentages se règlent là (5e passe Haiku, C3 : introuvable fermée). */
watch(montantsOuverts, (o) => { if (o) transverseOuverte.value = true })
const occupe = ref(false)
const { libelle, charger: chargerParametrage } = useParametrage()

const droitChiffrer = computed(() => lecture.value?.complements.droits.chiffrer === true)
const sousEnveloppes = computed<readonly SousEnveloppeApi[]>(() => (Array.isArray(objet.value['sousEnveloppes']) ? (objet.value['sousEnveloppes'] as SousEnveloppeApi[]) : []))
const run = computed<RunApi | null>(() => (objet.value['run'] as RunApi | null | undefined) ?? null)
const transversesEnPlus = computed<boolean>(() => objet.value['transversesEnPlus'] === true)
const surcharges = computed<Record<string, number>>(() => (objet.value['transversesPct'] ?? {}) as Record<string, number>)
const portefeuille = computed(() => (typeof objet.value['portefeuille'] === 'string' ? libelle(objet.value['portefeuille']) : ''))
const sansBudget = computed(() => lecture.value !== undefined && lecture.value.montants.coutTotalDemande === 0)

const lire = async (): Promise<void> => {
  const lu = await lireBudgetInitiative(api, props.id, props.exerciceId)
  if (lu === null) { etat.value = 'vide'; return }
  const fiche = await apiObjets.lireFiche({ id: props.id })
  exercice.value = lu.exercice
  lecture.value = lu.lecture
  objet.value = fiche.objet
  calendrier.value = fiche.calendrier ?? null
  empreinteFiche.value = fiche.empreinte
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
/** Modulation, relevé, rallonge : la carte « Répartition » lit la même lecture d'atterrissage, elle est relue aussi (sinon elle garde l'ancienne répartition). */
const apresAtterrissage = (): void => { void lire().catch(() => undefined); emit('change') }
onMounted(() => { if (props.budget) void charger(); else etat.value = 'vide' })
watch(() => props.id, () => { etat.value = 'chargement'; void charger() })

/** « Enregistré » après une sauvegarde automatique (calendrier, montants) : sans bouton, rien ne dit sinon que c'est pris en compte. */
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
    switch (saisie[0]) {
      case 'definirSousEnveloppes': await api.definirSousEnveloppes({ ...cible, ...chiffrage, ...saisie[1] }); break
      case 'definirRunInitiative': await api.definirRunInitiative({ ...cible, ...chiffrage, ...saisie[1] }); break
      case 'definirTransversesInitiative': await api.definirTransversesInitiative({ ...cible, ...chiffrage, ...saisie[1] }); break
      default: break
    }
    annoncerEnregistre()
  } catch (e) {
    refus.value++
    dire(e)
  } finally {
    occupe.value = false
  }
  try { await lire() } catch { etat.value = 'erreur' }
  emit('change')
}
/** Une seule commande pour le calendrier (`definirCalendrier`) : le serveur calcule la fin ou le début et refuse ce qui est incomplet. */
const ecrireCalendrierMaintenant = async (saisie: SaisieCalendrierApi): Promise<void> => {
  occupe.value = true
  message.value = ''
  try {
    await apiObjets.definirCalendrier({ id: props.id, saisie, ...(empreinteFiche.value === undefined ? {} : { empreinte: empreinteFiche.value }) })
    annoncerEnregistre()
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
  // Le planning (barres, dépendances non tenues) se relit tout de suite : changer la durée ou le début le déplace sans autre clic.
  try { await Promise.all([lire(), chargerPlan()]) } catch { etat.value = 'erreur' }
  emit('change')
}
/** « Poser ce démarrage » : le trimestre souhaité devient le démarrage de l'initiative, qui entre alors dans la frise de la Roadmap (`definirDemarrage`). */
const poserDemarrageMaintenant = async (debut: string, duree: number): Promise<void> => {
  occupe.value = true
  message.value = ''
  try {
    await api.definirDemarrage({ id: props.id, demarrage: debut, dureeTrimestres: duree, ...(lecture.value === undefined ? {} : { empreinte: lecture.value.empreinte }) })
    annoncerEnregistre()
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
  try { await Promise.all([lire(), chargerPlan()]) } catch { etat.value = 'erreur' }
  emit('change')
}
/** Change à chaque refus : les listes en cours de saisie repartent de ce que le serveur a gardé. */
const refus = ref(0)
const enFile = creerFileSerie()
/** Les saisies partent l'une après l'autre : aucune n'est ignorée, chacune reprend l'empreinte de la lecture qui suit la précédente. */
const ecrire = (...saisie: SaisieInitiative): Promise<void> => enFile(() => ecrireMaintenant(...saisie))
const ecrireCalendrier = (saisie: SaisieCalendrierApi): Promise<void> => enFile(() => ecrireCalendrierMaintenant(saisie))
const poserDemarrage = (debut: string, duree: number): Promise<void> => enFile(() => poserDemarrageMaintenant(debut, duree))
const surcharger = (code: string, pourcentage: number | null): Promise<void> => {
  const autres = Object.fromEntries(Object.entries(surcharges.value).filter(([c]) => c !== code))
  return ecrire('definirTransversesInitiative', { transversesPct: pourcentage === null ? autres : { ...autres, [code]: pourcentage } })
}
const basculerEnPlus = (e: Event): Promise<void> => ecrire('definirTransversesInitiative', { enPlus: (e.target as HTMLInputElement).checked })
const ouvrirMontants = (): void => { mode.value = 'edition'; montantsOuverts.value = !montantsOuverts.value }
const racine = ref<HTMLElement | null>(null)
/** « Chiffrer » du bandeau « Sans budget » : ouvre toujours la saisie (jamais la ferme) et place le curseur sur le premier montant, ou sur le « + » quand il n'y a encore aucune ligne. */
const chiffrer = async (): Promise<void> => {
  mode.value = 'edition'
  montantsOuverts.value = true
  await nextTick()
  const cible = racine.value?.querySelector<HTMLElement>('[data-testid="sous-enveloppes"] [data-champ-montant] input, [data-testid="sous-enveloppes"] button')
  cible?.scrollIntoView?.({ block: 'center' })
  cible?.focus()
}

const trimestre = (q: string): string => {
  const l = lireTrimestre(q)
  return l === undefined ? q : t('budget.trimestre', { rang: l.rang, annee: l.annee })
}
/** Répartition : les trimestres et les montants viennent du phasage du serveur (comptés, pas recalculés). */
const repartition = computed(() => {
  const l = lecture.value
  if (l === undefined || !l.montants.chiffree || l.montants.debutEffectif === null) return null
  const cases = l.complements.phasage.trimestres.filter((c) => c.build > 0)
  const dans = cases.filter((c) => c.dansExercice).length
  const base = { debut: trimestre(l.montants.debutEffectif), parTrimestre: formaterMontantK(l.complements.phasage.parTrimestre), dans, apres: cases.length - dans, annee: exercice.value?.annee ?? 0, part: formaterMontantK(l.montants.buildExercice), report: formaterMontantK(l.montants.report) }
  // Modulée : la phrase suit la lecture d'atterrissage du serveur (part projetée, fin projetée), comme l'en-tête ; le phasage du budget reste cité « prévu au budget ».
  const a = l.complements.atterrissage
  const modulee = a !== undefined && a.trimestres.some((x) => x.module !== null)
  if (!modulee || a === undefined) return { ...base, modulee: null }
  const finCalendrier = l.complements.phasage.bornes.report?.fin ?? l.complements.phasage.bornes.exercice?.fin ?? null
  const auDela = a.finProjetee !== null && finCalendrier !== null && a.finProjetee > finCalendrier
  return { ...base, modulee: { fin: a.finProjetee === null ? null : trimestre(a.finProjetee), projete: formaterMontantK(a.projeteExercice ?? l.montants.buildExercice), total: formaterMontantK(a.atterrissage), auDela: auDela && finCalendrier !== null ? trimestre(finCalendrier) : null } }
})
/** N3 : « + Dépendance » ouvre tout de suite le formulaire (source : le lot choisi, sinon le premier), au lieu d'attendre un clic dans le graphique. */
const ouvrirDependance = (): void => {
  demarrerLien(choisi.value ?? placement.value[0]?.id ?? unref(identifiant))
  rechercherCible()
}
const etp = computed(() => lecture.value?.complements.chargeExercice.pic.etp)
/** Bloc « Consommé et atterrissage » : sa fenêtre de modulation sert aussi au lien de la carte Répartition. */
const consomme = ref<InstanceType<typeof ConsommeAtterrissage> | null>(null)
</script>

<template>
  <div
    ref="racine"
    class="planning-budget"
  >
    <Chargement v-if="etat === 'chargement' || etatPlan === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      @reessayer="charger"
    />
    <template v-else>
      <MessageErreur
        :message="message"
        classe="alerte"
      />
      <!-- Réservé en permanence : l'apparition de « Enregistré » ne décale plus la page (le clic suivant tombait à côté). -->
      <p
        class="enregistre"
        :class="{ 'enregistre--cache': !enregistre }"
        role="status"
        data-testid="enregistre"
      >
        <template v-if="enregistre">
          {{ t('fiche.planning_budget.enregistre') }}
        </template>
      </p>
      <BarreCalendrier
        v-if="lecture && exercice"
        :id="id"
        :calendrier="calendrier"
        :annee="exercice.annee"
        :modifiable="droitChiffrer"
        @changer="ecrireCalendrier"
        @poser="poserDemarrage"
      />

      <Carte
        v-if="lots && deps && !sansDoublons"
        :titre="t('fiche.planning_budget.lots_titre')"
      >
        <MessageErreur
          :message="erreurPlan"
          classe="alerte"
        />
        <GrapheEnGrand :titre="t('socle.graphe.titres.planning')">
          <PlanningGrille />
        </GrapheEnGrand>
        <div class="pied">
          <button
            v-if="planModifiable"
            type="button"
            class="bouton"
            @click="ouvrirDependance"
          >
            {{ t('fiche.planning_budget.dependance_plus') }}
          </button>
          <span class="aide">{{ t('fiche.planning_budget.lots_aide') }}</span>
          <span
            v-if="nbNonTenues > 0"
            class="aide"
          >· {{ t('planning.non_tenues', { n: nbNonTenues }, nbNonTenues) }}</span>
        </div>
        <FormulaireDependance
          v-if="lienDepuis"
          :key="`${lienDepuis}-${cibleLien ?? ''}`"
          :initiative="id"
          :noeuds="deps.noeuds"
          :source-initiale="lienDepuis"
          :cible-initiale="cibleLien"
          @fait="apresFormulaire"
          @annule="annulerLien"
        />
      </Carte>

      <template v-if="lecture && exercice">
        <SansBudgetInitiative
          v-if="sansBudget"
          :peut-chiffrer="droitChiffrer"
          @chiffrer="chiffrer"
        />
        <div class="deux">
          <div class="colonne">
            <TableauCout
              :complements="lecture.complements"
              :run="run"
              :run-exercice="lecture.montants.runExercice"
              :annee="exercice.annee"
              :peut-modifier="droitChiffrer"
              @modifier="ouvrirMontants"
            />
          </div>
          <div class="colonne">
            <Carte
              v-if="!sansDoublons"
              :titre="t('fiche.planning_budget.repartition_titre')"
            >
              <p
                v-if="repartition"
                class="phrases"
              >
                <i18n-t
                  :keypath="consomme?.modulee ? 'fiche.planning_budget.repartition_modulee' : 'fiche.planning_budget.repartition_lineaire'"
                  tag="span"
                >
                  <template #montant>
                    <strong>{{ repartition.parTrimestre }}</strong>
                  </template>
                  <template #debut>
                    {{ repartition.debut }}
                  </template>
                </i18n-t>
                <br>
                <span
                  v-if="repartition.modulee"
                  class="aide"
                >{{ t('fiche.planning_budget.repartition_modulee_detail', { fin: repartition.modulee.fin ?? '', annee: repartition.annee, projete: repartition.modulee.projete, part: repartition.part, total: repartition.modulee.total }) }}<template v-if="repartition.modulee.auDela"><br><span class="au-dela">{{ t('fiche.planning_budget.repartition_au_dela', { fin: repartition.modulee.auDela }) }}</span></template></span>
                <span
                  v-else
                  class="aide"
                >{{ t(repartition.apres > 0 ? 'fiche.planning_budget.repartition_detail' : 'fiche.planning_budget.repartition_tout', { n: t('fiche.planning_budget.n_trimestres', { n: repartition.dans }, repartition.dans), annee: repartition.annee, part: repartition.part, m: t('fiche.planning_budget.n_trimestres', { n: repartition.apres }, repartition.apres), report: repartition.report }) }}</span>
              </p>
              <p
                v-else
                class="aide"
              >
                {{ t('fiche.planning_budget.repartition_vide') }}
              </p>
              <p
                v-if="repartition && consomme?.modulable"
                class="aide"
              >
                <button
                  type="button"
                  class="lien"
                  data-testid="moduler-repartition"
                  @click="consomme?.ouvrirModulation()"
                >
                  {{ t('fiche.planning_budget.moduler_repartition') }}
                </button>
              </p>
            </Carte>
            <Carte :titre="t('fiche.planning_budget.charge_titre')">
              <dl class="charge">
                <dt>{{ t('fiche.planning_budget.charge_interne', { annee: exercice.annee }) }}</dt>
                <dd>
                  {{ t('fiche.planning_budget.charge_interne_valeur', { jh: formaterNombre(lecture.complements.chargeExercice.jh, 0), etp: etp === undefined ? '—' : formaterNombre(etp, 1) }) }}
                </dd>
                <dt>{{ t('fiche.planning_budget.charge_transverse') }}</dt>
                <dd>
                  <button
                    type="button"
                    class="lien"
                    :aria-expanded="transverseOuverte"
                    :aria-label="t('fiche.planning_budget.detail_transverse')"
                    @click="transverseOuverte = !transverseOuverte"
                  >
                    {{ t('fiche.planning_budget.charge_transverse_valeur', { jh: formaterNombre(lecture.complements.totalTransverses.jh, 0) }) }} · {{ transverseOuverte ? t('fiche.planning_budget.transverse_masquer') : t('fiche.planning_budget.transverse_voir') }} {{ transverseOuverte ? '▾' : '▸' }}
                  </button>
                </dd>
              </dl>
            </Carte>
          </div>
        </div>
        <label
          v-if="transverseOuverte && droitChiffrer"
          class="transverses-en-plus"
        >
          <input
            type="checkbox"
            :checked="transversesEnPlus"
            @change="basculerEnPlus"
          >
          <span>{{ t('fiche.planning_budget.transverses_en_plus') }}</span>
          <small>{{ t('fiche.planning_budget.transverses_en_plus_aide') }}</small>
        </label>
        <ChargesInitiative
          v-if="transverseOuverte"
          :montants="lecture.montants"
          :complements="lecture.complements"
          :annee="exercice.annee"
          :libelle="portefeuille"
          :modifiable="droitChiffrer"
          @surcharger="surcharger"
        />
        <Carte
          v-if="montantsOuverts && droitChiffrer"
          :titre="t('fiche.planning_budget.modifier_montants')"
        >
          <SousEnveloppesInitiative
            :key="refus"
            :sous-enveloppes="sousEnveloppes"
            :montants="lecture.montants"
            :complements="lecture.complements"
            :annee="exercice.annee"
            :modifiable="true"
            @changer="(liste) => ecrire('definirSousEnveloppes', { sousEnveloppes: liste })"
          />
          <RunInitiative
            :run="run"
            :modifiable="true"
            @changer="(r) => ecrire('definirRunInitiative', { run: r })"
          />
          <button
            type="button"
            class="bouton"
            @click="montantsOuverts = false"
          >
            {{ t('fiche.planning_budget.fermer_montants') }}
          </button>
        </Carte>
      </template>
      <ConsommeAtterrissage
        v-if="budget"
        :id="id"
        ref="consomme"
        :titre="String(objet['titre'] ?? '')"
        @change="apresAtterrissage"
      />
      <DemandesBudget
        v-if="budget"
        :id="id"
        :titre="String(objet['titre'] ?? '')"
        @change="emit('change')"
      />
    </template>
  </div>
</template>

<style scoped>
.planning-budget { display: grid; gap: 1.1rem; }
@media (max-width: 56.25rem) { .planning-budget { grid-template-columns: minmax(0, 1fr); } }
.deux { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 26rem), 1fr)); gap: 1.1rem; align-items: start; }
.colonne { display: grid; gap: 1.1rem; align-content: start; }
@media (max-width: 56.25rem) { .colonne { grid-template-columns: minmax(0, 1fr); } }
.pied { display: flex; flex-wrap: wrap; align-items: center; gap: 0.8rem; margin-top: 0.6rem; }
.aide { color: var(--texte-secondaire); font-size: 0.9rem; }
.au-dela { color: var(--texte-ecart); font-weight: 600; }
.enregistre { min-height: 1.3rem; margin: 0; font-size: 0.85rem; color: var(--statut-conforme, var(--texte-secondaire)); font-weight: 600; }
.phrases { margin: 0; line-height: 1.6; }
.transverses-en-plus { display: grid; grid-template-columns: auto 1fr; gap: 0.2rem 0.6rem; align-items: start; }
.transverses-en-plus small { grid-column: 2; color: var(--texte-secondaire); }
.charge { display: grid; grid-template-columns: 1fr auto; gap: 0.4rem 1rem; margin: 0; }
.charge dt { color: var(--texte-secondaire); }
.charge dd { margin: 0; text-align: right; font-weight: 700; font-variant-numeric: tabular-nums; }
.lien { font: inherit; font-weight: 700; padding: 0; border: 0; background: none; cursor: pointer; color: inherit; }
.alerte { margin: 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon); background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
</style>
