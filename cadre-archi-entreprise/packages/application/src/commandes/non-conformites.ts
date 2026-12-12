import {
  compareDatesIso,
  err,
  ok,
  typeDepuisId,
  verifierTransition,
  type DecisionId,
  type AppId,
  type DateIso,
  type GapId,
  type IniId,
  type Lien,
  type Nc,
  type NcId,
  type RegId,
  type Result,
  type PersonneDesignee,
} from '@cadre/domaine'
import { charger, creer, enEcriture, enregistrer, modifier, preparer, ecrireObjet, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { typeDecisionPermis } from '../extensions.ts'

export type EntreeOuvrirNc = {
  titre: string
  /** Règle violée. */
  regle: RegId
  /** Initiative ou application concernée. */
  concerne: IniId | AppId
  gravite: Nc['gravite']
  source: Nc['source']
  responsable?: PersonneDesignee | undefined
  echeance?: DateIso | undefined
  corps?: string | undefined
}

/** Ouvre une non-conformité, saisie à la main : liens `viole` (règle) et `concerne` (initiative ou application). */
export const ouvrirNc =
  (deps: DepsEcriture) =>
  async (entree: EntreeOuvrirNc): Promise<Result<Nc, ErreurCommande>> => {
    const acces = autoriser(deps, 'ouvrirNc')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    // UX-E16 : une NC du comité naît par `deciderRelease` ou `ouvrirNcComite` (responsable de la production).
    if (entree.source === 'comite_mep') return err(validation('source', 'source_reservee_au_comite'))
    const cible = typeDepuisId(entree.concerne)
    if (cible !== 'initiative' && cible !== 'application') return err(validation('concerne', 'initiative_ou_application_attendue'))
    const ecrit = await creer(
      deps,
      'nc',
      (id) => ({
        id, type: 'nc', statut: 'ouverte', titre: entree.titre, gravite: entree.gravite, source: entree.source,
        responsable: entree.responsable ?? null, echeance: entree.echeance ?? null, corps: entree.corps ?? '',
        liens: [{ type: 'viole', cible: entree.regle }, { type: 'concerne', cible: entree.concerne }],
        creeLe: deps.horloge.aujourdhui(), creePar: auteur,
      }),
      auteur,
    )
    return ecrit.ok ? ok(ecrit.valeur as Nc) : ecrit
  }

export type EntreeAccepterNcParAdr = {
  nc: NcId
  /** ADR (décision de type `adr`) déjà accepté par le décideur. */
  adr: DecisionId
  /** Date de revue de l'écart : obligatoire si l'ADR ne la porte pas encore. */
  dateRevue?: DateIso | undefined
}

/**
 * Accepte une NC au titre d'un ADR accepté : l'ADR porte le lien `accepte` (avec sa date de revue), la NC passe à acceptée.
 * Seul un ADR (type `adr`) peut le faire (`accepte_hors_adr`), et il doit être en rapport avec la NC : il la porte déjà en `accepte`,
 * ou décide pour une initiative qu'elle concerne, ou agit sur la règle qu'elle viole (`adr_sans_rapport_avec_nc`). Réservé au décideur,
 * avec l'extension Architecture (`extension_inactive` sinon).
 */
export const accepterNcParAdr =
  (deps: DepsEcriture) =>
  async (entree: EntreeAccepterNcParAdr): Promise<Result<Nc, ErreurCommande>> => {
    const acces = autoriser(deps, 'accepterNcParAdr', entree.nc)
    if (!acces.ok) return acces
    // L'ADR n'existe qu'avec l'extension Architecture : sans elle, la commande n'existe pas (aucune trace d'un ADR masqué).
    const permis = typeDecisionPermis(deps, 'adr')
    if (!permis.ok) return permis
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const nc = await charger(deps.depot, entree.nc, 'nc')
      if (!nc.ok) return nc
      const adr = await charger(deps.depot, entree.adr, 'decision')
      if (!adr.ok) return adr
      if (adr.valeur.statut !== 'acceptee') return err({ code: 'etat_incompatible', id: adr.valeur.id, statut: adr.valeur.statut })
      if (adr.valeur.typeDecision !== 'adr') return err({ code: 'accepte_hors_adr', decision: adr.valeur.id })
      const passage = verifierTransition('nc', nc.valeur.statut, 'acceptee')
      if (!passage.ok) return passage
      // L'ADR doit être en rapport avec la NC : sinon n'importe quel ADR accepté pourrait éteindre n'importe quelle NC.
      const violees = new Set(nc.valeur.liens.filter((l) => l.type === 'viole').map((l) => l.cible))
      const concernees = new Set(nc.valeur.liens.filter((l) => l.type === 'concerne').map((l) => l.cible))
      const enRapport = adr.valeur.liens.some(
        (l) =>
          (l.type === 'accepte' && l.cible === entree.nc) ||
          (l.type === 'decide_pour' && concernees.has(l.cible)) ||
          (l.type === 'agit_sur' && violees.has(l.cible)),
      )
      if (!enRapport) return err(validation('decision', 'adr_sans_rapport_avec_nc'))
      const existant = adr.valeur.liens.find((l) => l.type === 'accepte' && l.cible === entree.nc)
      const dateRevue = entree.dateRevue ?? (existant?.type === 'accepte' ? existant.dateRevue : undefined)
      if (dateRevue === undefined) return err(validation('dateRevue', 'date_revue_requise'))
      if (compareDatesIso(dateRevue, deps.horloge.aujourdhui()) <= 0) return err(validation('dateRevue', 'date_revue_passee'))
      const autres: Lien[] = adr.valeur.liens.filter((l) => l !== existant)
      // L'ADR est enregistré d'abord : la cohérence de la NC acceptée en dépend.
      const adrPrepare = await preparer(deps, { ...adr.valeur, liens: [...autres, { type: 'accepte', cible: entree.nc, dateRevue }] }, auteur)
      if (!adrPrepare.ok) return adrPrepare
      const ecritAdr = await ecrireObjet(deps, adrPrepare.valeur, auteur)
      if (!ecritAdr.ok) return ecritAdr
      const ecrit = await enregistrer(deps, { ...nc.valeur, statut: 'acceptee' }, auteur)
      return ecrit.ok ? ok(ecrit.valeur as Nc) : ecrit
    })
  }

