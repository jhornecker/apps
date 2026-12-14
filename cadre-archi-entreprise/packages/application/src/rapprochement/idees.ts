import { BORNES_IDEE, clePaireRapprochement, enjeuxDeIdee, err, fusionAnnulable, ok, type DecisionPaire, type EnjId, type Idee, type IdeId, type Result } from '@cadre/domaine'
import { charger, enEcriture, enregistrer, noteAction, validation, type ErreurCommande } from '../commandes/commun.ts'
import { horsStatut, noterPersonne, portefeuillesDuPerimetre, prevenirDemandeur, reactionsOu } from '../ideation/commun.ts'
import { titreSur } from '../notifications/gabarits.ts'
import { autoriser } from '../securite/autoriser.ts'
import { chargerPaireIdees, droitSurPaire, idDeIdee, paireLibre, pairesOu, type DepsRapprochement, type PaireIdees } from './commun.ts'

// Rapprochement des idées (UX-E24, LLD docs/lld/rapprochement-doublons.md § 4.2) : Pas la même, Lier, Fusionner, Annuler la fusion. Le rôle, le périmètre, le statut
// et la paire déjà décidée se contrôlent ici ; ni la route ni le front ne décident.

/** Les deux idées sont à l'étude (sinon `statut_invalide`). */
const aLEtude = (p: PaireIdees): boolean => p.a.statut === 'a_l_etude' && p.b.statut === 'a_l_etude'

/** Séparer (`distinctes`) ou lier (`liees`) : le porteur agit si l'une des deux idées est dans son périmètre. */
const decider = (action: 'separerIdees' | 'lierIdees', decision: DecisionPaire) =>
  (deps: DepsRapprochement) =>
  async (entree: { a: string; b: string }): Promise<Result<{ cle: string; decision: DecisionPaire }, ErreurCommande>> => {
    const acces = autoriser(deps, action)
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    const paires = pairesOu(deps)
    if (!paires.ok) return paires
    const perimetre = await portefeuillesDuPerimetre(deps, acces.valeur)
    return enEcriture(async () => {
      const paire = await chargerPaireIdees(deps, entree.a, entree.b, ['a', 'b'])
      if (!paire.ok) return paire
      if (!droitSurPaire(acces.valeur, paire.valeur.a, paire.valeur.b, perimetre, 'une')) return err({ code: 'non_autorise', usecase: action })
      if (!aLEtude(paire.valeur)) return err(horsStatut())
      const libre = await paireLibre(paires.valeur, paire.valeur.cle)
      if (!libre.ok) return libre
      const ecrit = await paires.valeur.decider(paire.valeur.cle, { decision, par: acces.valeur.id, le: deps.horloge.aujourdhui() })
      return ecrit.ok ? ok({ cle: paire.valeur.cle, decision }) : ecrit
    })
  }

/** « Pas la même » : la paire est décidée `distinctes` et n'est plus proposée. */
export const separerIdees = decider('separerIdees', 'distinctes')
/** « Lier » : la paire est décidée `liees` ; chacune montre l'autre sur sa fiche. */
export const lierIdees = decider('lierIdees', 'liees')

export type EntreeFusionnerIdees = { gardee: string; absorbee: string }
export type SortieFusionnerIdees = { readonly gardee: IdeId; readonly absorbee: IdeId; readonly votes: number; readonly enjeuxIgnores: readonly EnjId[] }

const liensSert = (enjeux: readonly EnjId[]) => enjeux.map((cible) => ({ type: 'sert' as const, cible, couverture: null }))

const phraseFusion = (autre: Pick<Idee, 'id' | 'titre'>): string =>
  `Votre idée a été regroupée avec une autre idée proche : ${autre.id} « ${titreSur(autre.titre)} ». Les soutiens, les commentaires, les documents et les enjeux sont réunis dans celle qui reste ; la fiche de l'idée regroupée garde un renvoi.`

/**
 * Fusionne deux idées à l'étude : l'absorbée est archivée (motif `fusion`) avec un renvoi, ses soutiens et ses enjeux (dans la limite de 5) sont ajoutés à celle qui
 * reste. Sous le verrou d'écriture, dans l'ordre du LLD § 4.2.1 : soutiens, enjeux, archivage de l'absorbée, paire `fusionnees` ; puis, au mieux, les deux déposants
 * sont prévenus (une seule fois s'il s'agit de la même personne). Le porteur agit si **les deux** idées sont dans son périmètre.
 */
