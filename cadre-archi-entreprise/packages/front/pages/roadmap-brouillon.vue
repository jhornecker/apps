<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import CapaciteRoadmap from '~/components/capacite/CapaciteRoadmap.vue'
import BarreComposition from '~/components/roadmap/BarreComposition.vue'
import BudgetCapaciteBrouillon from '~/components/roadmap/BudgetCapaciteBrouillon.vue'
import FiltresRoadmap from '~/components/roadmap/FiltresRoadmap.vue'
import RoadmapBrouillon from '~/components/roadmap/RoadmapBrouillon.vue'
import { lireErreurApi } from '~/utils/actions'
import { choixDeParametres, PARAMETRES_PAR_DEFAUT, parametresDepuisRequete, requeteBrouillon, type ParametresVueApi } from '~/utils/brouillon-base'
import type { VueCapacitaireRoadmapApi } from '~/utils/capacitaire'
import type { MaturiteApi, VueRoadmapApi, VueRoadmapEcran } from '~/utils/roadmap'
import type { PrioriteApi } from '~/utils/priorisation'
import { selectionEnRequete } from '~/utils/scenarios'
import { type BudgetCapaciteBrouillonApi } from '~/utils/budget-brouillon'
import { partiesTrimestre } from '~/utils/planification'
import { ecartDePeriodes, type BrouillonApi, type ImpactBrouillonApi, type PeriodeApi, type PlanValidationApi, type PostitApi, type VueBrouillonApi } from '~/utils/brouillon-roadmap'

/**
 * Roadmap en brouillon (UX-E02) : un seul brouillon à la fois, enregistré à chaque geste par le serveur (écarts, journal, post-it). Cette
 * page présente et envoie les gestes ; le calcul des périodes, de l'impact sur les dépendances et de la validation est côté serveur.
 */
const { t, te, locale } = useI18n()
const route = useRoute()
const api = useApi()
const { aRole } = useSession()
const architecte = computed(() => aRole('architecte'))
const { active: extensionActive } = useExtensions()
const { parametrage, charger: chargerParametrage, libelle } = useParametrage()
const budgetActif = computed(() => extensionActive('budget'))
const capaciteActive = computed(() => extensionActive('capacite'))
/** Bascule Planning / Capacité : mêmes conditions que la roadmap (extensions Capacité et Budget). */
const basculeCapacite = computed(() => capaciteActive.value && extensionActive('budget'))

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const brouillon = ref<BrouillonApi | null>(null)
const vue = ref<VueBrouillonApi>(null)
const impact = ref<ImpactBrouillonApi>(null)
const erreur = ref('')
const info = ref('')
const occupe = ref(false)
const nom = ref('')
const notes = ref(true)
const dialogue = ref<'' | 'jeter' | 'reinitialiser' | 'valider' | 'scenario'>('')
const plan = ref<PlanValidationApi | null>(null)
const postitOuvert = ref<string | null>(null)
const texte = ref('')
const initiativeDuPostit = ref<string | null>(null)

