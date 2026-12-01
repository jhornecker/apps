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
} from '@cadre/domaine'
import { charger, creer, enEcriture, enregistrer, modifier, preparer, ecrireObjet, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { autoriser } from '../securite/autoriser.ts'

export type EntreeOuvrirNc = {
  titre: string
  /** Règle violée. */
  regle: RegId
  /** Initiative ou application concernée. */
  concerne: IniId | AppId
  gravite: Nc['gravite']
  source: Nc['source']
  responsable?: string | undefined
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

export type EntreeAccepterNcParDerogation = {
  nc: NcId
  /** ADR de dérogation, déjà accepté par le décideur. */
  adr: DecisionId
  /** Date de revue de la dérogation : obligatoire si l'ADR ne la porte pas encore. */
  dateRevue?: DateIso | undefined
}

/**
 * Accepte une NC au titre d'un ADR de dérogation accepté : l'ADR porte le lien `accepte` (avec sa date de revue), la NC
 * passe à acceptée. Réservé au décideur.
 */
export const accepterNcParDerogation =
  (deps: DepsEcriture) =>
  async (entree: EntreeAccepterNcParDerogation): Promise<Result<Nc, ErreurCommande>> => {
    const acces = autoriser(deps, 'accepterNcParDerogation', entree.nc)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    return enEcriture(async () => {
      const nc = await charger(deps.depot, entree.nc, 'nc')
      if (!nc.ok) return nc
      const adr = await charger(deps.depot, entree.adr, 'decision')
      if (!adr.ok) return adr
      if (adr.valeur.statut !== 'acceptee') return err({ code: 'etat_incompatible', id: adr.valeur.id, statut: adr.valeur.statut })
      const passage = verifierTransition('nc', nc.valeur.statut, 'acceptee')
      if (!passage.ok) return passage
      // Une dérogation ne vaut que pour la règle qu'elle déroge : l'ADR doit agir sur la règle violée par la NC.
      const violees = new Set(nc.valeur.liens.filter((l) => l.type === 'viole').map((l) => l.cible))
      if (!adr.valeur.liens.some((l) => l.type === 'agit_sur' && l.action === 'deroge' && violees.has(l.cible))) {
        return err(validation('decision', 'adr_ne_deroge_pas_a_la_regle'))
      }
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
      const passage = verifierTransition('nc', nc.statut, 'levee')
      return passage.ok ? ok({ ...nc, statut: 'levee' }) : passage
    })
    return r.ok ? ok(r.valeur as Nc) : r
  }
