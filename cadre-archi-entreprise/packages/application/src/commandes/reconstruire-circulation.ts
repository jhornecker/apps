import {
  CLE_DONNEE, ContenuSchema, err, erreursCirculation, HAUTEUR_BOITE_EDITEUR, LARGEUR_BOITE_EDITEUR, ok, PAS_EDITEUR, type DonneeMaitre, type ElementSchema, type Result,
} from '@cadre/domaine'
import { decoderBase64, PPTX_MAX_OCTETS } from '../schemas/import-fichier.ts'
import { autoriser } from '../securite/autoriser.ts'
import { validation, type ErreurCommande } from './commun.ts'
import { chargerDonnee, exigerArchitecture } from './donnees-maitres-commun.ts'
import { reconstruireSchema, type ResultatReconstruction } from './schemas-import.ts'
import type { DepsSchemas } from './schemas.ts'

export type EntreeReconstruireCirculation = {
  id: string
  /** Fichier en base64 (corps de la route) ; décodé ici, jamais stocké. */
  fichier: string
  diapositive?: number | undefined
  consigne?: string | undefined
}

/** Types de boîte que la lecture d'un schéma C2 peut rendre et que la circulation n'accepte pas, avec celui qui les remplace. */
const TYPE_DE_CIRCULATION: Readonly<Record<string, ElementSchema['type']>> = { base: 'application', composant: 'application', personne: 'externe' }

const seChevauchent = (a: { x: number; y: number }, b: { x: number; y: number }): boolean =>
  Math.abs(a.x - b.x) < LARGEUR_BOITE_EDITEUR && Math.abs(a.y - b.y) < HAUTEUR_BOITE_EDITEUR

/** Premier emplacement libre (au pas de l'éditeur) en balayant la grille de gauche à droite puis de haut en bas. */
const emplacementLibre = (elements: readonly ElementSchema[]): { x: number; y: number } => {
  const occupes = elements.flatMap((e) => (e.x === null || e.y === null ? [] : [{ x: e.x, y: e.y }]))
  const pasX = Math.ceil((LARGEUR_BOITE_EDITEUR + PAS_EDITEUR) / PAS_EDITEUR) * PAS_EDITEUR
  const pasY = Math.ceil((HAUTEUR_BOITE_EDITEUR + PAS_EDITEUR) / PAS_EDITEUR) * PAS_EDITEUR
  for (let y = 0; y <= 20_000; y += pasY) {
    for (let x = 0; x <= 2_000; x += pasX) {
      if (!occupes.some((o) => seChevauchent(o, { x, y }))) return { x, y }
    }
  }
  return { x: 0, y: 0 }
}

/**
 * Proposition de la lecture ramenée à une circulation. La règle est courte : la boîte centrale est la donnée (clé `donnee`, nom = titre de la donnée).
 * Types : `base` et `composant` deviennent `application`, `personne` devient `externe` (la circulation n'en connaît pas d'autres). Une seule boîte `systeme` :
 * elle devient la boîte centrale (clé et nom rétablis, flux et marques suivent). Aucune : la boîte centrale est ajoutée, sans flux, à un emplacement libre.
 * Plusieurs : refus `systeme_unique` (rien n'indique laquelle est la donnée). Une autre boîte qui portait la clé `donnee` est renommée.
 * La marque « maître » ne porte jamais sur la boîte centrale (`maitre_sur_donnee`). Toute incohérence restante (`erreursCirculation`) refuse la proposition.
 */
