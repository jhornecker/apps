import {
  CampagneId, CodeParametre, controlerDecalages, Decalage, err, ExerciceId, ok, proposerLissage, type IniId, type Initiative, type PropositionLissage, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { exigerBudget, exigerCapacite } from '../extensions.ts'
import { campagneDemandee, chargerRoadmap, perimetre, perimetreLissage, type Chargee, type DepsRoadmap } from '../requetes/roadmap-campagne.ts'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, type DepsAssistant } from './appel-assistant.ts'
import { appliquerDemarrage, etalementApresChangement } from './budget-initiative.ts'
import { charger, ecrireObjet, enEcriture, noteAction, preparer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { empreinteObjet } from './empreinte.ts'
import type { ResultatArbitrage } from './arbitrage-campagne.ts'

// Lissage de la campagne (UX-E04-F09, V9-6 et V9-7) : le **code** calcule la proposition (RG-LIS-04), l'assistant ne rédige que son commentaire ;
// la proposition n'est jamais stockée ; seule `appliquerLissageCampagne`, lancée par un architecte, écrit, et elle revalide chaque décalage (RG-LIS-05).

export type DepsLissageCampagne = DepsRoadmap & DepsAssistant & DepsEcriture

const EntreeProposer = z.strictObject({ exercice: ExerciceId, portefeuille: CodeParametre.optional(), campagne: CampagneId.optional() })
export type EntreeProposerLissageCampagne = { exercice: string; portefeuille?: string | undefined; campagne?: string | undefined }

/**
 * UX-E04-F18 (Q3, audit L11 M3) : la charge et le périmètre d'un lissage. Avec une campagne : la charge de la vue Capacitaire (retenues d'une période) et les
 * candidats de la campagne (portefeuilles et retenues d'une période ; tout l'exercice pour l'annuelle). Sans campagne : l'exercice entier (F09).
 */
const cadreLissage = (charge: Chargee, campagne: CampagneId | undefined) => {
  const c = campagneDemandee(charge.exercice, campagne)
  if (!c.ok) return c
  return ok({ lignes: c.valeur === null ? charge.lignesHorizon : perimetre(charge, c.valeur).charge, perimetre: perimetreLissage(charge, c.valeur) })
}

/** RG-LIS-06 : le texte de l'assistant ne modifie jamais la proposition ; borné à 1 200 caractères, rejeté sinon. */
const SortieCommentaire = z.strictObject({ commentaire: z.string().trim().min(1).max(1200) })

export type ResultatProposerLissage = {
  readonly proposition: PropositionLissage
  /** Empreinte de chaque initiative décalée, à renvoyer à l'application (contrôle de concurrence). */
  readonly empreintes: Readonly<Record<string, string>>
  readonly commentaire: string | null
  readonly genereParAssistant: boolean
}

/** Faits remis à l'assistant : les décalages et les séries avant et après, en texte, délimités par l'appelant (jamais des instructions). */
const faitsDeLaProposition = (p: PropositionLissage): string =>
  JSON.stringify({
    decalages: p.decalages,
    portefeuilles: p.avant.map((s, k) => ({ portefeuille: s.portefeuille, capaciteEtp: s.capaciteEtp, avant: s.trimestres.map((q) => q.besoin), apres: p.apres[k]?.trimestres.map((q) => q.besoin) ?? [] })),
    restants: p.restants,
  })

/** Garde commune : rôle, extensions Budget et Capacité, exercice ouvert (`etat_incompatible` sinon, contrôlé côté serveur). */
const garde = async (deps: DepsLissageCampagne, action: 'proposerLissageCampagne' | 'appliquerLissageCampagne', exercice: unknown) => {
  const acces = autoriser(deps, action, typeof exercice === 'string' ? exercice : undefined)
  if (!acces.ok) return acces
  const budget = exigerBudget(deps)
  if (!budget.ok) return budget
  const capacite = exigerCapacite(deps)
  if (!capacite.ok) return capacite
  return acces
}

/**
 * Propose un lissage de la campagne : décalages calculés par le domaine (P1 jamais déplacées), séries avant et après, portefeuilles restés en dépassement. **N'écrit rien.**
 * Si l'assistant est actif, il commente la proposition déjà calculée ; sans lui, ou en cas d'échec, de quota ou de sortie invalide, le commentaire est nul et la proposition reste rendue.
 */
export const proposerLissageCampagne =
  (deps: DepsLissageCampagne) =>
  async (entree: EntreeProposerLissageCampagne): Promise<Result<ResultatProposerLissage, ErreurCommande>> => {
    const acces = await garde(deps, 'proposerLissageCampagne', entree.exercice)
    if (!acces.ok) return acces
    const lu = EntreeProposer.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? 'exercice', 'valeur_invalide'))
    const charge = await chargerRoadmap(deps, lu.data.exercice)
    if (!charge.ok) return charge
    const { exercice, codes, horizon, initiatives } = charge.valeur
    if (exercice.statut === 'clos') return err({ code: 'etat_incompatible', id: exercice.id, statut: exercice.statut })
    const portefeuille = lu.data.portefeuille ?? null
    if (portefeuille !== null && !codes.includes(portefeuille)) return err(validation('portefeuille', 'portefeuille_inconnu'))
    const cadre = cadreLissage(charge.valeur, lu.data.campagne)
    if (!cadre.ok) return cadre
    const proposition = proposerLissage(cadre.valeur.lignes, exercice, horizon, portefeuille, cadre.valeur.perimetre, charge.valeur.capacites)
    const empreintes = Object.fromEntries(proposition.decalages.flatMap((d) => { const i = initiatives.get(d.initiative); return i === undefined ? [] : [[d.initiative, empreinteObjet(i)] as const] }))
    let commentaire: string | null = null
    if (actif(deps)) {
      const r = await appeler(deps, acces.valeur.id, { usage: 'lissage_campagne', objet: exercice.id, donnees: [{ nom: 'proposition', contenu: faitsDeLaProposition(proposition) }] }, SortieCommentaire)
      if (r.ok) commentaire = r.valeur.sortie.commentaire
    }
    return ok({ proposition, empreintes, commentaire, genereParAssistant: commentaire !== null })
  }

