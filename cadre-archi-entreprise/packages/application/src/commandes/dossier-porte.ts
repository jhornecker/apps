import { CodePorte, err, ok, type IniId, type PieceJointe, type Result } from '@cadre/domaine'
import { joindrePiecesGenerees } from '../documents/pieces-generees.ts'
import { donneesNarrationPorte, narrationPorteDegradee, SortieDossierPorte, type FaitsDossierPorte } from '../dossier/narration-porte.ts'
import { lireValidation } from '../requetes/validation.ts'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade } from './appel-assistant.ts'
import { redigerDeckPorteB, type MotifDegradeDeck } from './deck-porte-b.ts'
import { charger, validation, type ErreurCommande } from './commun.ts'
import { roleSurObjet } from './modifier-objet.ts'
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

/** `motif` et `textesRetires` : seulement pour le deck de la porte B (récit absent ou textes retirés), pour que l'écran le dise. */
export type ResultatDossierPorte = { degrade: boolean; version: number; piece: PieceJointe; motif?: MotifDegradeDeck | null; textesRetires?: readonly string[] }

type VueValidation = Extract<Awaited<ReturnType<ReturnType<typeof lireValidation>>>, { ok: true }>['valeur']

/** Porte B : le deck (LLD deck-porte-b), rendu puis joint à l'initiative sans jamais remplacer une version existante. */
const deckPorteB = async (
  deps: DepsDossierPorte, auteur: string, initiative: Parameters<typeof redigerDeckPorteB>[2], vue: VueValidation, carte: VueValidation['portes'][number],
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

/**
 * « Préparer le dossier de porte » : pptx d'une porte, rédigé par l'assistant à partir des attendus et des alertes, **brouillon à valider**
 * (mention sur la première diapositive). Les faits (état, score, attendus, avis, alertes) sont calculés par le code (`lireValidation`) ;
 * l'assistant ne rédige que quatre textes, sortie validée par schéma, jamais « réparée ». Sans assistant ou en échec de service : les faits
 * mis en forme (mode dégradé). Le fichier est une **photographie datée et versionnée** jointe à l'initiative, jamais remplacée. Rien n'est
 * bloqué : la porte peut être présentée avec des alertes, le dossier les porte.
 */
export const preparerDossierPorte =
  (deps: DepsDossierPorte) =>
  async (entree: { initiative: IniId; porte: CodePorte }): Promise<Result<ResultatDossierPorte, ErreurCommande>> => {
    const acces = autoriser(deps, 'preparerDossierPorte', entree.initiative)
    if (!acces.ok) return acces
    const porte = CodePorte.safeParse(entree.porte)
    if (!porte.success) return err(validation('porte', 'porte_inconnue'))
    const initiative = await charger(deps.depot, entree.initiative, 'initiative')
    if (!initiative.ok) return initiative
    if (!roleSurObjet(initiative.valeur, acces.valeur)) {
      deps.journal.refus({ utilisateur: acces.valeur.id, usecase: 'preparerDossierPorte', raison: 'role_insuffisant', objet: entree.initiative })
      return err({ code: 'non_autorise', usecase: 'preparerDossierPorte' })
    }
    const version = versionSuivanteDossierPorte(initiative.valeur.piecesJointes, initiative.valeur.id, porte.data)
    if (version > MAX_VERSIONS_DOSSIER_PORTE) return err(validation('version', 'trop_de_versions'))
    const vue = await lireValidation(deps)({ id: entree.initiative })
    if (!vue.ok) return vue
    const carte = vue.valeur.portes.find((p) => p.code === porte.data)
    if (carte === undefined) return err(validation('porte', 'porte_inconnue'))

    const nom = nomDossierPorte(initiative.valeur.id, porte.data, version)
    // Porte B : le deck (LLD deck-porte-b). Porte A : le dossier texte d'avant, inchangé.
    if (porte.data === 'b') {
      return deckPorteB(deps, acces.valeur.id, initiative.valeur, vue.valeur, carte, { date: deps.horloge.aujourdhui(), version }, nom)
    }

    const faits: FaitsDossierPorte = {
      porte: carte.code, libelle: carte.libelle, etat: carte.etat, issue: carte.issue, prevue: carte.prevue, instance: carte.instance,
      initiative: { id: initiative.valeur.id, titre: initiative.valeur.titre, validation: vue.valeur.validation, complexite: vue.valeur.complexite.valeur },
      photographie: { date: deps.horloge.aujourdhui(), version },
      score: carte.score,
      attendus: carte.attendus.map((a) => ({ code: a.code, statut: a.statut, note: a.note })),
      alertes: vue.valeur.alertes.map((a) => ({ code: a.code, niveau: a.niveau })),
      avis: carte.avis === null ? null : { requis: carte.avis.requis, decision: carte.avis.decision, avis: carte.avis.avis },
    }

    const redigee = await rediger(deps, acces.valeur.id, entree.initiative, faits)
    if (!redigee.ok) return redigee
    const { narration, degrade } = redigee.valeur

    const rendu = await deps.rendu.dossierPorte({ ...faits, narration, narrationParIa: !degrade })
    if (!rendu.ok) return rendu
    const jointes = await joindrePiecesGenerees(
      deps, entree.initiative, 'initiative', [{ nom, extension: '.pptx', contenu: rendu.valeur }], acces.valeur.id,
      // Deux préparations simultanées ne partagent jamais un numéro de version.
      (objet) => (objet.piecesJointes.some((p) => p.nom === nom) ? err({ code: 'conflit_modification', id: objet.id }) : ok(null)),
    )
    if (!jointes.ok) return jointes
    const piece = jointes.valeur[0]
    return piece === undefined ? err(validation('piece', 'piece_absente')) : ok({ degrade, version, piece })
  }