export const fusionnerIdees =
  (deps: DepsRapprochement) =>
  async (entree: EntreeFusionnerIdees): Promise<Result<SortieFusionnerIdees, ErreurCommande>> => {
    const acces = autoriser(deps, 'fusionnerIdees')
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    const paires = pairesOu(deps)
    if (!paires.ok) return paires
    const reactions = reactionsOu(deps)
    if (!reactions.ok) return reactions
    const u = acces.valeur
    const perimetre = await portefeuillesDuPerimetre(deps, u)
    const resultat = await enEcriture(async (): Promise<Result<{ sortie: SortieFusionnerIdees; gardee: Idee; absorbee: Idee }, ErreurCommande>> => {
      const paire = await chargerPaireIdees(deps, entree.gardee, entree.absorbee, ['gardee', 'absorbee'])
      if (!paire.ok) return paire
      const { cle, a: gardee, b: absorbee } = paire.valeur
      if (!droitSurPaire(u, gardee, absorbee, perimetre, 'les_deux')) return err({ code: 'non_autorise', usecase: 'fusionnerIdees' })
      if (!aLEtude(paire.valeur)) return err(horsStatut())
      const libre = await paireLibre(paires.valeur, cle)
      if (!libre.ok) return libre
      const jour = deps.horloge.aujourdhui()
      // 1. Soutiens : les votants de l'absorbée absents de celle qui reste lui sont ajoutés.
      const lus = await reactions.valeur.soutiens()
      if (!lus.ok) return lus
      const votants = Object.hasOwn(lus.valeur, absorbee.id) ? (lus.valeur[absorbee.id]?.votes ?? []) : []
      const soutiens = await reactions.valeur.ajouterSoutiens(gardee.id, votants)
      if (!soutiens.ok) return soutiens
      // 2. Enjeux : ceux de l'absorbée absents de celle qui reste, dans la limite de 5 ; le surplus est rendu.
      const presents = enjeuxDeIdee(gardee)
      const aAjouter = enjeuxDeIdee(absorbee).filter((e) => !presents.includes(e))
      const places = Math.max(0, BORNES_IDEE.enjeux - presents.length)
      const ajoutes = aAjouter.slice(0, places)
      const ignores = aAjouter.slice(places)
      if (ajoutes.length > 0) {
        const ecrit = await enregistrer(deps, { ...gardee, liens: [...gardee.liens, ...liensSert(ajoutes)] }, u.id, noteAction('fusionnerIdees'))
        if (!ecrit.ok) return ecrit
      }
      // 3. L'absorbée est archivée avec son renvoi.
      const archivee = await enregistrer(deps, {
        ...absorbee, statut: 'archivee',
        archive: { motif: 'fusion', statutAvant: 'a_l_etude', par: u.id, le: jour },
        fusion: { dans: gardee.id, par: u.id, le: jour, soutiensAjoutes: [...soutiens.valeur], enjeuxAjoutes: [...ajoutes] },
      }, u.id, noteAction('fusionnerIdees'))
      if (!archivee.ok) return archivee
      // 4. La paire est décidée.
      const decidee = await paires.valeur.decider(cle, { decision: 'fusionnees', par: u.id, le: jour })
      if (!decidee.ok) return decidee
      const apres = await reactions.valeur.soutiens()
      if (!apres.ok) return apres
      const votes = Object.hasOwn(apres.valeur, gardee.id) ? (apres.valeur[gardee.id]?.votes.length ?? 0) : 0
      return ok({ sortie: { gardee: gardee.id, absorbee: absorbee.id, votes, enjeuxIgnores: ignores }, gardee, absorbee })
    })
    if (!resultat.ok) return resultat
    // 5. Hors verrou, au mieux : les deux déposants sont prévenus, une seule fois si c'est la même personne.
    const { gardee, absorbee } = resultat.valeur
    const sujet = `[Cadre] Votre idée a été regroupée avec une autre`
    await prevenirDemandeur(deps, gardee, sujet, phraseFusion(absorbee))
    if (absorbee.creePar !== gardee.creePar) await prevenirDemandeur(deps, absorbee, sujet, phraseFusion(gardee))
    return ok(resultat.valeur.sortie)
  }

