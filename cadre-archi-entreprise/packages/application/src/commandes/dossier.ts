import { err, ok, type IniId, type PieceJointe, type Result } from '@cadre/domaine'
import { joindrePiecesGenerees } from '../documents/pieces-generees.ts'
import { rassemblerFaits } from '../dossier/faits.ts'
import { donneesNarration, narrationDegradee, SortieDossier } from '../dossier/narration.ts'
import type { FormatDossier } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade } from './appel-assistant.ts'
import { charger, validation, type ErreurCommande } from './commun.ts'
import type { DepsSchemas } from './schemas.ts'

export const FORMATS_DOSSIER = ['pptx', 'docx'] as const
export const MAX_VERSIONS_DOSSIER = 99

/** Nom d'une photographie : `dossier-<INI>-v<N>.<format>`, jamais remplacée. */
export const nomDossier = (ini: string, version: number, format: FormatDossier): string => `dossier-${ini}-v${String(version)}.${format}`

/** Prochain numéro de version d'un format, d'après les pièces déjà jointes (0 si aucune). */
export const versionSuivante = (pieces: readonly { nom: string }[], ini: string, format: FormatDossier): number => {
  const motif = new RegExp(String.raw`^dossier-${ini}-v(\d+)\.${format}$`)
  return pieces.reduce((max, p) => Math.max(max, Number(motif.exec(p.nom)?.[1] ?? 0)), 0) + 1
}

export type ResultatDossier = {
  /** `true` : pas d'assistant utilisable, la narration est faite des faits mis en forme. */
  degrade: boolean
  version: number
  piece: PieceJointe
}

/**
 * Génère le dossier d'architecture complet d'une initiative, en pptx ou Word. Les faits (bandeau, qualification
 * validée, valeur, enjeux, gaps, applications, règles, NC, ADR, schémas conservés) sont rassemblés par le code ;
 * l'assistant ne rédige que cinq textes. Le fichier est une **photographie datée et versionnée** jointe à
 * l'initiative : une nouvelle génération ajoute une version, elle n'en remplace jamais une.
 */
export const genererDossier =
  (deps: DepsSchemas) =>
  async (entree: { initiative: IniId; format: FormatDossier }): Promise<Result<ResultatDossier, ErreurCommande>> => {
    const acces = autoriser(deps, 'genererDossier', entree.initiative)
    if (!acces.ok) return acces
    if (!FORMATS_DOSSIER.includes(entree.format)) return err(validation('format', 'format_inconnu'))
    const initiative = await charger(deps.depot, entree.initiative, 'initiative')
    if (!initiative.ok) return initiative
    const version = versionSuivante(initiative.valeur.piecesJointes, initiative.valeur.id, entree.format)
    if (version > MAX_VERSIONS_DOSSIER) return err(validation('version', 'trop_de_versions'))
    const faits = await rassemblerFaits(deps, initiative.valeur, { date: deps.horloge.aujourdhui(), version })

    let degrade = !actif(deps)
    let narration = narrationDegradee(faits)
    if (!degrade) {
      const r = await appeler(deps, acces.valeur.id, { usage: 'dossier', objet: entree.initiative, donnees: donneesNarration(faits) }, SortieDossier)
      if (r.ok) narration = r.valeur.sortie
      else if (ouvreDegrade(r.erreur)) degrade = true
      else return err(enErreurCommande(r.erreur))
    }

    const rendu = await deps.rendu.dossier({ format: entree.format, dossier: { ...faits, narration, narrationParIa: !degrade } })
    if (!rendu.ok) return rendu
    const nom = nomDossier(initiative.valeur.id, version, entree.format)
    const jointes = await joindrePiecesGenerees(
      deps, entree.initiative, 'initiative', [{ nom, extension: `.${entree.format}`, contenu: rendu.valeur }], acces.valeur.id,
      // Deux générations simultanées ne partagent jamais un numéro de version.
      (objet) => (objet.piecesJointes.some((p) => p.nom === nom) ? err({ code: 'conflit_modification', id: objet.id }) : ok(null)),
    )
    const piece = jointes.ok ? jointes.valeur[0] : undefined
    if (!jointes.ok) return jointes
    return piece === undefined ? err(validation('piece', 'piece_absente')) : ok({ degrade, version, piece })
  }