export const circulationDepuisProposition = (
  proposition: ResultatReconstruction, titre: string,
): Result<ResultatReconstruction, ErreurCommande> => {
  const refus = (detail: string): Result<never, ErreurCommande> => err(validation('sortie', detail))
  const centres = proposition.contenu.elements.filter((e) => e.type === 'systeme')
  if (centres.length > 1) return refus('systeme_unique')
  const ancienne = centres[0]?.cle
  const prises = new Set(proposition.contenu.elements.map((e) => e.cle))
  const renommees = new Map<string, string>()
  if (ancienne === undefined || ancienne !== CLE_DONNEE) {
    if (prises.has(CLE_DONNEE)) {
      let n = 2
      while (prises.has(`${CLE_DONNEE}_${String(n)}`)) n += 1
      renommees.set(CLE_DONNEE, `${CLE_DONNEE}_${String(n)}`)
    }
    if (ancienne !== undefined) renommees.set(ancienne, CLE_DONNEE)
  }
  const cle = (c: string): string => renommees.get(c) ?? c
  const elements: ElementSchema[] = proposition.contenu.elements.map((e) => ({
    ...e, cle: cle(e.cle), type: e.type === 'systeme' ? e.type : (TYPE_DE_CIRCULATION[e.type] ?? e.type),
    ...(e.type === 'systeme' ? { nom: titre, application: null } : {}),
  }))
  if (ancienne === undefined) {
    const { x, y } = emplacementLibre(elements)
    elements.push({ cle: CLE_DONNEE, nom: titre, type: 'systeme', description: '', application: null, technologies: '', x, y })
  }
  const contenu = ContenuSchema.safeParse({ elements, relations: proposition.contenu.relations.map((r) => ({ ...r, de: cle(r.de), vers: cle(r.vers) })) })
  if (!contenu.success) return refus('sortie_assistant_invalide')
  const erreurs = erreursCirculation({ ...contenu.data, maitres: [] })
  if (erreurs.length > 0) return refus(erreurs[0] ?? 'sortie_assistant_invalide')
  const marques = Object.fromEntries(Object.entries(proposition.marques).map(([m, boites]) => [m, [...new Set(boites.map(cle))].filter((c) => c !== CLE_DONNEE)]))
  return ok({ ...proposition, contenu: contenu.data, marques, rapprochees: proposition.rapprochees.map(cle) })
}

/**
 * Refaire le graphe de circulation d'une donnée maître depuis une image ou une diapositive (UX-E23 × UX-E22 lot 5) : architecte, extension Architecture,
 * donnée existante et active. Décode le fichier, appelle le cœur `reconstruireSchema` (niveau C2, objet tracé = la donnée, marque `maitre`) puis ramène la
 * proposition à une circulation (`circulationDepuisProposition`). N'écrit rien : l'écriture reste `enregistrerCirculation`.
 */
export const reconstruireCirculationDepuisFichier =
  (deps: DepsSchemas) =>
  async (entree: EntreeReconstruireCirculation): Promise<Result<ResultatReconstruction, ErreurCommande>> => {
    const acces = autoriser(deps, 'reconstruireCirculationDepuisFichier', entree.id)
    if (!acces.ok) return acces
    const extension = exigerArchitecture(deps)
    if (!extension.ok) return extension
    const lue = await chargerDonnee(deps.depot, entree.id)
    if (!lue.ok) return lue
    const donnee: DonneeMaitre = lue.valeur
    if (donnee.statut !== 'active') return err({ code: 'etat_incompatible', id: donnee.id, statut: donnee.statut })
    // Taille contrôlée avant le décodage : 20 Mo de pptx tiennent en 27 Mo de base64.
    if (entree.fichier.length > Math.ceil((PPTX_MAX_OCTETS * 4) / 3) + 8) return err(validation('fichier', 'fichier_trop_gros'))
    const octets = decoderBase64(entree.fichier)
    if (octets === undefined) return err(validation('fichier', 'fichier_illisible'))
    const r = await reconstruireSchema(deps, {
      auteur: acces.valeur.id, objet: donnee.id, niveau: 'c2', fichier: { octets, diapositive: entree.diapositive }, consigne: entree.consigne, marques: ['maitre'],
    })
    return r.ok ? circulationDepuisProposition(r.valeur, donnee.titre) : r
  }
