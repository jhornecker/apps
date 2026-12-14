import {
  CLE_DONNEE, CleElement, ContenuSchema, err, erreursCirculation, FaceCirculation, MAX_ELEMENTS, ok, PAS_EDITEUR, type Circulation, type DonneeMaitre, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { chargerDonnee, exigerArchitecture } from './donnees-maitres-commun.ts'

export type EntreeEnregistrerCirculation = { id: string; face: 'actuel' | 'cible'; revision: number; contenu: ContenuSchema; maitres: readonly string[] }

const arrondi = (v: number): number => Math.round(v / PAS_EDITEUR) * PAS_EDITEUR
const Maitres = z.array(CleElement).max(MAX_ELEMENTS)

/**
 * Boîte centrale rétablie : l'unique boîte `systeme` reprend la clé `donnee` et le nom de la donnée (le serveur les rétablit, il ne refuse pas) ; les flux
 * et les maîtres qui citaient son ancienne clé suivent. Positions arrondies au pas de l'éditeur. Sans boîte `systeme` unique, rien n'est rétabli
 * (`erreursCirculation` refusera).
 */
const normalisee = (contenu: ContenuSchema, maitres: readonly string[], titre: string): { contenu: ContenuSchema; maitres: readonly string[] } => {
  const centres = contenu.elements.filter((e) => e.type === 'systeme')
  const ancienne = centres.length === 1 ? (centres[0]?.cle ?? CLE_DONNEE) : CLE_DONNEE
  const cle = (c: string): string => (c === ancienne ? CLE_DONNEE : c)
  const elements = contenu.elements.map((e) => ({
    ...e, ...(e.type === 'systeme' && centres.length === 1 ? { cle: CLE_DONNEE, nom: titre } : {}),
    x: e.x === null ? null : arrondi(e.x), y: e.y === null ? null : arrondi(e.y),
  }))
  return { contenu: { elements, relations: contenu.relations.map((r) => ({ ...r, de: cle(r.de), vers: cle(r.vers) })) }, maitres: maitres.map(cle) }
}

/** Face lue d'une donnée : l'actuel, ou la cible (absente : révision 0, rien de stocké). */
const faceDe = (donnee: DonneeMaitre, face: 'actuel' | 'cible'): Circulation | null => (face === 'actuel' ? donnee.circulation : donnee.circulationCible)

/**
 * Enregistre le graphe de circulation, face actuelle ou cible (UX-E23, § 3.2) : architecte, extension Architecture. Contenu relu par zod puis par le
 * domaine (`erreursCirculation`), applications vérifiées dans le référentiel (`application_inconnue`), contrôle de version (`conflit_version` avec la
 * révision courante), puis révision + 1. Clés de maîtres : doublons retirés, clé d'une boîte retirée par cette écriture retirée aussi, clé jamais connue refusée
 * (`maitre_inconnu`), boîte centrale refusée (`maitre_sur_donnee`). Rien de changé : aucune écriture.
 */
export const enregistrerCirculation =
  (deps: DepsEcriture) =>
  async (entree: EntreeEnregistrerCirculation): Promise<Result<{ revision: number }, ErreurCommande>> => {
    const acces = autoriser(deps, 'enregistrerCirculation', entree.id)
    if (!acces.ok) return acces
    const extension = exigerArchitecture(deps)
    if (!extension.ok) return extension
    const face = FaceCirculation.safeParse(entree.face)
    if (!face.success) return err(validation('face', 'face_inconnue'))
    if (!Number.isInteger(entree.revision) || entree.revision < 0) return err(validation('revision', 'revision_invalide'))
    const contenu = ContenuSchema.safeParse(entree.contenu)
    if (!contenu.success) return err(validation('contenu', 'source_invalide'))
    const maitres = Maitres.safeParse(entree.maitres)
    if (!maitres.success) return err(validation('maitres', 'maitres_invalides'))
    // Les applications citées existent dans le référentiel (lecture sans verrou : un contrôle de référence, pas un état à protéger).
    for (const e of contenu.data.elements) {
      if (e.application === null) continue
      const a = await deps.depot.lire(e.application)
      if (!a.ok || a.valeur.type !== 'application') return err(validation('contenu', 'application_inconnue'))
    }
    return enEcriture(async () => {
      const lu = await chargerDonnee(deps.depot, entree.id)
      if (!lu.ok) return lu
      const donnee = lu.valeur
      if (donnee.statut !== 'active') return err({ code: 'etat_incompatible', id: donnee.id, statut: donnee.statut })
      const stockee = faceDe(donnee, face.data)
      const courante = stockee?.revision ?? 0
      if (entree.revision !== courante) return err({ code: 'conflit_version', revision: courante, par: donnee.modifiePar })
      const { contenu: graphe, maitres: cochees } = normalisee(contenu.data, maitres.data, donnee.titre)
      // Une boîte retirée par cette écriture emporte sa clé ; une clé qui n'a jamais été cochée sur une boîte du graphe reste une erreur (`maitre_inconnu`).
      const presentes = new Set(graphe.elements.map((e) => e.cle))
      const dejaCochees = new Set(stockee?.maitres ?? [])
      const nettoyees = [...new Set(cochees.filter((m) => presentes.has(m) || !dejaCochees.has(m)))]
      const erreurs = erreursCirculation({ ...graphe, maitres: nettoyees })
      if (erreurs.length > 0) return err(validation(erreurs.some((e) => e.startsWith('maitre_')) ? 'maitres' : 'contenu', erreurs[0] ?? 'source_invalide'))
      const sansChangement = stockee !== null && JSON.stringify({ e: stockee.elements, r: stockee.relations, m: stockee.maitres }) === JSON.stringify({ e: graphe.elements, r: graphe.relations, m: nettoyees })
      if (sansChangement) return ok({ revision: courante })
      const aujourdhui = deps.horloge.aujourdhui()
      const nouvelle: Circulation = {
        elements: graphe.elements, relations: graphe.relations, maitres: nettoyees, revision: courante + 1,
        genese: stockee?.genese ?? { le: aujourdhui, par: acces.valeur.id },
      }
      const candidat = face.data === 'actuel' ? { ...donnee, circulation: nouvelle } : { ...donnee, circulationCible: nouvelle }
      const ecrit = await enregistrer(deps, candidat, acces.valeur.id, noteAction('enregistrerCirculation', { motif: face.data }))
      return ecrit.ok ? ok({ revision: nouvelle.revision }) : ecrit
    })
  }

/** Retire la cible de la circulation (UX-E23, § 3.2) : architecte, extension Architecture. L'actuel n'est pas touché. Sans cible : rien à faire, succès. */
export const retirerCibleCirculation =
  (deps: DepsEcriture) =>
  async (entree: { id: string }): Promise<Result<{ ok: true }, ErreurCommande>> => {
    const acces = autoriser(deps, 'retirerCibleCirculation', entree.id)
    if (!acces.ok) return acces
    const extension = exigerArchitecture(deps)
    if (!extension.ok) return extension
    return enEcriture(async () => {
      const lu = await chargerDonnee(deps.depot, entree.id)
      if (!lu.ok) return lu
      const donnee = lu.valeur
      if (donnee.statut !== 'active') return err({ code: 'etat_incompatible', id: donnee.id, statut: donnee.statut })
      if (donnee.circulationCible === null) return ok({ ok: true as const })
      const ecrit = await enregistrer(deps, { ...donnee, circulationCible: null }, acces.valeur.id, noteAction('retirerCibleCirculation'))
      return ecrit.ok ? ok({ ok: true as const }) : ecrit
    })
  }
