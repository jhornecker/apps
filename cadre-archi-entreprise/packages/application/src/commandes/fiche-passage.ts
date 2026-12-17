import {
  EntreeAjoutee, EtatPoint, err, figerFiche, initiativeDeRelease, ok, RelIniId, RubriqueMep, InstanceId,
  type Initiative, type Instance, type Passage, type Release, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { chargerReferenceFiche, ficheCalculee, fichemodifiable, modeleMep, peutMarquer, type DepsModeleMep } from '../mep/fiche.ts'
import { charger, ecrireObjet, enEcriture, noteAction, preparer, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// Fiche de passage du comité de mise en production (UX-E37, LLD `docs/lld/seance-mep.md` § 2.6 et 3) : marquer un point, ajouter ou retirer une entrée. Une écriture,
// dans le seul fichier de l'initiative, sous `enEcriture`. Les droits sont ceux de `peutMarquer` (la même fonction sert les gestes de la lecture).

export type DepsFichePassage = DepsEcriture & DepsModeleMep

const FINALS: readonly Initiative['statut'][] = ['cloturee', 'abandonnee']

type Contexte = { ini: Initiative; release: Release; passage: Passage; seance: Instance }
type Droit = (c: Contexte, u: Parameters<typeof peutMarquer>[0]) => boolean

/** Garde commune : rôle de la matrice, séance du comité non close, passage de la release dans cette séance, droit selon l'état de la séance ; `transformer` rend le passage modifié. */
const modifierPassage = async (
  deps: DepsFichePassage, action: Action, entree: { release: string; seance: string }, droit: Droit,
  transformer: (c: Contexte, auteur: string) => Promise<Result<Pick<Passage, 'reponses' | 'ajouts'>, ErreurCommande>>,
): Promise<Result<Initiative, ErreurCommande>> => {
  const acces = autoriser(deps, action, entree.release)
  if (!acces.ok) return acces
  const u = acces.valeur
  const rel = RelIniId.safeParse(entree.release)
  const sea = InstanceId.safeParse(entree.seance)
  if (!rel.success) return err(validation('release', 'id_invalide'))
  if (!sea.success) return err(validation('seance', 'id_invalide'))
  return enEcriture(async () => {
    const seance = await charger(deps.depot, sea.data, 'instance')
    if (!seance.ok) return seance
    if (seance.valeur.typeInstance !== 'comite_mep') return err(validation('seance', 'seance_hors_comite_mep'))
    if (seance.valeur.statut === 'close') return err({ code: 'etat_incompatible', id: seance.valeur.id, statut: seance.valeur.statut })
    const lue = await charger(deps.depot, initiativeDeRelease(rel.data), 'initiative')
    if (!lue.ok) return lue
    const final = refuserSiFinal(lue.valeur, FINALS)
    if (!final.ok) return final
    const release = lue.valeur.releases.find((r) => r.id === rel.data)
    if (release === undefined) return err({ code: 'objet_introuvable', id: rel.data })
    const passage = release.passages.find((p) => p.seance === seance.valeur.id)
    if (passage === undefined) return err(validation('seance', 'release_hors_seance'))
    const c: Contexte = { ini: lue.valeur, release, passage, seance: seance.valeur }
    if (!droit(c, u)) {
      deps.journal.refus({ utilisateur: u.id, usecase: action, raison: 'role_insuffisant', objet: rel.data })
      return err({ code: 'non_autorise', usecase: action })
    }
    if (!fichemodifiable(lue.valeur, passage, seance.valeur)) return err({ code: 'etat_incompatible', id: release.id, statut: seance.valeur.statut })
    const modifie = await transformer(c, u.id)
    if (!modifie.ok) return modifie
    let nouveau: Passage = { ...passage, ...modifie.valeur }
    // Un verdict déjà rendu en séance : la fiche figée suit la modification (le verdict se refait).
    if (passage.figee !== null) {
      const ref = await chargerReferenceFiche(deps)
      nouveau = { ...nouveau, figee: figerFiche(ficheCalculee(ref, lue.valeur, release, nouveau)) }
    }
    const candidat: Initiative = { ...lue.valeur, releases: lue.valeur.releases.map((r) => (r.id === release.id ? { ...r, passages: r.passages.map((p) => (p === passage ? nouveau : p)) } : r)) }
    const prepare = await preparer(deps, candidat, u.id)
    if (!prepare.ok) return prepare
    const ecrit = await ecrireObjet(deps, prepare.valeur, u.id, noteAction(action))
    return ecrit.ok ? ok(ecrit.valeur as Initiative) : ecrit
  })
}

const CLE_POINT = z.string().regex(/^[a-z0-9_]{1,40}(\.[a-z0-9_]{1,40})?$/)

export type EntreeMarquerPointPassage = { release: string; seance: string; point: string; etat: EtatPoint | null; note?: string | undefined }

/**
 * Pose (ou retire, `etat: null`) la réponse d'une personne sur un point de la fiche du passage. `point` : l'id d'un point actif du modèle, ou la clé de ligne
 * `<id>.<document>` d'un point « documents ». La note reste celle de la réponse précédente quand elle n'est pas donnée.
 */
export const marquerPointPassage =
  (deps: DepsFichePassage) =>
  async (entree: EntreeMarquerPointPassage): Promise<Result<Initiative, ErreurCommande>> => {
    const cle = CLE_POINT.safeParse(entree.point)
    if (!cle.success) return err(validation('point', 'valeur_invalide'))
    if (entree.etat !== null && !EtatPoint.safeParse(entree.etat).success) return err(validation('etat', 'valeur_invalide'))
    const note = (entree.note ?? '').trim()
    if (note.length > 200) return err(validation('note', 'trop_long'))
    const modele = await modeleMep(deps)
    const [id, document] = cle.data.split('.')
    const point = modele.points.find((p) => p.id === id && p.actif)
    if (point === undefined) return err(validation('point', 'point_inconnu'))
    if (document !== undefined) {
      const ok2 = point.remplissage.par === 'cadre' && point.remplissage.source === 'documents' && point.remplissage.documents.length > 1 && (point.remplissage.documents as readonly string[]).includes(document)
      if (!ok2) return err(validation('point', 'point_inconnu'))
    }
    const qui = point.remplissage.par === 'manuel' ? point.remplissage.qui : 'cadre'
    return modifierPassage(deps, 'marquerPointPassage', entree, (c, u) => peutMarquer(u, c.ini, c.seance, qui), async (c, auteur) => {
      const autres = c.passage.reponses.filter((r) => r.point !== cle.data)
      if (entree.etat === null) return ok({ reponses: autres, ajouts: c.passage.ajouts })
      const avant = c.passage.reponses.find((r) => r.point === cle.data)
      const reponse = { point: cle.data, etat: entree.etat, note: entree.note === undefined ? (avant?.note ?? '') : note, par: auteur, le: deps.horloge.aujourdhui() }
      return ok({ reponses: [...autres, reponse], ajouts: c.passage.ajouts })
    })
  }

export type EntreeAjouterEntreePassage = { release: string; seance: string; rubrique: RubriqueMep; libelle: string; etat?: EtatPoint | undefined }

/** « + Ajouter une entrée » : une ligne de plus dans la fiche de ce passage seulement (jamais dans le modèle). */
export const ajouterEntreePassage =
  (deps: DepsFichePassage) =>
  async (entree: EntreeAjouterEntreePassage): Promise<Result<Initiative, ErreurCommande>> => {
    const rubrique = RubriqueMep.safeParse(entree.rubrique)
    if (!rubrique.success) return err(validation('rubrique', 'valeur_invalide'))
    const etat = EtatPoint.safeParse(entree.etat ?? 'manque')
    if (!etat.success) return err(validation('etat', 'valeur_invalide'))
    const libelle = entree.libelle.trim()
    if (libelle === '' || libelle.length > 120) return err(validation('libelle', 'valeur_invalide'))
    return modifierPassage(deps, 'ajouterEntreePassage', entree, (c, u) => peutMarquer(u, c.ini, c.seance, null), async (c, auteur) => {
      const numero = Math.max(0, ...c.passage.ajouts.map((a) => Number(a.id.slice(3)))) + 1
      const ajout = EntreeAjoutee.safeParse({ id: `aj_${numero}`, rubrique: rubrique.data, libelle, etat: etat.data, par: auteur, le: deps.horloge.aujourdhui() })
      if (!ajout.success || c.passage.ajouts.length >= 20) return err(validation('ajouts', 'trop_d_entrees'))
      return ok({ reponses: c.passage.reponses, ajouts: [...c.passage.ajouts, ajout.data] })
    })
  }

/** Retire une entrée ajoutée à ce passage. */
export const retirerEntreePassage =
  (deps: DepsFichePassage) =>
  async (entree: { release: string; seance: string; entree: string }): Promise<Result<Initiative, ErreurCommande>> => {
    if (!/^aj_\d{1,3}$/.test(entree.entree)) return err(validation('entree', 'valeur_invalide'))
    return modifierPassage(deps, 'retirerEntreePassage', entree, (c, u) => peutMarquer(u, c.ini, c.seance, null), async (c) => {
      if (!c.passage.ajouts.some((a) => a.id === entree.entree)) return err(validation('entree', 'entree_introuvable'))
      return ok({ reponses: c.passage.reponses, ajouts: c.passage.ajouts.filter((a) => a.id !== entree.entree) })
    })
  }