/** Rattache la NC à un gap de remédiation : lien `remediee_par`, statut en remédiation. */
export const rattacherNcAGap =
  (deps: DepsEcriture) =>
  async (entree: { nc: NcId; gap: GapId }): Promise<Result<Nc, ErreurCommande>> => {
    const acces = autoriser(deps, 'rattacherNcAGap', entree.nc)
    if (!acces.ok) return acces
    const cible = await charger(deps.depot, entree.gap, 'gap')
    if (!cible.ok) return cible
    if (cible.valeur.statut === 'resorbe' || cible.valeur.statut === 'abandonne') return err({ code: 'etat_incompatible', id: cible.valeur.id, statut: cible.valeur.statut })
    const r = await modifier(deps, 'nc', entree.nc, acces.valeur.id, (nc) => {
      const passage = verifierTransition('nc', nc.statut, 'en_remediation')
      if (!passage.ok) return passage
      const autres = nc.liens.filter((l) => !(l.type === 'remediee_par' && l.cible === entree.gap))
      return ok({ ...nc, statut: 'en_remediation', liens: [...autres, { type: 'remediee_par', cible: entree.gap }] })
    })
    return r.ok ? ok(r.valeur as Nc) : r
  }

/** Lève la NC (statut final). */
export const leverNc =
  (deps: DepsEcriture) =>
  async (entree: { nc: NcId }): Promise<Result<Nc, ErreurCommande>> => {
    const acces = autoriser(deps, 'leverNc', entree.nc)
    if (!acces.ok) return acces
    const r = await modifier(deps, 'nc', entree.nc, acces.valeur.id, (nc) => {
      if (nc.statut === 'levee') return err({ code: 'etat_incompatible', id: nc.id, statut: nc.statut })
      // UX-E16 : une NC du comité de mise en production se lève par `leverNcComite` (responsable de la production seul).
      if (nc.source === 'comite_mep') {
        deps.journal.refus({ utilisateur: acces.valeur.id, usecase: 'leverNc', raison: 'role_insuffisant', objet: nc.id })
        return err({ code: 'non_autorise', usecase: 'leverNc' })
      }
      const passage = verifierTransition('nc', nc.statut, 'levee')
      return passage.ok ? ok({ ...nc, statut: 'levee' }) : passage
    })
    return r.ok ? ok(r.valeur as Nc) : r
  }