// --- Paramètres de la vue (UX-E03-F07) : mêmes sélecteurs que la roadmap ; la base d'origine ne bouge jamais ---
const origines = computed(() => parametrage.value.origines)
const annee = ref<number | null>(null)
const origine = ref('')
const maturite = ref<MaturiteApi | ''>('')
const priorite = ref<PrioriteApi | ''>('')
const exercice = ref<number | null>(null)
const vueEcran = ref<VueRoadmapEcran>('simplifiee')
const mode = ref<'planning' | 'capacite'>('planning')
const selecteurs = ref<VueRoadmapApi | undefined>(undefined)
const capacitaire = ref<VueCapacitaireRoadmapApi | undefined>(undefined)
const erreurCapacitaire = ref(false)
/** Changement de composition ou de scénario en attente de confirmation (les gestes seraient perdus). */
const enAttente = ref<Partial<ParametresVueApi> | null>(null)
const modeCapacite = computed(() => mode.value === 'capacite' && basculeCapacite.value)
const enCapacitaire = computed(() => vueEcran.value === 'capacitaire' && capaciteActive.value && !basculeCapacite.value)
const masquerFiltres = computed(() => enCapacitaire.value || modeCapacite.value)
/** Base proposée à l'ouverture : les paramètres de la roadmap d'où l'on vient (adresse), sinon rien (défauts du serveur). */
const baseProposee = computed(() => parametresDepuisRequete(route.query))
const baseFigee = computed<ParametresVueApi>(() => brouillon.value?.base ?? baseProposee.value ?? PARAMETRES_PAR_DEFAUT)
const parametres = computed<ParametresVueApi>(() => brouillon.value?.parametres ?? baseFigee.value)
const lienRoadmap = computed(() => ({ path: '/roadmap', query: requeteBrouillon(baseFigee.value) }))
const choixCourants = computed<Record<string, string>>(() => {
  const dePar = choixDeParametres(parametres.value)
  return Object.keys(dePar).length > 0 ? dePar : Object.fromEntries((selecteurs.value?.selection ?? []).map((x) => [x.portefeuille, x.choix]))
})
const libelleChoix = (c: string): string => (c === 'souhaite' ? t('roadmap.composition.souhaite') : c)
/** « Base : roadmap Digital 2027, scénario SCN-DIG-B, au 3 décembre » : ce que la roadmap affichait à l'ouverture. */
const libelleBase = computed(() => {
  const b = baseFigee.value
  const selection = b.composition !== null ? t('brouillon.base.composition', { id: b.composition }) : b.selection.map((x) => `${libelle(x.portefeuille)} : ${libelleChoix(x.choix)}`).join(', ')
  const date = brouillon.value === null ? '' : new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long' }).format(new Date(brouillon.value.creeLe))
  return t('brouillon.base.libelle', { annee: b.annee === null ? t('brouillon.base.annee_courante') : t('roadmap.annee_valeur', { debut: b.annee, fin: b.annee + 1 }), selection: selection === '' ? t('brouillon.base.par_defaut') : selection, date })
})
const initialiserReglages = (): void => {
  const p = parametres.value
  annee.value = p.annee
  exercice.value = p.exercice
  origine.value = p.origine ?? ''
  maturite.value = p.maturite ?? ''
  priorite.value = p.priorite ?? ''
  vueEcran.value = p.vue
  mode.value = p.mode
}
const requeteSelection = (p: ParametresVueApi, avecFiltres: boolean): URLSearchParams => {
  const q = new URLSearchParams()
  if (p.composition !== null) q.set('composition', p.composition)
  else if (p.selection.length > 0) q.set('selection', selectionEnRequete(choixDeParametres(p)))
  if (annee.value !== null) q.set('annee', String(annee.value))
  if (avecFiltres) {
    if (origine.value !== '') q.set('origine', origine.value)
    if (maturite.value !== '') q.set('maturite', maturite.value)
    if (priorite.value !== '') q.set('priorite', priorite.value)
  }
  return q
}

const dire = (e: unknown): void => {
  const err = lireErreurApi(e)
  const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
  erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
}

/**
 * Budget et capacité du brouillon (extension Budget, UX-E03-F05) : relus après chaque geste, le serveur les recalcule sur les placements du
 * brouillon. Sans l'extension, aucune requête ni trace à l'écran. Un échec n'empêche pas d'éditer la roadmap.
 */
const budgetBrouillon = ref<BudgetCapaciteBrouillonApi | undefined>(undefined)
const etatBudget = ref<'chargement' | 'erreur' | 'pret'>('chargement')
let sequenceBudget = 0
const chargerBudget = async (): Promise<void> => {
  if (!budgetActif.value) return
  const mien = ++sequenceBudget
  try {
    const q = new URLSearchParams()
    if (annee.value !== null) q.set('annee', String(annee.value))
    if (exercice.value !== null) q.set('exercice', String(exercice.value))
    const b = await api.lire<BudgetCapaciteBrouillonApi>(q.size === 0 ? 'budget/roadmap/brouillon' : `budget/roadmap/brouillon?${q.toString()}`)
    if (mien !== sequenceBudget) return
    budgetBrouillon.value = b
    etatBudget.value = 'pret'
  } catch {
    if (mien === sequenceBudget) etatBudget.value = 'erreur'
  }
}
const libelleTrimestre = (q: string): string => t('planification.trimestre', { trimestre: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })

/** Sélecteurs de la roadmap (scénarios offerts, états, années) pour la composition courante du brouillon : le serveur dit, l'écran affiche. */
const chargerSelecteurs = async (): Promise<void> => {
  try {
    const q = requeteSelection(parametres.value, false)
    selecteurs.value = await api.lire<VueRoadmapApi>(q.size === 0 ? 'roadmap/vues' : `roadmap/vues?${q.toString()}`)
    annee.value ??= selecteurs.value.fenetre.annee
  } catch {
    selecteurs.value = undefined
  }
}
/** Ancienne vue capacitaire (extension Capacité seule) : la composition courante du brouillon, sans les gestes. */
const chargerCapacitaire = async (): Promise<void> => {
  if (!enCapacitaire.value) return
  try {
    const q = requeteSelection(parametres.value, false)
    capacitaire.value = await api.lire<VueCapacitaireRoadmapApi>(q.size === 0 ? 'capacitaire/roadmap' : `capacitaire/roadmap?${q.toString()}`)
    erreurCapacitaire.value = false
  } catch {
    erreurCapacitaire.value = true
  }
}
/** Réglages déjà appliqués à la lecture : un réglage que le serveur vient de fixer (année par défaut) ne relance pas de lecture. */
const cleReglages = (): string => [annee.value, origine.value, maturite.value, priorite.value, exercice.value].join('|')
let appliques = ''
const lireLignes = async (): Promise<void> => {
  appliques = cleReglages()
  const q = new URLSearchParams()
  if (origine.value !== '') q.set('origine', origine.value)
  if (maturite.value !== '') q.set('maturite', maturite.value)
  if (priorite.value !== '') q.set('priorite', priorite.value)
  vue.value = await api.lire<VueBrouillonApi>(q.size === 0 ? 'roadmap/brouillon/vue' : `roadmap/brouillon/vue?${q.toString()}`)
}
const rafraichir = async (): Promise<void> => {
  await chargerSelecteurs()
  await lireLignes()
  impact.value = await api.lire<ImpactBrouillonApi>('roadmap/brouillon/impact')
  await Promise.all([chargerBudget(), chargerCapacitaire()])
}

