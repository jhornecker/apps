<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import InsightsPlanification from '~/components/planification/InsightsPlanification.vue'
import LegendeOrigines from '~/components/planification/LegendeOrigines.vue'
import InterrupteurVue from '~/components/planification/InterrupteurVue.vue'
import CapaciteRoadmap from '~/components/capacite/CapaciteRoadmap.vue'
import VueCapacitaireTrimestre from '~/components/capacite/VueCapacitaireTrimestre.vue'
import BandeauBudget from '~/components/budget/roadmap/BandeauBudget.vue'
import SelecteurExercice from '~/components/budget/roadmap/SelecteurExercice.vue'
import BarreComposition from '~/components/roadmap/BarreComposition.vue'
import CorrespondancesRoadmap from '~/components/roadmap/CorrespondancesRoadmap.vue'
import RoadmapDependances from '~/components/roadmap/RoadmapDependances.vue'
import RoadmapSimplifiee from '~/components/roadmap/RoadmapSimplifiee.vue'
import { lireErreurApi } from '~/utils/actions'
import type { BudgetRoadmapApi } from '~/utils/budget-roadmap'
import type { VueCapacitaireRoadmapApi } from '~/utils/capacitaire'
import type { VueCapacitaireTrimestreApi } from '~/utils/capacite-trimestre'
import { partiesTrimestre, type InsightApi } from '~/utils/planification'
import { estVueRoadmap, MATURITES, teintePortefeuille, type MaturiteApi, type VueRoadmapApi, type VueRoadmapEcran } from '~/utils/roadmap'
import { PRIORITES, type PrioriteApi } from '~/utils/priorisation'
import { selectionEnCorps, selectionEnRequete } from '~/utils/scenarios'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'

/**
 * Roadmap (spec-roadmap › Écran : roadmap), **en lecture seule** : on la compose (un scénario par portefeuille), on la lit, on la fige
 * en cliché. Pour changer une date, on retourne dans la planification du portefeuille. Une seule lecture, `GET /roadmap/vues`, rend
 * toutes les vues (barres, badges, losanges, correspondances, insights) ; l'état de la roadmap est calculé par le serveur et toujours
 * affiché. Aucune règle ici.
 */
const { t, te } = useI18n()
const api = useApi()
const route = useRoute()
const session = useSession()
const { active: extensionActive } = useExtensions()
const { parametrage, charger: chargerParametrage, libelle } = useParametrage()
const capaciteActive = computed(() => extensionActive('capacite'))
/** Bascule Planning / Capacité (UX-E03-F04) : exige les extensions Capacité et Budget ; sinon aucune trace à l'écran. */
const basculeCapacite = computed(() => capaciteActive.value && extensionActive('budget'))
const budgetActif = computed(() => extensionActive('budget'))

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const vue = ref<VueRoadmapApi | undefined>(undefined)
const choix = ref<Record<string, string>>({})
const annee = ref<number | null>(null)
const origine = ref('')
const maturite = ref<MaturiteApi | ''>('')
const priorite = ref<PrioriteApi | ''>('')
const erreur = ref('')
const info = ref('')
const occupe = ref(false)
const cliche = ref(false)
const motif = ref('')
const demandee = route.query['vue']
const vueEcran = ref<VueRoadmapEcran>(estVueRoadmap(demandee, capaciteActive.value && !basculeCapacite.value) ? demandee : 'simplifiee')
const mode = ref<'planning' | 'capacite'>(route.query['mode'] === 'capacite' ? 'capacite' : 'planning')
const modeCapacite = computed(() => mode.value === 'capacite' && basculeCapacite.value)
/** Avec la bascule, la vue capacitaire au trimestre remplace l'ancienne vue « Capacitaire » (même extension, vue plus riche). */
const enCapacitaire = computed(() => vueEcran.value === 'capacitaire' && capaciteActive.value && !basculeCapacite.value)
const masquerFiltres = computed(() => enCapacitaire.value || modeCapacite.value)
const MODES: readonly string[] = ['planning', 'capacite']
const choisirMode = (m: string): void => { mode.value = m === 'capacite' ? 'capacite' : 'planning' }
const toutes = ref(false)
const teinte = (code: string): number => teintePortefeuille((vue.value?.bandes ?? []).map((b) => b.portefeuille), code)
const composition = ref(typeof route.query['composition'] === 'string' ? route.query['composition'] : '')