export type SortieAnnulerFusionIdee = { readonly gardee: IdeId; readonly absorbee: IdeId; readonly votes: number }

/**
 * Annule une fusion (`id` = l'absorbée) dans les 30 jours, date de la fusion comprise : `delai_depasse` après, `fusion_non_annulable` si celle qui reste n'est plus à
 * l'étude. Retire de celle qui reste les soutiens et enjeux ajoutés **encore présents** ; l'absorbée revient à l'étude (`archive` et `fusion` vidés, durée de vie neuve) ;
 * la paire est retirée (elle peut être reproposée). Le porteur agit si **les deux** idées sont dans son périmètre.
 */
export const annulerFusionIdee =
  (deps: DepsRapprochement) =>
  async (entree: { id: string }): Promise<Result<SortieAnnulerFusionIdee, ErreurCommande>> => {
    const acces = autoriser(deps, 'annulerFusionIdee', entree.id)
    if (!acces.ok) return acces
    await noterPersonne(deps, acces.valeur)
    const paires = pairesOu(deps)
    if (!paires.ok) return paires
    const reactions = reactionsOu(deps)
    if (!reactions.ok) return reactions
    const u = acces.valeur
    const id = idDeIdee(entree.id, 'id')
    if (!id.ok) return id
    const perimetre = await portefeuillesDuPerimetre(deps, u)
    return enEcriture(async () => {
      const lue = await charger(deps.depot, id.valeur, 'idee')
      if (!lue.ok) return lue
      const absorbee = lue.valeur
      const fusion = absorbee.fusion
      if (fusion === null || absorbee.statut !== 'archivee') return err(horsStatut())
      const chargee = await charger(deps.depot, fusion.dans, 'idee')
      if (!chargee.ok) return chargee
      const gardee = chargee.valeur
      if (!droitSurPaire(u, gardee, absorbee, perimetre, 'les_deux')) return err({ code: 'non_autorise', usecase: 'annulerFusionIdee' })
      const jour = deps.horloge.aujourdhui()
      if (!fusionAnnulable(fusion.le, jour)) return err(validation('fusion', 'delai_depasse'))
      if (gardee.statut !== 'a_l_etude') return err(validation('fusion', 'fusion_non_annulable'))
      const cle = clePaireRapprochement(gardee.id, absorbee.id)
      if (!cle.ok) return cle
      // Ce qui a été ajouté et y est encore : les soutiens (une personne qui a retiré le sien entre-temps n'est pas concernée) et les enjeux.
      const soutiens = await reactions.valeur.retirerSoutiens(gardee.id, fusion.soutiensAjoutes)
      if (!soutiens.ok) return soutiens
      if (fusion.enjeuxAjoutes.length > 0 && gardee.liens.some((l) => l.type === 'sert' && fusion.enjeuxAjoutes.includes(l.cible as EnjId))) {
        const ecrit = await enregistrer(deps, { ...gardee, liens: gardee.liens.filter((l) => !(l.type === 'sert' && fusion.enjeuxAjoutes.includes(l.cible as EnjId))) }, u.id, noteAction('annulerFusionIdee'))
        if (!ecrit.ok) return ecrit
      }
      const revenue = await enregistrer(deps, { ...absorbee, statut: absorbee.archive?.statutAvant ?? 'a_l_etude', archive: null, fusion: null, repriseLe: jour }, u.id, noteAction('annulerFusionIdee'))
      if (!revenue.ok) return revenue
      const retiree = await paires.valeur.retirer(cle.valeur)
      if (!retiree.ok) return retiree
      const apres = await reactions.valeur.soutiens()
      if (!apres.ok) return apres
      const votes = Object.hasOwn(apres.valeur, gardee.id) ? (apres.valeur[gardee.id]?.votes.length ?? 0) : 0
      return ok({ gardee: gardee.id, absorbee: absorbee.id, votes })
    })
  }
