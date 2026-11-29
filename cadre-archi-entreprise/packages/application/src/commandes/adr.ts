import {
  err,
  ok,
  verifierTransition,
  type Adr,
  type AdrId,
  type IniId,
  type IssueDecision,
  type Lien,
  type RegId,
  type RequisAvant,
  type RevId,
  type Regle,
  type Result,
} from '@cadre/domaine'
import { charger, creer, enEcriture, enregistrer, modifier, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { autoriser } from '../securite/autoriser.ts'

type LienInscription = Extract<Lien, { type: 'inscrit_a' }>

const sansLienVers = (liens: readonly Lien[], type: Lien['type'], cible: string): Lien[] => liens.filter((l) => !(l.type === type && l.cible === cible))

export type EntreeRedigerBrouillonAdr = {
  titre: string
  decideur: string
  corps?: string | undefined
  /** Initiative qui a déclenché l'ADR (absent : ADR transverse). `bloquant` et `requisAvant` sont portés par le lien. */
  initiative?: { id: IniId; bloquant: boolean; requisAvant?: RequisAvant | undefined } | undefined
  regles?: readonly { regle: RegId; action: 'cree' | 'modifie' | 'deroge' }[] | undefined
}

/** Crée un ADR en brouillon, rédigé à la main (le brouillon généré par l'assistant arrive avec l'epic IA). */
export const redigerBrouillonAdr =
  (deps: DepsEcriture) =>
  async (entree: EntreeRedigerBrouillonAdr): Promise<Result<Adr, ErreurCommande>> => {
    const acces = autoriser(deps, 'redigerBrouillonAdr')
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    const liens: Lien[] = []
    if (entree.initiative !== undefined) {
      liens.push({ type: 'decide_pour', cible: entree.initiative.id, bloquant: entree.initiative.bloquant, requisAvant: entree.initiative.requisAvant ?? null })
    }
    for (const r of entree.regles ?? []) liens.push({ type: 'agit_sur', cible: r.regle, action: r.action })
    const ecrit = await creer(
      deps,
      'adr',
      (id) => ({
        id, type: 'adr', statut: 'brouillon', titre: entree.titre, decideur: entree.decideur, corps: entree.corps ?? '',
        liens, creeLe: deps.horloge.aujourdhui(), creePar: auteur,
      }),
      auteur,
    )
    return ecrit.ok ? ok(ecrit.valeur as Adr) : ecrit
  }

/** Propose l'ADR à la décision : brouillon → proposé. Un ADR sans texte n'est pas proposable. */
export const proposerAdr =
  (deps: DepsEcriture) =>
  async (entree: { id: AdrId }): Promise<Result<Adr, ErreurCommande>> => {
    const acces = autoriser(deps, 'proposerAdr', entree.id)
    if (!acces.ok) return acces
    const r = await modifier(deps, 'adr', entree.id, acces.valeur.id, (adr) => {
      const passage = verifierTransition('adr', adr.statut, 'propose')
      if (!passage.ok) return passage
      if (adr.corps.trim() === '') return err(validation('corps', 'adr_sans_texte'))
      return ok({ ...adr, statut: 'propose' })
    })
    return r.ok ? ok(r.valeur as Adr) : r
  }

export type EntreeInscrireAdrARevue = { id: AdrId; revue: RevId; ordre?: number | undefined; dureeMin?: number | undefined }

/** Inscrit un ADR proposé à l'ordre du jour d'une revue encore planifiée (le lien `inscrit_a` porte ordre, durée et, plus tard, l'issue). */
export const inscrireAdrARevue =
  (deps: DepsEcriture) =>
  async (entree: EntreeInscrireAdrARevue): Promise<Result<Adr, ErreurCommande>> => {
    const acces = autoriser(deps, 'inscrireAdrARevue', entree.id)
    if (!acces.ok) return acces
    const revue = await charger(deps.depot, entree.revue, 'revue')
    if (!revue.ok) return revue
    if (revue.valeur.statut !== 'planifiee') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
    const r = await modifier(deps, 'adr', entree.id, acces.valeur.id, (adr) => {
      if (adr.statut !== 'propose') return err({ code: 'etat_incompatible', id: adr.id, statut: adr.statut })
      const lien: LienInscription = { type: 'inscrit_a', cible: entree.revue, ordre: entree.ordre ?? null, dureeMin: entree.dureeMin ?? null, issue: null }
      return ok({ ...adr, liens: [...sansLienVers(adr.liens, 'inscrit_a', entree.revue), lien] })
    })
    return r.ok ? ok(r.valeur as Adr) : r
  }

export type EntreeDeciderAdr = { id: AdrId; revue: RevId; issue: IssueDecision }

/**
 * Pose l'issue d'un ADR inscrit à une revue dont l'ordre du jour est validé. `accepte` et `refuse` changent le statut ;
 * `reporte` et `complement_demande` le laissent proposé. Un ADR accepté qui agit sur une règle (création ou
 * modification) en fait naître une nouvelle version. Réservé au décideur.
 */
export const deciderAdr =
  (deps: DepsEcriture) =>
  async (entree: EntreeDeciderAdr): Promise<Result<Adr, ErreurCommande>> => {
    const acces = autoriser(deps, 'deciderAdr', entree.id)
    if (!acces.ok) return acces
    const decideur = acces.valeur.id
    return enEcriture(async () => {
      const adr = await charger(deps.depot, entree.id, 'adr')
      if (!adr.ok) return adr
      const revue = await charger(deps.depot, entree.revue, 'revue')
      if (!revue.ok) return revue
      if (revue.valeur.statut !== 'ordre_du_jour_valide') return err({ code: 'etat_incompatible', id: revue.valeur.id, statut: revue.valeur.statut })
      const inscription = adr.valeur.liens.find((l): l is LienInscription => l.type === 'inscrit_a' && l.cible === entree.revue)
      if (inscription === undefined) return err({ code: 'objet_introuvable', id: entree.revue })
      if (inscription.issue !== null) return err({ code: 'etat_incompatible', id: adr.valeur.id, statut: inscription.issue })

      const issue = entree.issue
      const vers = issue === 'accepte' ? 'accepte' : issue === 'refuse' ? 'refuse' : adr.valeur.statut
      const passage = verifierTransition('adr', adr.valeur.statut, vers)
      if (!passage.ok) return passage

      // Règles à faire évoluer : lues avant toute écriture, pour ne rien écrire si l'une est introuvable.
      const regles: Regle[] = []
      if (issue === 'accepte' && adr.valeur.statut === 'propose') {
        for (const l of adr.valeur.liens) {
          if (l.type !== 'agit_sur' || l.action === 'deroge') continue
          const regle = await charger(deps.depot, l.cible, 'regle')
          if (!regle.ok) return regle
          regles.push({
            ...regle.valeur,
            version: regle.valeur.version + 1,
            origine: 'adr',
            statut: l.action === 'cree' && regle.valeur.statut === 'brouillon' ? 'active' : regle.valeur.statut,
          })
        }
      }

      const liens = adr.valeur.liens.map((l) => (l === inscription ? { ...inscription, issue } : l))
      const decide = await enregistrer(
        deps,
        { ...adr.valeur, statut: vers, liens, ...(vers !== adr.valeur.statut ? { dateDecision: deps.horloge.aujourdhui() } : {}) },
        decideur,
      )
      if (!decide.ok) return decide
      for (const regle of regles) {
        const ecrite = await enregistrer(deps, regle, decideur)
        if (!ecrite.ok) return ecrite
      }
      return ok(decide.valeur as Adr)
    })
  }

export type EntreeRemplacerAdr = { id: AdrId; remplacePar: AdrId }

/** L'ADR `remplacePar` (déjà accepté) remplace l'ADR accepté `id` : lien `remplace` posé dans le nouveau, l'ancien passe à remplacé. */
export const remplacerAdr =
  (deps: DepsEcriture) =>
  async (entree: EntreeRemplacerAdr): Promise<Result<Adr, ErreurCommande>> => {
    const acces = autoriser(deps, 'remplacerAdr', entree.id)
    if (!acces.ok) return acces
    const auteur = acces.valeur.id
    if (entree.id === entree.remplacePar) return err({ code: 'lien_vers_soi_meme', lien: 'remplace', cible: entree.id })
    return enEcriture(async () => {
      const ancien = await charger(deps.depot, entree.id, 'adr')
      if (!ancien.ok) return ancien
      const nouveau = await charger(deps.depot, entree.remplacePar, 'adr')
      if (!nouveau.ok) return nouveau
      if (nouveau.valeur.statut !== 'accepte') return err({ code: 'etat_incompatible', id: nouveau.valeur.id, statut: nouveau.valeur.statut })
      const passage = verifierTransition('adr', ancien.valeur.statut, 'remplace')
      if (!passage.ok) return passage
      const lie = await enregistrer(
        deps,
        { ...nouveau.valeur, liens: [...sansLienVers(nouveau.valeur.liens, 'remplace', entree.id), { type: 'remplace', cible: entree.id }] },
        auteur,
      )
      if (!lie.ok) return lie
      const remplace = await enregistrer(deps, { ...ancien.valeur, statut: 'remplace' }, auteur)
      return remplace.ok ? ok(remplace.valeur as Adr) : remplace
    })
  }