const libelleTrimestre = (q: string): string => t('planification.trimestre', { trimestre: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
const dire = (e: unknown): void => {
  const err = lireErreurApi(e)
  erreur.value = te(`erreur.${err.code}`) ? t(`erreur.${err.code}`, { champ: err.chemin ?? '' }) : t('erreur.generique')
}

const requete = (): string => {
  const p = new URLSearchParams()
  if (composition.value === '') {
    const s = selectionEnRequete(choix.value)
    if (s !== '') p.set('selection', s)
  } else p.set('composition', composition.value)
  if (annee.value !== null) p.set('annee', String(annee.value))
  if (origine.value !== '') p.set('origine', origine.value)
  if (maturite.value !== '') p.set('maturite', maturite.value)
  if (priorite.value !== '') p.set('priorite', priorite.value)
  const q = p.toString()
  return q === '' ? 'roadmap/vues' : `roadmap/vues?${q}`
}

/** Vue capacitaire (extension Capacité) : la même composition et la même année que la roadmap affichée ; lue seulement quand la vue est ouverte. */
const capacitaire = ref<VueCapacitaireRoadmapApi | undefined>(undefined)
const erreurCapacitaire = ref(false)
let sequenceCapacitaire = 0
const chargerCapacitaire = async (): Promise<void> => {
  if (!enCapacitaire.value || vue.value === undefined) return
  const mien = ++sequenceCapacitaire
  const p = new URLSearchParams()
  if (composition.value === '') {
    const s = selectionEnRequete(choix.value)
    if (s !== '') p.set('selection', s)
  } else p.set('composition', composition.value)
  p.set('annee', String(vue.value.fenetre.annee))
  try {
    const c = await api.lire<VueCapacitaireRoadmapApi>(`capacitaire/roadmap?${p.toString()}`)
    if (mien !== sequenceCapacitaire) return
    capacitaire.value = c
    erreurCapacitaire.value = false
  } catch {
    if (mien === sequenceCapacitaire) erreurCapacitaire.value = true
  }
}
/** Vue capacitaire au trimestre : la même composition et la même année que la roadmap affichée ; lue seulement quand le mode Capacité est ouvert. */
const trimestre = ref<VueCapacitaireTrimestreApi | undefined>(undefined)
const etatTrimestre = ref<'chargement' | 'erreur' | 'pret'>('chargement')
let sequenceTrimestre = 0
const chargerTrimestre = async (): Promise<void> => {
  if (!modeCapacite.value || vue.value === undefined) return
  const mien = ++sequenceTrimestre
  etatTrimestre.value = 'chargement'
  const p = new URLSearchParams()
  if (composition.value === '') {
    const s = selectionEnRequete(choix.value)
    if (s !== '') p.set('selection', s)
  } else p.set('composition', composition.value)
  p.set('annee', String(vue.value.fenetre.annee))
  try {
    const c = await api.lire<VueCapacitaireTrimestreApi>(`capacite/vue-trimestre?${p.toString()}`)
    if (mien !== sequenceTrimestre) return
    trimestre.value = c
    etatTrimestre.value = 'pret'
  } catch {
    if (mien === sequenceTrimestre) etatTrimestre.value = 'erreur'
  }
}
watch(modeCapacite, () => { void chargerTrimestre() })

watch([vueEcran, capaciteActive, basculeCapacite], () => {
  if (vueEcran.value === 'capacitaire' && (!capaciteActive.value || basculeCapacite.value)) vueEcran.value = 'simplifiee'
  else void chargerCapacitaire()
})

/**
 * Budget de la roadmap (extension Budget, UX-E03-F03) : la même composition et la même année que la roadmap affichée, pour l'exercice
 * choisi ; lu seulement quand l'extension est active. Sans elle, aucune requête ni trace à l'écran.
 */
const budget = ref<BudgetRoadmapApi | undefined>(undefined)
const exercice = ref<number | null>(null)
const erreurBudget = ref(false)
let sequenceBudget = 0
const chargerBudget = async (): Promise<void> => {
  if (!budgetActif.value || vue.value === undefined) {
    budget.value = undefined
    return
  }
  const mien = ++sequenceBudget
  const p = new URLSearchParams()
  if (composition.value === '') {
    const s = selectionEnRequete(choix.value)
    if (s !== '') p.set('selection', s)
  } else p.set('composition', composition.value)
  p.set('annee', String(vue.value.fenetre.annee))
  if (exercice.value !== null) p.set('exercice', String(exercice.value))
  try {
    const b = await api.lire<BudgetRoadmapApi>(`budget/roadmap?${p.toString()}`)
    if (mien !== sequenceBudget) return
    budget.value = b
    exercice.value = b.exercice
    erreurBudget.value = false
  } catch {
    if (mien === sequenceBudget) erreurBudget.value = true
  }
}
const choisirExercice = (e: number): void => {
  exercice.value = e
  void chargerBudget()
}

const charger = async (): Promise<void> => {
  try {
    const v = await api.lire<VueRoadmapApi>(requete())
    vue.value = v
    // Le serveur dit ce qui est affiché : la sélection explicite part de là (un choix invalide est déjà remplacé par le défaut).
    choix.value = Object.fromEntries(v.selection.map((s) => [s.portefeuille, s.choix]))
    annee.value ??= v.fenetre.annee
    etat.value = 'pret'
    void chargerCapacitaire()
    void chargerTrimestre()
    void chargerBudget()
  } catch {
    etat.value = 'erreur'
  }
}

onMounted(async () => {
  try {
    await chargerParametrage()
  } catch {
    // Le paramétrage manquant ne bloque pas : les codes s'affichent tels quels.
  }
  const s = route.query['selection']
  if (typeof s === 'string' && s !== '') {
    choix.value = Object.fromEntries(s.split(',').flatMap((x) => { const [p, c] = x.split(':'); return p === undefined || c === undefined ? [] : [[p, c] as const] }))
  }
  const o = route.query['origine']
  if (typeof o === 'string') origine.value = o
  const m = route.query['maturite']
  if (typeof m === 'string' && (MATURITES as readonly string[]).includes(m)) maturite.value = m as MaturiteApi
  const pr = route.query['priorite']
  if (typeof pr === 'string' && (PRIORITES as readonly string[]).includes(pr)) priorite.value = pr as PrioriteApi
  await charger()
})

const memoriserUrl = (): void => {
  try {
    const u = new URL(globalThis.window.location.href)
    for (const [cle, valeur] of [['vue', vueEcran.value], ['mode', modeCapacite.value ? 'capacite' : ''], ['selection', composition.value === '' ? selectionEnRequete(choix.value) : ''], ['composition', composition.value], ['origine', origine.value], ['maturite', maturite.value], ['priorite', priorite.value]] as const) {
      if (valeur === '') u.searchParams.delete(cle)
      else u.searchParams.set(cle, valeur)
    }
    globalThis.window.history.replaceState(globalThis.window.history.state, '', u)
  } catch {
    // Pas d'historique (rendu serveur, test) : l'écran reste valable sans l'URL.
  }
}
watch([vueEcran, vue, modeCapacite], memoriserUrl)

const choisir = (portefeuille: string, valeur: string): void => {
  composition.value = ''
  choix.value = { ...choix.value, [portefeuille]: valeur }
  void charger()
}
watch([annee, origine, maturite, priorite], () => {
  const v = vue.value
  // Seul un changement de ce que l'utilisateur voit relance la lecture (la première lecture fixe l'année sans la relancer).
  if (etat.value === 'pret' && v !== undefined && (annee.value !== v.fenetre.annee || origine.value !== (v.filtres.origine ?? '') || maturite.value !== (v.filtres.maturite ?? '') || priorite.value !== (v.filtres.priorite ?? ''))) void charger()
})

const comparer = async (): Promise<void> => {
  await navigateTo('/scenarios?onglet=composition')
}
const figer = async (): Promise<void> => {
  if (occupe.value || motif.value.trim() === '' || vue.value === undefined) return
  occupe.value = true
  erreur.value = ''
  try {
    const cree = await api.ecrire<{ id: string }>('commandes/creerCliche', 'POST', { motif: motif.value.trim(), selection: selectionEnCorps(Object.fromEntries(vue.value.selection.map((s) => [s.portefeuille, s.choix]))) })
    info.value = t('roadmap.actions.cliche_fait', { id: cree.id })
    cliche.value = false
    motif.value = ''
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
}

/**
 * Export pptx (F04) : la même lecture que l'écran (sélection affichée, année, filtres) rendue par le service ; le fichier revient dans la
 * réponse et se télécharge. Rien n'est écrit ni stocké ; l'état de la roadmap figure sur chaque diapositive (RG-SCN-03).
 */
const exporter = async (): Promise<void> => {
  if (occupe.value || vue.value === undefined) return
  occupe.value = true
  erreur.value = ''
  info.value = ''
  try {
    const corps: Record<string, unknown> = { selection: selectionEnCorps(Object.fromEntries(vue.value.selection.map((s) => [s.portefeuille, s.choix]))), annee: vue.value.fenetre.annee }
    if (origine.value !== '') corps['origine'] = origine.value
    if (maturite.value !== '') corps['maturite'] = maturite.value
    if (priorite.value !== '') corps['priorite'] = priorite.value
    const f = await api.ecrire<{ nom: string; type: string; contenuBase64: string }>('commandes/exporterRoadmap', 'POST', corps)
    declencherTelechargement(f.nom, f.type, octetsDepuisBase64(f.contenuBase64))
    info.value = t('roadmap.actions.export_fait', { nom: f.nom })
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
}

const peutFiger = computed(() => session.aRole('architecte'))
const origines = computed(() => parametrage.value.origines)
const libelleOrigine = (code: string): string => (te(`code.origine.${code}`) ? t(`code.origine.${code}`) : code)
const alertesChoix = computed(() => (vue.value?.bandes ?? []).filter((b) => b.alerte !== null).map((b) => t('roadmap.composition.choix_invalide', { portefeuille: libelle(b.portefeuille) })))
const horsFenetre = computed(() => (vue.value?.bandes ?? []).reduce((s, b) => s + b.horsFenetre, 0))
const filtre = computed(() => vue.value !== undefined && (vue.value.filtres.origine !== null || vue.value.filtres.maturite !== null || vue.value.filtres.priorite !== null))
const insights = computed(() => {
  if (vue.value === undefined) return { bandeau: [], lecture: [] }
  if (vueEcran.value === 'dependances') return vue.value.insights.dependances
  return vue.value.insights.simplifiee
})
/** La phrase « X est au centre » se lit sous la matrice des flux, pas dans la lecture. */
const phraseCentre = computed<InsightApi | null>(() => vue.value?.insights.dependances.lecture.find((i) => i.code === 'flux_centre') ?? null)
const lecture = computed(() => (vueEcran.value === 'dependances' ? insights.value.lecture.filter((i) => i.code !== 'flux_centre') : insights.value.lecture))
const titreLecture = computed(() => t(vueEcran.value === 'dependances' ? 'roadmap.lecture.dependances' : 'roadmap.lecture.titre'))
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur'"
    @reessayer="() => { etat = 'chargement'; void charger() }"
  />
  <div
    v-else-if="vue"
    class="page"
  >
    <div class="entete">
      <div class="groupe">
        <InterrupteurVue
          v-if="basculeCapacite"
          :model-value="modeCapacite ? 'capacite' : 'planning'"
          :choix="MODES"
          :etiquette="t('capacite.trimestre.mode.etiquette')"
          prefixe="capacite.trimestre.mode"
          @update:model-value="choisirMode"
        />
        <label class="champ">
          <span class="sr-only">{{ t('roadmap.annee') }}</span>
          <select
            v-model="annee"
            class="selecteur"
          >
            <option
              v-for="a in vue.fenetre.annees"
              :key="a"
              :value="a"
            >{{ t('roadmap.annee_valeur', { debut: a, fin: a + 1 }) }}</option>
          </select>
        </label>
        <label
          v-if="!masquerFiltres"
          class="champ"
        >
          <span class="sr-only">{{ t('roadmap.filtres.origine') }}</span>
          <select
            v-model="origine"
            class="selecteur"
          >
            <option value="">{{ t('roadmap.filtres.origine_toutes') }}</option>
            <option
              v-for="o in origines"
              :key="o"
              :value="o"
            >{{ t('roadmap.filtres.origine_une', { origine: libelleOrigine(o) }) }}</option>
          </select>
        </label>
        <label
          v-if="!masquerFiltres"
          class="champ"
        >
          <span class="sr-only">{{ t('roadmap.filtres.maturite') }}</span>
          <select
            v-model="maturite"
            class="selecteur"
          >
            <option value="">{{ t('roadmap.filtres.maturite_toutes') }}</option>
            <option
              v-for="m in MATURITES"
              :key="m"
              :value="m"
            >{{ t('roadmap.filtres.maturite_une', { maturite: t(`roadmap.maturite.${m}`) }) }}</option>
          </select>
        </label>
        <label
          v-if="!masquerFiltres"
          class="champ"
        >
          <span class="sr-only">{{ t('roadmap.filtres.priorite') }}</span>
          <select
            v-model="priorite"
            class="selecteur"
          >
            <option value="">{{ t('roadmap.filtres.priorite_toutes') }}</option>
            <option
              v-for="pr in PRIORITES"
              :key="pr"
              :value="pr"
            >{{ t('roadmap.filtres.priorite_une', { priorite: t(`priorisation.court.${pr}`) }) }}</option>
          </select>
        </label>
      </div>
      <div class="groupe actions">
        <button
          type="button"
          class="bouton"
          @click="comparer"
        >
          {{ t('roadmap.actions.comparer') }}
        </button>
        <NuxtLink
          to="/roadmap-brouillon"
          class="bouton"
        >
          {{ t('roadmap.actions.brouillon') }}
        </NuxtLink>
        <button
          v-if="peutFiger"
          type="button"
          class="bouton"
          :disabled="occupe"
          @click="cliche = true"
        >
          {{ t('roadmap.actions.figer') }}
        </button>
        <button
          type="button"
          class="bouton principal"
          :disabled="occupe"
          @click="exporter"
        >
          {{ occupe ? t('roadmap.actions.export_en_cours') : t('roadmap.actions.exporter') }}
        </button>
      </div>
    </div>
    <form
      v-if="cliche"
      class="dialogue"
      @submit.prevent="figer"
    >
      <label>
        {{ t('roadmap.actions.motif') }}
        <input
          v-model="motif"
          type="text"
          maxlength="500"
          required
        >
      </label>
      <button
        type="submit"
        class="bouton"
        :disabled="occupe"
      >
        {{ t('roadmap.actions.valider') }}
      </button>
      <button
        type="button"
        class="bouton"
        @click="cliche = false"
      >
        {{ t('roadmap.actions.annuler') }}
      </button>
    </form>
    <p
      v-if="info"
      class="note"
      role="status"
    >
      {{ info }}
    </p>
    <p
      v-if="erreur"
      class="alerte"
      role="alert"
    >
      {{ erreur }}
    </p>
    <BarreComposition
      v-model:vue="vueEcran"
      :capacite="capaciteActive && !basculeCapacite"
      :choix="vue.choix"
      :selection="choix"
      :etat="vue.etat"
      :composition="vue.composition"
      :libelle-portefeuille="libelle"
      @choisir="choisir"
    />
    <p
      v-for="a in alertesChoix"
      :key="a"
      class="note"
      role="status"
    >
      {{ a }}
    </p>
    <VueCapacitaireTrimestre
      v-if="modeCapacite"
      :etat="etatTrimestre"
      :vue="trimestre"
      :libelle-trimestre="libelleTrimestre"
      :libelle-portefeuille="libelle"
      @reessayer="chargerTrimestre"
    />
    <template v-else-if="enCapacitaire">
      <p
        v-if="erreurCapacitaire"
        class="alerte"
        role="alert"
      >
        {{ t('capacite.roadmap.erreur') }}
      </p>
      <Chargement v-else-if="!capacitaire" />
      <CapaciteRoadmap
        v-else
        :vue="capacitaire"
        :libelle-trimestre="libelleTrimestre"
        :libelle-portefeuille="libelle"
      />
    </template>
    <template v-else>
      <p
        v-if="budgetActif && erreurBudget"
        class="alerte"
        role="alert"
      >
        {{ t('budget.roadmap.erreur') }}
      </p>
      <template v-if="budgetActif && budget">
        <div class="ligne-exercice">
          <SelecteurExercice
            :exercices="budget.exercices"
            :model-value="budget.exercice"
            @update:model-value="choisirExercice"
          />
        </div>
        <BandeauBudget :budget="budget" />
      </template>
      <InsightsPlanification
        :insights="insights.bandeau"
        :libelle-trimestre="libelleTrimestre"
        :libelle-portefeuille="libelle"
      />
      <Carte>
        <div
          v-if="vueEcran === 'simplifiee'"
          class="legendes"
        >
          <LegendeOrigines
            :origines="origines"
            :note="t('roadmap.legende.pointille')"
          />
          <ul class="reperes">
            <li><span class="badge-legende">{{ t('roadmap.glyphe.nontenu') }}</span> {{ t('roadmap.legende.nontenu') }}</li>
            <li><span class="badge-legende">{{ t('roadmap.glyphe.adherence') }}</span> {{ t('roadmap.legende.adherence') }}</li>
            <li><span class="losange porte-a plein" /> {{ t('roadmap.legende.porte', { porte: 'A' }) }}</li>
            <li><span class="losange porte-b plein" /> {{ t('roadmap.legende.porte', { porte: 'B' }) }}</li>
            <li><span class="losange neutre plein" /> {{ t('roadmap.legende.porte_franchie') }}</li>
            <li><span class="losange neutre vide" /> {{ t('roadmap.legende.porte_prevue') }}</li>
            <li><span class="trait-ici" /> {{ t('roadmap.legende.ici') }}</li>
          </ul>
        </div>
        <div
          v-else
          class="legende-metro"
        >
          <ul class="portefeuilles">
            <li
              v-for="b in vue.bandes"
              :key="b.portefeuille"
            >
              <span
                class="trait"
                :class="`portefeuille--${teinte(b.portefeuille)}`"
                aria-hidden="true"
              />{{ libelle(b.portefeuille) }}
            </li>
            <li><span class="trait rouge" />{{ t('roadmap.metro.non_tenue') }}</li>
            <li><span class="trait vert" />{{ t('roadmap.metro.tenue') }}</li>
            <li><span class="cercle" />{{ t('roadmap.metro.tenable') }}</li>
          </ul>
          <p
            v-if="vue.masquees > 0 || toutes"
            class="masquees"
          >
            {{ t('roadmap.metro.masquees', { n: vue.masquees }, vue.masquees) }} ·
            <button
              type="button"
              class="lien"
              :aria-pressed="toutes"
              @click="toutes = !toutes"
            >
              {{ toutes ? t('roadmap.metro.masquer') : t('roadmap.metro.afficher') }}
            </button>
          </p>
        </div>
        <div class="defile">
          <RoadmapSimplifiee
            v-if="vueEcran === 'simplifiee'"
            :budget="budgetActif ? budget : undefined"
            :vue="vue"
            :origines="origines"
            :libelle-trimestre="libelleTrimestre"
            :libelle-portefeuille="libelle"
          />
          <RoadmapDependances
            v-else
            :vue="vue"
            :toutes="toutes"
            :libelle-trimestre="libelleTrimestre"
            :libelle-portefeuille="libelle"
          />
        </div>
        <p
          v-if="horsFenetre > 0"
          class="note"
        >
          {{ t('roadmap.bande.hors_fenetre', { n: horsFenetre }) }}
        </p>
        <p
          v-if="filtre"
          class="note"
          role="status"
        >
          {{ t('roadmap.filtres.affichees', { affichees: vue.affichees, total: vue.total }, vue.affichees) }}
        </p>
      </Carte>
      <CorrespondancesRoadmap
        v-if="vueEcran === 'dependances'"
        :vue="vue"
        :libelle-portefeuille="libelle"
        :libelle-trimestre="libelleTrimestre"
        :phrase-centre="phraseCentre"
      />
      <InsightsPlanification
        :insights="lecture"
        :titre="titreLecture"
        :libelle-trimestre="libelleTrimestre"
        :libelle-portefeuille="libelle"
      />
    </template>
  </div>
</template>

<style scoped>
.page { display: grid; gap: 1rem; }
.entete { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.75rem 2rem; }
/* Deux groupes : ce que l'on regarde (année, filtres) et ce que l'on en fait (actions). */
.groupe { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.groupe.actions { margin-left: auto; }
.defile { overflow-x: auto; }
.ligne-exercice { display: flex; justify-content: flex-end; }
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.alerte { margin: 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon); color: var(--texte); background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
.dialogue { padding: 0.9rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: end; }
.dialogue label { display: grid; gap: 0.25rem; flex: 1 1 18rem; }
.dialogue input { font: inherit; padding: 0.45rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.legende-metro { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.4rem 1.25rem; font-size: 0.875rem; }
.portefeuilles { display: flex; flex-wrap: wrap; gap: 0.25rem 1.1rem; list-style: none; margin: 0; padding: 0; }
.portefeuilles li { display: inline-flex; align-items: center; gap: 0.4rem; }
.trait { --p: var(--portefeuille-0); display: inline-block; width: 1.4rem; height: 0.35rem; border-radius: 999px; background: var(--p); }
.trait.portefeuille--1 { --p: var(--portefeuille-1); }
.trait.portefeuille--2 { --p: var(--portefeuille-2); }
.trait.portefeuille--3 { --p: var(--portefeuille-3); }
.trait.portefeuille--4 { --p: var(--portefeuille-4); }
.trait.portefeuille--5 { --p: var(--portefeuille-5); }
.trait.portefeuille--6 { --p: var(--portefeuille-6); }
.trait.rouge { background: var(--statut-ecart); }
.trait.vert { background: repeating-linear-gradient(to right, var(--statut-conforme) 0, var(--statut-conforme) 0.3rem, transparent 0.3rem, transparent 0.45rem); }
.cercle { display: inline-block; width: 0.8rem; height: 0.8rem; border-radius: 50%; border: 2px dotted var(--statut-ecart); }
.masquees { margin: 0; color: var(--texte-secondaire); }
.legendes { display: grid; gap: 0.6rem; padding-bottom: 1rem; margin-bottom: 1rem; border-bottom: 1px solid var(--bordure); }
.legendes :deep(.legende) { padding: 0; margin: 0; border-bottom: 0; }
.legende-metro { padding-bottom: 1rem; margin-bottom: 1rem; border-bottom: 1px solid var(--bordure); }
.reperes { display: flex; flex-wrap: wrap; gap: 0.25rem 1.2rem; list-style: none; margin: 0; padding: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.reperes li { display: inline-flex; align-items: center; gap: 0.35rem; }
.badge-legende { color: var(--statut-ecart); }
.losange { --pc: var(--texte); display: inline-block; width: 0.6rem; height: 0.6rem; transform: rotate(45deg); border: 1.5px solid var(--pc); }
.losange.porte-a { --pc: var(--couleur-accent); }
.losange.porte-b { --pc: var(--statut-derogation); }
.losange.plein { background: var(--pc); }
.losange.vide { background: var(--surface); }
.trait-ici { display: inline-block; height: 0.9rem; border-left: 1px dashed var(--statut-ecart); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