const EntreeAppliquer = z.strictObject({
  exercice: ExerciceId,
  campagne: CampagneId.optional(),
  decalages: z.array(z.strictObject({ ...Decalage.shape, empreinte: z.string().min(1).max(64) })).min(1).max(50),
})
export type EntreeAppliquerLissageCampagne = { exercice: string; campagne?: string | undefined; decalages: readonly { initiative: string; empreinte: string; de: string; a: string }[] }

type RefusLissage = { initiative: IniId; code: string }

/** Lit chaque décalage valide et contrôle son empreinte : un refus (lecture ou conflit) est consigné dans `refusees` et retire le décalage. */
const lireDecalagesValides = async (
  deps: DepsLissageCampagne, valides: readonly Decalage[], demandes: readonly { initiative: string; empreinte: string }[], refusees: RefusLissage[],
): Promise<{ lues: Map<string, Initiative>; retenus: Decalage[] }> => {
  const lues = new Map<string, Initiative>()
  const retenus: Decalage[] = []
  for (const d of valides) {
    const attendue = demandes.find((x) => x.initiative === d.initiative)?.empreinte
    const lue = await charger(deps.depot, d.initiative, 'initiative')
    if (!lue.ok) {
      refusees.push({ initiative: d.initiative, code: lue.erreur.code })
      continue
    }
    if (attendue !== empreinteObjet(lue.valeur)) {
      refusees.push({ initiative: d.initiative, code: 'conflit_modification' })
      continue
    }
    lues.set(d.initiative, lue.valeur)
    retenus.push(d)
  }
  return { lues, retenus }
}

