import { err, IniId, ok, refusRevue, RevueIniId, revueTranchee, type PieceJointe, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { joindrePiecesGenerees } from '../documents/pieces-generees.ts'
import { carteDeRevue, type CarteRevue } from '../dossier/carte-revue.ts'
import { donneesNarrationPorte, narrationPorteDegradee, SortieDossierPorte, type FaitsDossierPorte } from '../dossier/narration-porte.ts'
import { lireValidation } from '../requetes/validation.ts'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade } from './appel-assistant.ts'
import { redigerDeckPorteB, type MotifDegradeDeck } from './deck-porte-b.ts'
import { charger, enEcriture, validation, type ErreurCommande } from './commun.ts'
import { decisionOuverteDe, decisionsDeRevue, peutAgirSurRevues, revueDeLInitiative, trouverRevue } from './revues-commun.ts'
import { depotHumain, poserDossierSurDecision } from '../documents/dossier-decision.ts'
import { parametrageValidation } from './validation.ts'
import type { DonneesRevueDossier } from '../ports/rendu-documents.ts'
import type { DepsSchemas } from './schemas.ts'
import type { LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'

export type DepsDossierPorte = DepsSchemas & { portefeuilles?: LecteurParametragePortefeuilles | undefined }

export const MAX_VERSIONS_DOSSIER_PORTE = 99

/** Nom d'un dossier de porte : `dossier-porte-<INI>-<a|b>-v<N>.pptx`, jamais remplacé. */
export const nomDossierPorte = (ini: string, porte: string, version: number): string => `dossier-porte-${ini}-${porte}-v${String(version)}.pptx`

/** Prochain numéro de version d'un dossier de porte, d'après les pièces déjà jointes (0 si aucune). */
export const versionSuivanteDossierPorte = (pieces: readonly { nom: string }[], ini: string, porte: string): number => {
  const motif = new RegExp(String.raw`^dossier-porte-${ini}-${porte}-v(\d+)\.pptx$`)
  return pieces.reduce((max, p) => Math.max(max, Number(motif.exec(p.nom)?.[1] ?? 0)), 0) + 1
}

/** Nom d'un dossier de revue intermédiaire : `dossier-revue-<INI>-<E n>-v<N>.pptx`, jamais remplacé. */
export const nomDossierRevue = (revue: string, version: number): string => `dossier-revue-${revue}-v${String(version)}.pptx`

/** Prochain numéro de version d'un dossier de revue intermédiaire (0 si aucun). */
export const versionSuivanteDossierRevue = (pieces: readonly { nom: string }[], revue: string): number => {
  const motif = new RegExp(String.raw`^dossier-revue-${revue}-v(\d+)\.pptx$`)
  return pieces.reduce((max, p) => Math.max(max, Number(motif.exec(p.nom)?.[1] ?? 0)), 0) + 1
}

/** `motif` et `textesRetires` : seulement pour le deck de la porte B (récit absent ou textes retirés), pour que l'écran le dise. */
export type ResultatDossierPorte = { degrade: boolean; version: number; piece: PieceJointe; motif?: MotifDegradeDeck | null; textesRetires?: readonly string[] }

type VueValidation = Extract<Awaited<ReturnType<ReturnType<typeof lireValidation>>>, { ok: true }>['valeur']

/** Porte B : le deck (LLD deck-porte-b), rendu puis joint à l'initiative sans jamais remplacer une version existante. */
const deckPorteB = async (
  deps: DepsDossierPorte, auteur: string, initiative: Parameters<typeof redigerDeckPorteB>[2], vue: VueValidation, carte: CarteRevue,
  photographie: { date: string; version: number }, nom: string,
): Promise<Result<ResultatDossierPorte, ErreurCommande>> => {
  const deck = await redigerDeckPorteB(deps, auteur, initiative, vue, carte, photographie)
  if (!deck.ok) return deck
  const rendu = await deps.rendu.deckPorteB(deck.valeur.donnees)
  if (!rendu.ok) return rendu
  const jointes = await joindrePiecesGenerees(
    deps, initiative.id, 'initiative', [{ nom, extension: '.pptx', contenu: rendu.valeur }], auteur,
    (objet) => (objet.piecesJointes.some((p) => p.nom === nom) ? err({ code: 'conflit_modification', id: objet.id }) : ok(null)),
  )
  if (!jointes.ok) return jointes
  const piece = jointes.valeur[0]
  return piece === undefined ? err(validation('piece', 'piece_absente')) : ok({ degrade: deck.valeur.degrade, version: photographie.version, piece, motif: deck.valeur.motif, textesRetires: deck.valeur.textesRetires })
}

/** Narration du dossier : rédigée par l'assistant, ou mise en forme des faits sans assistant ou en échec de service (mode dégradé). */
const rediger = async (
  deps: DepsDossierPorte, auteur: string, initiative: IniId, faits: FaitsDossierPorte,
): Promise<Result<{ narration: ReturnType<typeof narrationPorteDegradee>; degrade: boolean }, ErreurCommande>> => {
  if (!actif(deps)) return ok({ narration: narrationPorteDegradee(faits), degrade: true })
  const r = await appeler(deps, auteur, { usage: 'dossier_porte', objet: initiative, donnees: donneesNarrationPorte(faits) }, SortieDossierPorte)
  if (r.ok) return ok({ narration: r.valeur.sortie, degrade: false })
  if (ouvreDegrade(r.erreur)) return ok({ narration: narrationPorteDegradee(faits), degrade: true })
  return err(enErreurCommande(r.erreur))
}

export const EntreePreparerDossierRevue = z.strictObject({ id: IniId.optional(), revue: RevueIniId })
export type EntreePreparerDossierRevue = z.input<typeof EntreePreparerDossierRevue>

/**
 * « Préparer le dossier » d'une revue d'engagement non tranchée (UX-E21-R5, LLD § 8.7), pour une porte A, une porte B ou une revue intermédiaire. Les faits (état, score,
 * attendus, avis, alertes) sont calculés par le code (`lireValidation`, la même lecture que l'écran) :
 * - porte B : le deck (LLD deck-porte-b), qui lit la revue B (budget proposé, durée, périmètre) ;
 * - porte A : le dossier texte, narration de l'assistant en brouillon (faits mis en forme sans assistant) ;
 * - revue intermédiaire : le même dossier **sans récit de l'assistant**, avec le motif, le volet budget et les lots couverts.
 * Le fichier est une **photographie datée et versionnée** jointe à l'initiative, jamais remplacée. Rien n'est bloqué : la revue peut être présentée avec des alertes, le dossier les porte.
 */
const genererDossierRevue =
  (deps: DepsDossierPorte) =>
  async (entree: EntreePreparerDossierRevue): Promise<Result<ResultatDossierPorte, ErreurCommande>> => {
    const lu = EntreePreparerDossierRevue.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', lu.error.issues[0]?.message ?? 'invalide'))
    const cible = revueDeLInitiative(lu.data.revue, lu.data.id)
    if (!cible.ok) return cible
    const acces = autoriser(deps, 'preparerDossierRevue', cible.valeur.initiative)
    if (!acces.ok) return acces
    const initiative = await charger(deps.depot, cible.valeur.initiative, 'initiative')
    if (!initiative.ok) return initiative
    if (!peutAgirSurRevues(initiative.valeur, acces.valeur)) {
      deps.journal.refus({ utilisateur: acces.valeur.id, usecase: 'preparerDossierRevue', raison: 'role_insuffisant', objet: cible.valeur.initiative })
      return err({ code: 'non_autorise', usecase: 'preparerDossierRevue' })
    }
    const trouvee = trouverRevue(initiative.valeur, cible.valeur.revue)
    if (!trouvee.ok) return trouvee
    const revue = trouvee.valeur
    if (revueTranchee(revue)) return err(refusRevue('revue_tranchee', revue.id))
    const version = revue.type === 'intermediaire'
      ? versionSuivanteDossierRevue(initiative.valeur.piecesJointes, revue.id)
      : versionSuivanteDossierPorte(initiative.valeur.piecesJointes, initiative.valeur.id, revue.type)
    if (version > MAX_VERSIONS_DOSSIER_PORTE) return err(validation('version', 'trop_de_versions'))
    const vue = await lireValidation(deps)({ id: cible.valeur.initiative })
    if (!vue.ok) return vue
    const vueRevue = vue.valeur.revues.find((r) => r.id === revue.id)
    if (vueRevue === undefined) return err({ code: 'objet_introuvable', id: revue.id })
    const param = await parametrageValidation(deps)
    const libelle = revue.type === 'intermediaire' ? param.revues.intermediaire.libelle : param.portes[revue.type].libelle
    const carte = carteDeRevue(initiative.valeur, vueRevue, libelle, revue.type === 'b' && param.portes.b.prerequis === 'avis_architecture')

    const photographie = { date: deps.horloge.aujourdhui(), version }
    if (revue.type === 'b') {
      return deckPorteB(deps, acces.valeur.id, initiative.valeur, vue.valeur, carte, photographie, nomDossierPorte(initiative.valeur.id, 'b', version))
    }
    const nom = revue.type === 'intermediaire' ? nomDossierRevue(revue.id, version) : nomDossierPorte(initiative.valeur.id, 'a', version)
    const volet = vueRevue.voletBudget
    const detailRevue: DonneesRevueDossier | undefined = revue.type === 'intermediaire'
      ? {
          id: revue.id, motif: vueRevue.motif, precision: vueRevue.precision, nature: vueRevue.nature, lots: { tous: vue.valeur.lotsCouverts.tous, lots: vue.valeur.lotsCouverts.lots },
          volet: volet === null ? null : { avant: volet.avant, demande: volet.demande.ecart, apres: volet.apres, inchange: volet.inchange, decision: volet.decision },
        }
      : undefined
    const faits: FaitsDossierPorte = {
      porte: carte.code, libelle: carte.libelle, etat: carte.etat, issue: carte.issue, prevue: carte.prevue, instance: carte.instance,
      initiative: { id: initiative.valeur.id, titre: initiative.valeur.titre, validation: vue.valeur.validation, complexite: vue.valeur.complexite.valeur },
      photographie,
      score: carte.score,
      attendus: carte.attendus.map((a) => ({ code: a.code, statut: a.statut, note: a.note })),
      alertes: vue.valeur.alertes.map((a) => ({ code: a.code, niveau: a.niveau })),
      avis: carte.code === 'intermediaire' || !carte.avis.requis ? null : { requis: carte.avis.requis, decision: carte.avis.decision, avis: carte.avis.avis },
      ...(detailRevue === undefined ? {} : { revue: detailRevue }),
    }

    // Revue intermédiaire : faits seulement, jamais de récit de l'assistant (§ 8.7).
    const redigee = revue.type === 'intermediaire'
      ? ok({ narration: narrationPorteDegradee(faits), degrade: true })
      : await rediger(deps, acces.valeur.id, initiative.valeur.id, faits)
    if (!redigee.ok) return redigee
    const { narration, degrade } = redigee.valeur

    const rendu = await deps.rendu.dossierPorte({ ...faits, narration, narrationParIa: !degrade })
    if (!rendu.ok) return rendu
    const jointes = await joindrePiecesGenerees(
      deps, initiative.valeur.id, 'initiative', [{ nom, extension: '.pptx', contenu: rendu.valeur }], acces.valeur.id,
      // Deux préparations simultanées ne partagent jamais un numéro de version.
      (objet) => (objet.piecesJointes.some((p) => p.nom === nom) ? err({ code: 'conflit_modification', id: objet.id }) : ok(null)),
    )
    if (!jointes.ok) return jointes
    const piece = jointes.valeur[0]
    return piece === undefined ? err(validation('piece', 'piece_absente')) : ok({ degrade, version, piece })
  }

/**
 * Le dossier généré devient aussi le dossier présenté de la décision ouverte de la revue (UX-E35 § 2.3) : il reste joint à l'initiative (versions jamais remplacées) et une copie est jointe
 * à la décision, qui le pose comme son `document` — sauf si une personne a déposé son dossier (un lien ou un fichier à elle) : le déposé reste le dossier présenté, le généré reste une version
 * de l'initiative. Sans décision ouverte, rien de plus.
 */
export const preparerDossierRevue =
  (deps: DepsDossierPorte) =>
  async (entree: EntreePreparerDossierRevue): Promise<Result<ResultatDossierPorte, ErreurCommande>> => {
    const genere = await genererDossierRevue(deps)(entree)
    if (!genere.ok) return genere
    const cible = revueDeLInitiative(entree.revue, entree.id)
    const auteur = deps.identite.utilisateur()?.id
    if (!cible.ok || auteur === undefined) return genere
    const ouverte = decisionOuverteDe(await decisionsDeRevue(deps, cible.valeur.revue))
    if (ouverte === undefined) return genere
    const contenu = await deps.documents.lire(genere.valeur.piece.chemin)
    if (contenu === undefined) return genere
    const pose = await enEcriture(async () => {
      const courante = await charger(deps.depot, ouverte.id, 'decision')
      if (!courante.ok) return courante
      if (depotHumain(courante.valeur)) return ok(null)
      const posee = await poserDossierSurDecision(deps, courante.valeur, { nom: genere.valeur.piece.nom, contenu }, auteur)
      return posee.ok ? ok(null) : posee
    })
    return pose.ok ? genere : pose
  }
