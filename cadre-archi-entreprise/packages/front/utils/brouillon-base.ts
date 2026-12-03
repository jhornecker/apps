import { MATURITES, type MaturiteApi, type VueRoadmapApi, type VueRoadmapEcran } from '~/utils/roadmap'
import { PRIORITES, type PrioriteApi } from '~/utils/priorisation'
import { selectionEnRequete } from '~/utils/scenarios'

/**
 * Base du brouillon de roadmap (UX-E03-F07) : les paramètres de la vue affichée quand on clique sur « Brouillon ». Ils voyagent dans
 * l'adresse (les mêmes paramètres que la roadmap), sont mémorisés par le serveur à l'ouverture, et reprennent la route du retour. Aucune
 * règle ici : de la conversion entre l'écran, l'adresse et l'API.
 */
export type ParametresVueApi = {
  annee: number | null
  exercice: number | null
  composition: string | null
  selection: readonly { portefeuille: string; choix: string }[]
  origine: string | null
  maturite: MaturiteApi | null
  priorite: PrioriteApi | null
  vue: VueRoadmapEcran
  mode: 'planning' | 'capacite'
}

export const PARAMETRES_PAR_DEFAUT: ParametresVueApi = { annee: null, exercice: null, composition: null, selection: [], origine: null, maturite: null, priorite: null, vue: 'simplifiee', mode: 'planning' }

type ReglagesEcran = {
  annee: number | null
  exercice: number | null
  origine: string
  maturite: MaturiteApi | ''
  priorite: PrioriteApi | ''
  vue: VueRoadmapEcran
  mode: 'planning' | 'capacite'
  /** Composition enregistrée affichée (vide : sélection par portefeuille). */
  composition: string
}

/** Paramètres de ce que la roadmap affiche : la sélection est celle que le serveur dit afficher (un choix invalide est déjà remplacé). */
export const parametresBrouillonDepuisVue = (vue: VueRoadmapApi, r: ReglagesEcran): ParametresVueApi => ({
  annee: r.annee ?? vue.fenetre.annee,
  exercice: r.exercice,
  composition: r.composition === '' ? null : r.composition,
  selection: r.composition === '' ? vue.selection.map((s) => ({ portefeuille: s.portefeuille, choix: s.choix })) : [],
  origine: r.origine === '' ? null : r.origine,
  maturite: r.maturite === '' ? null : r.maturite,
  priorite: r.priorite === '' ? null : r.priorite,
  vue: r.vue,
  mode: r.mode,
})

/** Paramètres en adresse (`annee`, `exercice`, `composition` ou `selection`, filtres, `vue`, `mode`) : ceux que la roadmap sait relire. */
export const requeteBrouillon = (p: ParametresVueApi): Record<string, string> => {
  const q: Record<string, string> = {}
  const poser = (cle: string, valeur: string | number | null): void => {
    if (valeur !== null && valeur !== '') q[cle] = String(valeur)
  }
  poser('annee', p.annee)
  poser('exercice', p.exercice)
  poser('composition', p.composition)
  if (p.composition === null) poser('selection', selectionEnRequete(Object.fromEntries(p.selection.map((s) => [s.portefeuille, s.choix]))))
  poser('origine', p.origine)
  poser('maturite', p.maturite)
  poser('priorite', p.priorite)
  if (p.vue !== 'simplifiee') poser('vue', p.vue)
  if (p.mode !== 'planning') poser('mode', p.mode)
  return q
}

const texte = (v: unknown): string => (typeof v === 'string' ? v : '')
const entier = (v: unknown): number | null => (Number.isInteger(Number(texte(v))) && texte(v) !== '' ? Number(texte(v)) : null)

/** Relit les paramètres d'une adresse ; `undefined` si elle n'en porte aucun (le brouillon prend alors les défauts du serveur). */
export const parametresDepuisRequete = (query: Readonly<Record<string, unknown>>): ParametresVueApi | undefined => {
  const cles = ['annee', 'exercice', 'composition', 'selection', 'origine', 'maturite', 'priorite', 'vue', 'mode']
  if (!cles.some((c) => texte(query[c]) !== '')) return undefined
  const maturite = texte(query['maturite'])
  const priorite = texte(query['priorite'])
  const vue = texte(query['vue'])
  const composition = texte(query['composition'])
  return {
    annee: entier(query['annee']), exercice: entier(query['exercice']),
    composition: composition === '' ? null : composition,
    selection: composition !== '' ? [] : texte(query['selection']).split(',').flatMap((x) => { const [p, c] = x.split(':'); return p === undefined || c === undefined || p === '' || c === '' ? [] : [{ portefeuille: p, choix: c }] }),
    origine: texte(query['origine']) === '' ? null : texte(query['origine']),
    maturite: (MATURITES as readonly string[]).includes(maturite) ? (maturite as MaturiteApi) : null,
    priorite: (PRIORITES as readonly string[]).includes(priorite) ? (priorite as PrioriteApi) : null,
    vue: vue === 'dependances' || vue === 'capacitaire' ? vue : 'simplifiee',
    mode: texte(query['mode']) === 'capacite' ? 'capacite' : 'planning',
  }
}

/** Sélection (portefeuille → choix) d'un jeu de paramètres, comme la barre de composition la présente. */
export const choixDeParametres = (p: ParametresVueApi): Record<string, string> => Object.fromEntries(p.selection.map((s) => [s.portefeuille, s.choix]))