const charger = async (): Promise<void> => {
  try {
    await chargerParametrage()
    brouillon.value = await api.lire<BrouillonApi | null>('roadmap/brouillon')
    initialiserReglages()
    if (brouillon.value !== null) await rafraichir()
    else await chargerSelecteurs()
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}

/** Envoie une commande du brouillon ; la réponse est le brouillon à jour, les lignes et l'impact sont relus. */
const commande = async (nomCommande: string, corps: Record<string, unknown> = {}): Promise<boolean> => {
  if (occupe.value) return false
  occupe.value = true
  erreur.value = ''
  info.value = ''
  try {
    brouillon.value = await api.ecrire<BrouillonApi>(`commandes/${nomCommande}`, 'POST', corps)
    await rafraichir()
    return true
  } catch (e) {
    dire(e)
    return false
  } finally {
    occupe.value = false
  }
}

const ouvrir = async (): Promise<void> => {
  if (nom.value.trim() === '') {
    erreur.value = t('edition.erreur.requis')
    return
  }
  const corps: Record<string, unknown> = { nom: nom.value.trim() }
  if (baseProposee.value !== undefined) corps['base'] = baseProposee.value
  if (await commande('creerBrouillonRoadmap', corps)) {
    nom.value = ''
    initialiserReglages()
    await rafraichir()
  }
}

/**
 * Change la composition ou un scénario du brouillon (la base d'origine ne bouge pas). Les gestes ne survivent pas à un autre scénario :
 * le serveur le refuse (`gestes_perdus`) tant que l'architecte n'a pas confirmé.
 */
const changerParametres = async (parametresVoulus: Partial<ParametresVueApi>, confirmer = false): Promise<void> => {
  if (!architecte.value || occupe.value) return
  occupe.value = true
  erreur.value = ''
  try {
    brouillon.value = await api.ecrire<BrouillonApi>('commandes/modifierParametresBrouillon', 'POST', confirmer ? { parametres: parametresVoulus, confirmer: true } : { parametres: parametresVoulus })
    enAttente.value = null
    dialogue.value = ''
    await rafraichir()
  } catch (e) {
    if (lireErreurApi(e).detail === 'gestes_perdus') {
      enAttente.value = parametresVoulus
      dialogue.value = 'scenario'
    } else dire(e)
  } finally {
    occupe.value = false
  }
}
const choisirScenario = (portefeuille: string, valeur: string): void => {
  const courants = { ...choixCourants.value, [portefeuille]: valeur }
  void changerParametres({ composition: null, selection: Object.entries(courants).map(([p, c]) => ({ portefeuille: p, choix: c })) })
}
const confirmerScenario = (): void => {
  if (enAttente.value !== null) void changerParametres(enAttente.value, true)
}
const choisirMode = (m: 'planning' | 'capacite'): void => { mode.value = m }
watch([annee, origine, maturite, priorite, exercice], () => {
  if (brouillon.value === null || etat.value !== 'pret' || cleReglages() === appliques) return
  void lireLignes().then(chargerBudget).then(chargerCapacitaire)
})
watch(vueEcran, () => { void chargerCapacitaire() })

const geste = (g: { initiative: string; debut: string; fin: string }): Promise<boolean> => commande('modifierEcartBrouillon', g)
const annulee = (g: { initiative: string; annulee: boolean }): Promise<boolean> => commande('modifierEcartBrouillon', g)
const annuler = (): Promise<boolean> => commande('annulerGesteBrouillon')
const retablir = (): Promise<boolean> => commande('retablirGesteBrouillon')

const peutAnnuler = computed(() => (brouillon.value?.curseur ?? 0) > 0)
const peutRetablir = computed(() => brouillon.value !== null && brouillon.value.curseur < brouillon.value.journal.length)

const raccourci = (e: KeyboardEvent): void => {
  if (!architecte.value || !(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return
  const cible = e.target
  if (cible instanceof HTMLTextAreaElement || cible instanceof HTMLInputElement) return
  e.preventDefault()
  void (e.shiftKey ? retablir() : annuler())
}

const jeter = async (): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  try {
    await api.ecrire('commandes/jeterBrouillonRoadmap', 'POST', {})
    brouillon.value = null
    vue.value = null
    impact.value = null
    dialogue.value = ''
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
}
const reinitialiser = async (): Promise<void> => {
  if (await commande('reinitialiserBrouillon')) dialogue.value = ''
}

const ouvrirValidation = async (): Promise<void> => {
  erreur.value = ''
  try {
    plan.value = await api.lire<PlanValidationApi>('roadmap/brouillon/validation')
    dialogue.value = 'valider'
  } catch (e) {
    dire(e)
  }
}
const valider = async (): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  try {
    const r = await api.ecrire<{ scenarios: string[]; abandonnees: string[] }>('commandes/validerBrouillonRoadmap', 'POST', { confirmer: true })
    info.value = t('brouillon.validation.fait', { scenarios: r.scenarios.length, abandons: r.abandonnees.length })
    brouillon.value = null
    vue.value = null
    impact.value = null
    dialogue.value = ''
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
}

// --- Post-it ---
const postitsRoadmap = computed(() => (brouillon.value?.postits ?? []).filter((p) => p.initiative === null))
const postitsDe = (initiative: string): readonly PostitApi[] => (brouillon.value?.postits ?? []).filter((p) => p.initiative === initiative)
const poser = async (): Promise<void> => {
  if (texte.value.trim() === '') return
  const corps: Record<string, unknown> = { texte: texte.value.trim() }
  if (initiativeDuPostit.value !== null) corps['initiative'] = initiativeDuPostit.value
  else {
    corps['x'] = 20
    corps['y'] = 20
  }
  if (await commande('poserPostit', corps)) {
    texte.value = ''
    postitOuvert.value = null
  }
}
const supprimerPostit = (id: string): Promise<boolean> => commande('supprimerPostit', { id })
const ouvrirNote = (initiative: string | null): void => {
  initiativeDuPostit.value = initiative
  postitOuvert.value = initiative ?? ''
}
const fermerNote = (): void => {
  postitOuvert.value = null
}

/** Déplace un post-it de roadmap : la position est enregistrée dans le brouillon. */
let deplacement: { id: string; x0: number; y0: number; x: number; y: number } | null = null
const prendre = (e: PointerEvent, p: PostitApi): void => {
  if (!architecte.value) return
  deplacement = { id: p.id, x0: e.clientX, y0: e.clientY, x: p.x ?? 0, y: p.y ?? 0 }
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
const lacher = (e: PointerEvent): void => {
  const d = deplacement
  deplacement = null
  if (d === null) return
  const x = Math.max(0, Math.round(d.x + e.clientX - d.x0))
  const y = Math.max(0, Math.round(d.y + e.clientY - d.y0))
  if (x !== d.x || y !== d.y) void commande('modifierPostit', { id: d.id, x, y })
}
const posePostit = (el: unknown, p: PostitApi): void => {
  if (!(el instanceof HTMLElement)) return
  el.style.setProperty('--px', `${String(p.x ?? 0)}px`)
  el.style.setProperty('--py', `${String(p.y ?? 0)}px`)
}

const decrireEcart = (v: PeriodeApi, b: PeriodeApi): string => {
  const e = ecartDePeriodes(v, b)
  return [e.decalage === 0 ? '' : t('brouillon.modifie.ecart_decale', { n: signe(e.decalage) }), e.duree === 0 ? '' : t('brouillon.modifie.ecart_duree', { n: signe(e.duree) })].filter((x) => x !== '').join(', ')
}
const signe = (n: number): string => (n > 0 ? `+${String(n)}` : String(n))
const modifiees = computed(() => (vue.value?.lignes ?? []).filter((l) => l.modifiee))

onMounted(() => {
  globalThis.window.addEventListener('keydown', raccourci)
  void charger()
})
onBeforeUnmount(() => {
  globalThis.window.removeEventListener('keydown', raccourci)
})
definirEcran({ titre: t('brouillon.titre') })
</script>

<template>
  <div class="page-brouillon">
    <Carte :titre="t('brouillon.titre')">
      <p class="aide">
        {{ t('brouillon.intro') }}
      </p>
      <Chargement v-if="etat === 'chargement'" />
      <Erreur
        v-else-if="etat === 'erreur'"
        :texte="t('brouillon.chargement_erreur')"
        @reessayer="charger"
      />
      <template v-else>
        <p
          v-if="erreur !== ''"
          role="alert"
          class="alerte"
        >
          {{ erreur }}
        </p>
        <p
          v-if="info !== ''"
          role="status"
          class="info"
        >
          {{ info }}
          <NuxtLink to="/scenarios">
            {{ t('brouillon.validation.voir_scenarios') }}
          </NuxtLink>
        </p>

        <section
          v-if="brouillon === null"
          class="aucun"
        >
          <h2>{{ t('brouillon.aucun.titre') }}</h2>
          <p>{{ t('brouillon.aucun.texte') }}</p>
          <p
            v-if="baseProposee !== undefined"
            class="base"
            data-testid="base-proposee"
          >
            {{ libelleBase }}
          </p>
          <form
            v-if="architecte"
            class="ouverture"
            @submit.prevent="ouvrir"
          >
            <label>{{ t('brouillon.aucun.nom') }}
              <input
                v-model="nom"
                type="text"
                maxlength="200"
                :placeholder="t('brouillon.aucun.exemple_nom')"
              ></label>
            <button
              type="submit"
              class="primaire"
              :disabled="occupe"
            >
              {{ t('brouillon.aucun.ouvrir') }}
            </button>
          </form>
          <p v-else>
            {{ t('brouillon.aucun.lecture_seule') }}
          </p>
        </section>

        <template v-else>
          <div
            class="barre-actions"
            role="toolbar"
            :aria-label="t('brouillon.barre.aria')"
          >
            <strong>{{ brouillon.nom }}</strong>
            <span class="enregistre">{{ t('brouillon.barre.enregistre', { nom: brouillon.creePar, version: brouillon.version }) }}</span>
            <template v-if="architecte">
              <button
                type="button"
                :disabled="!peutAnnuler || occupe"
                @click="annuler"
              >
                {{ t('brouillon.barre.annuler') }}
              </button>
              <button
                type="button"
                :disabled="!peutRetablir || occupe"
                @click="retablir"
              >
                {{ t('brouillon.barre.retablir') }}
              </button>
              <button
                type="button"
                :disabled="brouillon.ecarts.length === 0"
                @click="dialogue = 'reinitialiser'"
              >
                {{ t('brouillon.barre.reinitialiser') }}
              </button>
              <button
                type="button"
                @click="ouvrirNote(null)"
              >
                {{ t('brouillon.barre.poser_note') }}
              </button>
            </template>
            <label class="notes"><input
              v-model="notes"
              type="checkbox"
            > {{ t('brouillon.barre.notes') }}</label>
            <NuxtLink to="/adherences?brouillon=1">
              {{ t('brouillon.barre.adherences') }}
            </NuxtLink>
            <template v-if="architecte">
              <button
                type="button"
                class="primaire"
                @click="ouvrirValidation"
              >
                {{ t('brouillon.barre.valider') }}
              </button>
              <button
                type="button"
                class="lien"
                @click="dialogue = 'jeter'"
              >
                {{ t('brouillon.barre.jeter') }}
              </button>
            </template>
          </div>

          <p
            class="base"
            data-testid="base-brouillon"
          >
            {{ libelleBase }}
            <NuxtLink
              :to="lienRoadmap"
              data-testid="retour-roadmap"
            >
              {{ t('brouillon.base.retour') }}
            </NuxtLink>
          </p>
          <div class="entete-brouillon">
            <FiltresRoadmap
              v-model:annee="annee"
              v-model:origine="origine"
              v-model:maturite="maturite"
              v-model:priorite="priorite"
              :bascule="basculeCapacite"
              :mode-capacite="modeCapacite"
              :annees="selecteurs?.fenetre.annees ?? (annee === null ? [] : [annee])"
              :origines="origines"
              :masquer-filtres="masquerFiltres"
              @mode="choisirMode"
            />
          </div>
          <BarreComposition
            v-if="selecteurs !== undefined"
            v-model:vue="vueEcran"
            :capacite="capaciteActive && !basculeCapacite"
            :choix="selecteurs.choix"
            :selection="choixCourants"
            :etat="selecteurs.etat"
            :composition="selecteurs.composition"
            :libelle-portefeuille="libelle"
            :lecture-seule="!architecte"
            @choisir="choisirScenario"
          />

          <section
            v-if="dialogue === 'scenario'"
            class="dialogue"
            role="alertdialog"
            :aria-label="t('brouillon.scenario.titre')"
          >
            <h2>{{ t('brouillon.scenario.titre') }}</h2>
            <p>{{ t('brouillon.scenario.texte') }}</p>
            <button
              type="button"
              class="danger"
              :disabled="occupe"
              @click="confirmerScenario"
            >
              {{ t('brouillon.scenario.confirmer') }}
            </button>
            <button
              type="button"
              @click="dialogue = ''; enAttente = null"
            >
              {{ t('brouillon.scenario.annuler') }}
            </button>
          </section>
          <section
            v-if="dialogue === 'jeter'"
            class="dialogue"
            role="alertdialog"
            :aria-label="t('brouillon.jeter.titre')"
          >
            <h2>{{ t('brouillon.jeter.titre') }}</h2>
            <p>{{ t('brouillon.jeter.texte') }}</p>
            <button
              type="button"
              class="danger"
              :disabled="occupe"
              @click="jeter"
            >
              {{ t('brouillon.jeter.confirmer') }}
            </button>
            <button
              type="button"
              @click="dialogue = ''"
            >
              {{ t('brouillon.jeter.annuler') }}
            </button>
          </section>
          <section
            v-if="dialogue === 'reinitialiser'"
            class="dialogue"
            role="alertdialog"
            :aria-label="t('brouillon.reinitialiser.titre')"
          >
            <h2>{{ t('brouillon.reinitialiser.titre') }}</h2>
            <p>{{ t('brouillon.reinitialiser.texte') }}</p>
            <button
              type="button"
              class="primaire"
              :disabled="occupe"
              @click="reinitialiser"
            >
              {{ t('brouillon.reinitialiser.confirmer') }}
            </button>
            <button
              type="button"
              @click="dialogue = ''"
            >
              {{ t('brouillon.reinitialiser.annuler') }}
            </button>
          </section>
          <section
            v-if="dialogue === 'valider' && plan !== null"
            class="dialogue"
            role="dialog"
            :aria-label="t('brouillon.validation.titre')"
          >
            <h2>{{ t('brouillon.validation.titre') }}</h2>
            <p
              v-if="plan.roadmapChangee"
              role="alert"
              class="alerte"
            >
              {{ t('brouillon.validation.changee') }}
            </p>
            <p v-if="plan.scenarios.length === 0 && plan.abandons.length === 0">
              {{ t('brouillon.validation.rien') }}
            </p>
            <template v-else>
              <p>{{ t('brouillon.validation.recap_scenarios', { n: plan.scenarios.length }) }}</p>
              <ul>
                <li
                  v-for="s in plan.scenarios"
                  :key="s.portefeuille"
                >
                  {{ t('brouillon.validation.scenario_ligne', { portefeuille: s.portefeuille, n: s.placements.length }) }}
                </li>
              </ul>
              <p>{{ t('brouillon.validation.recap_abandons', { n: plan.abandons.length }) }}</p>
              <ul>
                <li
                  v-for="a in plan.abandons"
                  :key="a.initiative"
                >
                  <IdLink
                    :id="a.initiative"
                    :titre="a.titre"
                  />
                </li>
              </ul>
              <p v-if="plan.dejaFinales.length > 0">
                {{ t('brouillon.validation.deja_finales', { n: plan.dejaFinales.length }) }}
              </p>
              <p>{{ t('brouillon.validation.recap_non_tenues', { n: plan.dependancesNonTenues }) }}</p>
            </template>
            <button
              type="button"
              class="primaire"
              :disabled="occupe || (plan.scenarios.length === 0 && plan.abandons.length === 0)"
              @click="valider"
            >
              {{ t('brouillon.validation.confirmer') }}
            </button>
            <button
              type="button"
              @click="dialogue = ''"
            >
              {{ t('brouillon.validation.annuler') }}
            </button>
          </section>

          <section
            v-if="postitOuvert !== null && architecte"
            class="postit-saisie"
            :aria-label="t('brouillon.postit.titre')"
            @keydown.esc="fermerNote"
          >
            <label>{{ t('brouillon.postit.texte') }}
              <textarea
                v-model="texte"
                maxlength="2000"
                rows="3"
              />
            </label>
            <button
              type="button"
              class="primaire"
              :disabled="occupe || texte.trim() === ''"
              @click="poser"
            >
              {{ t('brouillon.postit.poser') }}
            </button>
            <button
              type="button"
              @click="fermerNote"
            >
              {{ t('brouillon.postit.fermer') }}
            </button>
          </section>

          <p
            v-if="erreurCapacitaire && enCapacitaire"
            class="alerte"
            role="alert"
          >
            {{ t('capacite.roadmap.erreur') }}
          </p>
          <CapaciteRoadmap
            v-else-if="enCapacitaire && capacitaire !== undefined"
            :vue="capacitaire"
            :libelle-trimestre="libelleTrimestre"
            :libelle-portefeuille="libelle"
          />
          <Chargement v-else-if="enCapacitaire" />
          <div
            v-else-if="!modeCapacite"
            class="plan"
          >
            <div
              v-if="notes && postitsRoadmap.length > 0"
              class="postits-roadmap"
            >
              <div
                v-for="p in postitsRoadmap"
                :key="p.id"
                :ref="(el) => posePostit(el, p)"
                class="postit"
                @pointerdown="prendre($event, p)"
                @pointerup="lacher"
              >
                <p class="texte-postit">
                  {{ p.texte }}
                </p>
                <small>{{ t('brouillon.postit.auteur', { auteur: p.auteur, date: p.date.slice(0, 10) }) }}</small>
                <button
                  v-if="architecte"
                  type="button"
                  class="lien"
                  @pointerdown.stop
                  @click="supprimerPostit(p.id)"
                >
                  {{ t('brouillon.postit.supprimer') }}
                </button>
              </div>
            </div>
            <RoadmapBrouillon
              :lignes="vue?.lignes ?? []"
              :modifiable="architecte"
              :notes="notes"
              @geste="geste"
              @annulee="annulee"
              @note="ouvrirNote"
            />
          </div>

          <section
            v-if="notes && !modeCapacite && !enCapacitaire"
            class="postits-initiatives"
          >
            <template
              v-for="l in vue?.lignes ?? []"
              :key="l.initiative"
            >
              <div
                v-for="p in postitsDe(l.initiative)"
                :key="p.id"
                class="postit statique"
              >
                <strong>{{ l.initiative }}</strong>
                <p class="texte-postit">
                  {{ p.texte }}
                </p>
                <small>{{ t('brouillon.postit.auteur', { auteur: p.auteur, date: p.date.slice(0, 10) }) }}</small>
                <button
                  v-if="architecte"
                  type="button"
                  class="lien"
                  @click="supprimerPostit(p.id)"
                >
                  {{ t('brouillon.postit.supprimer') }}
                </button>
              </div>
            </template>
          </section>
        </template>
      </template>
    </Carte>

    <BudgetCapaciteBrouillon
      v-if="brouillon !== null && budgetActif && !enCapacitaire"
      :etat="etatBudget"
      :donnees="budgetBrouillon"
      :libelle-trimestre="libelleTrimestre"
      :libelle-portefeuille="libelle"
      @reessayer="chargerBudget"
    />

    <Carte
      v-if="brouillon !== null && !modeCapacite && !enCapacitaire"
      :titre="t('brouillon.modifie.titre', { n: modifiees.length })"
    >
      <p
        v-if="modifiees.length === 0"
        class="aide"
      >
        {{ t('brouillon.modifie.aucun') }}
      </p>
      <ul
        v-else
        class="modifiees"
      >
        <li
          v-for="l in modifiees"
          :key="l.initiative"
        >
          <IdLink
            :id="l.initiative"
            :titre="l.titre"
          />
          <span v-if="l.annulee">{{ t('brouillon.modifie.ecart_annulee') }}</span>
          <span v-else-if="l.vigueur !== null && l.brouillon !== null">{{ decrireEcart(l.vigueur, l.brouillon) }}</span>
          <button
            v-if="architecte"
            type="button"
            class="lien"
            @click="commande('retirerEcartBrouillon', { initiative: l.initiative })"
          >
            {{ t('brouillon.modifie.annuler') }}
          </button>
        </li>
      </ul>
    </Carte>

    <Carte
      v-if="impact !== null && !modeCapacite && !enCapacitaire"
      :titre="t('brouillon.impact.titre')"
    >
      <p>{{ t('brouillon.impact.non_tenues', { n: impact.dependancesNonTenues.brouillon, ecart: signe(impact.dependancesNonTenues.ecart) }) }}</p>
      <p>{{ t('brouillon.impact.adherences', { n: impact.adherencesProposees.brouillon, ecart: signe(impact.adherencesProposees.ecart) }) }}</p>
      <p
        v-if="impact.nouvelles.length + impact.resolues.length + impact.caduques.length + impact.adherencesNouvelles.length + impact.adherencesResolues.length === 0"
        class="aide"
      >
        {{ t('brouillon.impact.rien') }}
      </p>
      <template v-if="impact.nouvelles.length > 0">
        <h3>{{ t('brouillon.impact.nouvelles') }}</h3>
        <ul>
          <li
            v-for="d in impact.nouvelles"
            :key="d.id"
            class="nouveau"
          >
            {{ t('brouillon.impact.dependance', { a: d.a, aTitre: d.aTitre, b: d.b, bTitre: d.bTitre }) }}
          </li>
        </ul>
      </template>
      <template v-if="impact.resolues.length > 0">
        <h3>{{ t('brouillon.impact.resolues') }}</h3>
        <ul>
          <li
            v-for="d in impact.resolues"
            :key="d.id"
            class="resolu"
          >
            {{ t('brouillon.impact.dependance', { a: d.a, aTitre: d.aTitre, b: d.b, bTitre: d.bTitre }) }}
          </li>
        </ul>
      </template>
      <template v-if="impact.caduques.length > 0">
        <h3>{{ t('brouillon.impact.caduques') }}</h3>
        <ul>
          <li
            v-for="d in impact.caduques"
            :key="d.id"
          >
            {{ t('brouillon.impact.dependance_courte', { a: d.a, b: d.b }) }}
          </li>
        </ul>
      </template>
      <template v-if="impact.adherencesNouvelles.length > 0">
        <h3>{{ t('brouillon.impact.adherences_nouvelles') }}</h3>
        <ul>
          <li
            v-for="a in impact.adherencesNouvelles"
            :key="`${a.a}|${a.b}`"
            class="nouveau"
          >
            {{ t('brouillon.impact.paire', { a: a.a, aTitre: a.aTitre, b: a.b, bTitre: a.bTitre }) }}
          </li>
        </ul>
      </template>
      <template v-if="impact.adherencesResolues.length > 0">
        <h3>{{ t('brouillon.impact.adherences_resolues') }}</h3>
        <ul>
          <li
            v-for="a in impact.adherencesResolues"
            :key="`${a.a}|${a.b}`"
            class="resolu"
          >
            {{ t('brouillon.impact.paire', { a: a.a, aTitre: a.aTitre, b: a.b, bTitre: a.bTitre }) }}
          </li>
        </ul>
      </template>
      <NuxtLink to="/adherences?brouillon=1">
        {{ t('brouillon.impact.voir_matrice') }}
      </NuxtLink>
    </Carte>
  </div>
</template>

<style scoped>
.page-brouillon { display: grid; gap: 1rem; }
.aide { color: var(--texte-secondaire); }
.base { margin: 0; padding: 0.5rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; align-items: center; }
.entete-brouillon { display: flex; flex-wrap: wrap; gap: 0.6rem; margin: 0.5rem 0; }
.alerte { color: var(--rouge-texte, var(--texte)); background: var(--rouge-fond, transparent); padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); }
.barre-actions { display: flex; flex-wrap: wrap; gap: 0.6rem 0.9rem; align-items: center; padding: 0.5rem 0; }
.enregistre { color: var(--texte-secondaire); font-size: 0.8125rem; }
.ouverture { display: flex; gap: 0.75rem; align-items: end; flex-wrap: wrap; }
.dialogue, .postit-saisie { border: 1px solid var(--bordure-forte); border-radius: var(--rayon-petit); padding: 0.75rem 1rem; margin: 0.5rem 0; display: grid; gap: 0.5rem; justify-items: start; }
.postit-saisie textarea { width: min(36rem, 100%); }
.plan { position: relative; min-height: 6rem; }
.postits-roadmap { position: absolute; inset: 0; pointer-events: none; z-index: 2; }
.postit { position: absolute; left: var(--px, 0); top: var(--py, 0); width: 12rem; background: var(--post-it-fond); color: var(--post-it-texte); border: 1px solid var(--post-it-bord); padding: 0.5rem 0.6rem; box-shadow: 2px 3px 6px color-mix(in srgb, var(--texte) 25%, transparent); cursor: grab; pointer-events: auto; touch-action: none; }
.postit.statique { position: static; width: auto; cursor: default; }
.texte-postit { margin: 0.2rem 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.postits-initiatives { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 0.75rem; }
.modifiees { list-style: none; padding: 0; display: grid; gap: 0.4rem; }
.modifiees li { display: flex; gap: 0.75rem; align-items: center; flex-wrap: wrap; }
.nouveau::before { content: '● '; color: var(--post-it-bord); }
.resolu::before { content: '✓ '; color: var(--vert-texte, var(--texte)); }
</style>