/** Écrit chaque décalage retenu (démarrage, étalement, historique) ; un refus d'écriture est consigné dans `refusees`. */
const ecrireDecalages = async (
  deps: DepsLissageCampagne, valides: readonly Decalage[], lues: ReadonlyMap<string, Initiative>, utilisateurId: string, refusees: RefusLissage[],
): Promise<IniId[]> => {
  const appliquees: IniId[] = []
  for (const d of valides) {
    const avant = lues.get(d.initiative)
    if (avant === undefined) continue
    const modifiee = await etalementApresChangement(deps, avant, appliquerDemarrage(avant, d.a))
    const prepare = await preparer(deps, modifiee, utilisateurId)
    if (!prepare.ok) {
      refusees.push({ initiative: d.initiative, code: prepare.erreur.code })
      continue
    }
    const ecrit = await ecrireObjet(deps, prepare.valeur, utilisateurId, noteAction('appliquerLissageCampagne'))
    if (!ecrit.ok) {
      refusees.push({ initiative: d.initiative, code: ecrit.erreur.code })
      continue
    }
    appliquees.push(d.initiative)
  }
  return appliquees
}

/**
 * Applique les décalages d'un lissage (un geste de l'architecte). Ne fait **pas confiance** à la proposition reçue : sous le verrou global, chaque décalage est revalidé (RG-LIS-05 :
 * dans le périmètre de la campagne quand elle est donnée, `hors_campagne` sinon ; encore daté à `de`, ni P1 ni reliquat, permis dans l'état obtenu en les appliquant tous) et son empreinte contrôlée ; un refus ne bloque pas les autres (résultat partiel,
 * comme `arbitrerInitiatives`), sauf ceux qui n'étaient permis qu'avec lui (dépendance) : ils sont revalidés sans lui et refusés à leur tour, avant toute écriture. Chaque écriture suit `definirDemarrage` : placements synchronisés (RG-ETA-06), historique `appliquerLissageCampagne`.
 */
export const appliquerLissageCampagne =
  (deps: DepsLissageCampagne) =>
  async (entree: EntreeAppliquerLissageCampagne): Promise<Result<ResultatArbitrage, ErreurCommande>> => {
    const acces = await garde(deps, 'appliquerLissageCampagne', entree.exercice)
    if (!acces.ok) return acces
    const lu = EntreeAppliquer.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? 'exercice', 'valeur_invalide'))
    const utilisateur = acces.valeur
    return enEcriture(async () => {
      const charge = await chargerRoadmap(deps, lu.data.exercice)
      if (!charge.ok) return charge
      const { exercice, lignesHorizon } = charge.valeur
      if (exercice.statut === 'clos') return err({ code: 'etat_incompatible', id: exercice.id, statut: exercice.statut })
      const cadre = cadreLissage(charge.valeur, lu.data.campagne)
      if (!cadre.ok) return cadre
      const demandes = lu.data.decalages.map(({ initiative, de, a }) => ({ initiative, de, a }))
      const controle = controlerDecalages(demandes, lignesHorizon, cadre.valeur.perimetre)
      const refusees: { initiative: IniId; code: string }[] = controle.refuses.map((r) => ({ initiative: r.initiative, code: r.code }))
      // Lecture et contrôle d'empreinte de chaque décalage valide, avant toute écriture : un refus par conflit retire le décalage, puis les autres sont
      // revalidés sans lui (un décalage qui n'était permis qu'avec lui, par dépendance, est refusé à son tour : rien d'incohérent n'est écrit).
      const { lues, retenus } = await lireDecalagesValides(deps, controle.valides, lu.data.decalages, refusees)
      const recontrole = controlerDecalages(retenus, lignesHorizon, cadre.valeur.perimetre)
      for (const r of recontrole.refuses) refusees.push({ initiative: r.initiative, code: r.code })
      const appliquees = await ecrireDecalages(deps, recontrole.valides, lues, utilisateur.id, refusees)
      return ok({ appliquees, refusees })
    })
  }
