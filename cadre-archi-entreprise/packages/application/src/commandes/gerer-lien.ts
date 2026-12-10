import {
  compareDatesIso, err, estModifiable, lienGerable, liensGerablesDansEtat, liensGerablesDuType, ok, typeDepuisId,
  type DecisionId, type IniId, type Lien, type LienGerable, type Objet, type ObjetId, type Result,
} from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { contenuStable, empreinteObjet } from './empreinte.ts'
import { roleSurObjet } from './modifier-objet.ts'
import { charger, enEcriture, enregistrer, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

/** Statuts d'une revue qui accepte encore une inscription (pas de décision déjà prise ni d'ordre du jour figé). */
const REVUE_OUVERTE = 'planifiee'

/**
 * Liens que **cet utilisateur** peut gérer sur **cet objet dans son état actuel** : vide si le rôle, la propriété ou l'état
 * l'interdisent. Pure ; rendue au front par `LireFiche`, et revalidée à l'écriture.
 */
export const liensGerablesPour = (objet: Objet, utilisateur: Utilisateur): readonly LienGerable[] =>
  roleSurObjet(objet, utilisateur) && estModifiable(objet.type, objet.statut) && liensGerablesDansEtat(objet.type, objet.statut)
    ? liensGerablesDuType(objet.type)
    : []

type Base = {
  id: ObjetId
  /** Empreinte lue avec la fiche : si l'objet a changé depuis, l'écriture est refusée (`conflit_modification`). */
  empreinte?: string | undefined
}
/** `ajouter` : le lien complet (si la cible est déjà liée par ce type, ses attributs sont remplacés) ; `retirer` : type et cible suffisent. */
export type EntreeGererLien =
  | (Base & { action: 'ajouter'; lien: Lien })
  | (Base & { action: 'retirer'; lien: Pick<Lien, 'type' | 'cible'> })

/**
 * Ajoute, met à jour ou retire un lien sortant d'un objet, dans la limite de `LIENS_GERABLES` (type de lien, type de cible).
 * Les règles de cohérence du domaine s'appliquent comme pour toute écriture ; sans changement réel, rien n'est écrit.
 */
export const gererLien =
  (deps: DepsEcriture) =>
  async (entree: EntreeGererLien): Promise<Result<Objet, ErreurCommande>> => {
    const acces = autoriser(deps, 'gererLien', entree.id)
    if (!acces.ok) return acces
    const utilisateur = acces.valeur
    const type = typeDepuisId(entree.id)
    if (type === null) return err(validation('id', 'id_invalide'))
    const typeCible = typeDepuisId(entree.lien.cible)
    if (typeCible === null || !lienGerable(type, entree.lien.type, typeCible)) return err(validation('lien.type', 'lien_non_gerable'))

    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, type)
      if (!lu.ok) return lu
      const objet = lu.valeur as Objet
      if (!roleSurObjet(objet, utilisateur)) {
        deps.journal.refus({ utilisateur: utilisateur.id, usecase: 'gererLien', raison: 'role_insuffisant', objet: entree.id })
        return err({ code: 'non_autorise', usecase: 'gererLien' })
      }
      if (!estModifiable(type, objet.statut) || !liensGerablesDansEtat(type, objet.statut)) return err({ code: 'etat_incompatible', id: objet.id, statut: objet.statut })
      if (entree.empreinte !== undefined && entree.empreinte !== empreinteObjet(objet)) return err({ code: 'conflit_modification', id: objet.id })

      const cle = (l: Pick<Lien, 'type' | 'cible'>): string => `${l.type}>${l.cible}`
      const existant = objet.liens.find((l) => cle(l) === cle(entree.lien))
      let liens: readonly Lien[]
      if (entree.action === 'retirer') {
        if (existant === undefined) return err(validation('lien.cible', 'lien_introuvable'))
        // Une issue posée en revue est la trace d'une décision : on ne désinscrit pas.
        if (existant.type === 'inscrit_a' && (existant.issue ?? null) !== null) return err(validation('lien.cible', 'lien_decision_prise'))
        // Comme `desinscrireAdr` : on ne retire une inscription que d'une revue encore ouverte.
        if (existant.type === 'inscrit_a') {
          const revue = await deps.depot.lire(existant.cible)
          if (revue.ok && revue.valeur.statut !== 'planifiee' && revue.valeur.statut !== 'ordre_du_jour_valide') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
        }
        liens = objet.liens.filter((l) => cle(l) !== cle(entree.lien))
      } else {
        if (entree.lien.cible === objet.id) return err(validation('lien.cible', 'lien_vers_soi_meme'))
        // Un lien `modifie` dit ce que l'ADR change : sans valeur, il n'apprend rien (les fichiers antérieurs peuvent n'en pas avoir).
        if (entree.lien.type === 'modifie' && (entree.lien.valeur ?? null) === null) return err(validation('lien.valeur', 'requis'))
        // Une application dit comment elle sert une capacité : sans couverture, le lien n'apprend rien.
        if (entree.lien.type === 'sert' && type === 'application' && (entree.lien.couverture ?? null) === null) return err(validation('lien.couverture', 'requis'))
        if (entree.lien.type === 'inscrit_a') {
          // Comme `inscrireAdrARevue` : seule une décision soumise s'inscrit.
          if (objet.statut !== 'soumise') return err({ code: 'etat_incompatible', id: objet.id, statut: objet.statut })
          const revue = await deps.depot.lire(entree.lien.cible)
          if (!revue.ok) return err({ code: 'objet_introuvable', id: entree.lien.cible })
          if (revue.valeur.statut !== REVUE_OUVERTE) return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
          // L'issue ne se pose que par la décision en revue : jamais par cette commande.
          if ((entree.lien.issue ?? null) !== null) return err(validation('lien.issue', 'champ_non_modifiable'))
        }
        if (entree.lien.type === 'traite') {
          const initiative = await deps.depot.lire(entree.lien.cible)
          if (!initiative.ok) return err({ code: 'objet_introuvable', id: entree.lien.cible })
          if (initiative.valeur.statut === 'cloturee' || initiative.valeur.statut === 'abandonnee') return err({ code: 'etat_incompatible', id: initiative.valeur.id, statut: initiative.valeur.statut })
        }
        // Lien direct initiative → enjeu : un enjeu abandonné ne reçoit plus de lien (RG-IEJ-03), et un enjeu déjà servi par un gap de l'initiative n'est pas doublé (RG-IEJ-04).
        // Seul l'ajout est contrôlé : un lien existant reste (et se relit barré) quand l'enjeu est abandonné ensuite.
        if (entree.lien.type === 'sert' && type === 'initiative' && existant === undefined) {
          const enjeu = await deps.depot.lire(entree.lien.cible)
          if (!enjeu.ok) return err({ code: 'objet_introuvable', id: entree.lien.cible })
          if (enjeu.valeur.statut === 'abandonne') return err(validation('lien.cible', 'enjeu_abandonne'))
          for (const vise of objet.liens.filter((l) => l.type === 'vise')) {
            const gap = await deps.depot.lire(vise.cible as ObjetId)
            if (gap.ok && gap.valeur.statut !== 'abandonne' && gap.valeur.liens.some((l) => l.type === 'sert' && l.cible === entree.lien.cible)) return err(validation('lien.cible', 'deja_servi_via_gap'))
          }
        }
        if (entree.lien.type === 'accepte' && compareDatesIso(entree.lien.dateRevue, deps.horloge.aujourdhui()) <= 0) return err(validation('lien.dateRevue', 'date_revue_passee'))
        if (entree.lien.type === 'accepte') {
          const nc = await deps.depot.lire(entree.lien.cible)
          if (!nc.ok) return err({ code: 'objet_introuvable', id: entree.lien.cible })
          if (nc.valeur.statut === 'levee') return err({ code: 'etat_incompatible', id: nc.valeur.id, statut: nc.valeur.statut })
        }
        // Règle de cohérence côté initiative : un ADR bloquant non tranché ne peut viser une initiative déjà décidée.
        if (entree.lien.type === 'decide_pour' && entree.lien.bloquant && type === 'decision' && ['brouillon', 'soumise'].includes(objet.statut)) {
          const initiative = await deps.depot.lire(entree.lien.cible)
          if (!initiative.ok) return err({ code: 'objet_introuvable', id: entree.lien.cible })
          if (['decidee', 'en_realisation', 'cloturee'].includes(initiative.valeur.statut))
            return err({ code: 'adr_bloquant_non_tranche', initiative: initiative.valeur.id as IniId, adrs: [objet.id as DecisionId] })
        }
        // Un enjeu répond à un seul stratégique : en rattacher un autre change de stratégique (RG-ENJ-02).
        const base = entree.lien.type === 'repond_a' ? objet.liens.filter((l) => l.type !== 'repond_a') : objet.liens
        liens = existant === undefined ? [...base, entree.lien] : objet.liens.map((l) => (cle(l) === cle(entree.lien) ? entree.lien : l))
      }

      const fusion = { ...objet, liens }
      const prepare = await preparer(deps, fusion, utilisateur.id)
      if (!prepare.ok) return prepare
      if (contenuStable(prepare.valeur) === contenuStable(objet)) return ok(objet)
      return enregistrer(deps, fusion, utilisateur.id)
    })
  }
