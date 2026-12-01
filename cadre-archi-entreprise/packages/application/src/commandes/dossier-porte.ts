import { CodePorte, err, ok, type IniId, type PieceJointe, type Result } from '@cadre/domaine'
import { joindrePiecesGenerees } from '../documents/pieces-generees.ts'
import { donneesNarrationPorte, narrationPorteDegradee, SortieDossierPorte, type FaitsDossierPorte } from '../dossier/narration-porte.ts'
import { lireValidation } from '../requetes/validation.ts'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, enErreurCommande, ouvreDegrade } from './appel-assistant.ts'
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

export type ResultatDossierPorte = { degrade: boolean; version: number; piece: PieceJointe }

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

    const faits: FaitsDossierPorte = {
      porte: carte.code, libelle: carte.libelle, etat: carte.etat, issue: carte.issue, prevue: carte.prevue, instance: carte.instance,
      initiative: { id: initiative.valeur.id, titre: initiative.valeur.titre, validation: vue.valeur.validation, complexite: vue.valeur.complexite.valeur },
      photographie: { date: deps.horloge.aujourdhui(), version },
      score: carte.score,
      attendus: carte.attendus.map((a) => ({ code: a.code, statut: a.statut, note: a.note })),
      alertes: vue.valeur.alertes.map((a) => ({ code: a.code, niveau: a.niveau })),
      avis: carte.avis === null ? null : { requis: carte.avis.requis, decision: carte.avis.decision, avis: carte.avis.avis },
    }

    let degrade = !actif(deps)
    let narration = narrationPorteDegradee(faits)
    if (!degrade) {
      const r = await appeler(deps, acces.valeur.id, { usage: 'dossier_porte', objet: entree.initiative, donnees: donneesNarrationPorte(faits) }, SortieDossierPorte)
      if (r.ok) narration = r.valeur.sortie
      else if (ouvreDegrade(r.erreur)) degrade = true
      else return err(enErreurCommande(r.erreur))
    }

    const rendu = await deps.rendu.dossierPorte({ ...faits, narration, narrationParIa: !degrade })
    if (!rendu.ok) return rendu
    const nom = nomDossierPorte(initiative.valeur.id, porte.data, version)
    const jointes = await joindrePiecesGenerees(
      deps, entree.initiative, 'initiative', [{ nom, extension: '.pptx', contenu: rendu.valeur }], acces.valeur.id,
      // Deux préparations simultanées ne partagent jamais un numéro de version.
      (objet) => (objet.piecesJointes.some((p) => p.nom === nom) ? err({ code: 'conflit_modification', id: objet.id }) : ok(null)),
    )
    if (!jointes.ok) return jointes
    const piece = jointes.valeur[0]
    return piece === undefined ? err(validation('piece', 'piece_absente')) : ok({ degrade, version, piece })
  }
