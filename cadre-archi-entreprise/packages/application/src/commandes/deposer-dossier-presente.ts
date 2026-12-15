import { DecisionId, err, ok, type DocumentDecision, type PieceJointe, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { poserDossierSurDecision, type DepsDossierDecision } from '../documents/dossier-decision.ts'
import { extensionDe, nomAffichable, TAILLE_MAX_PAR_DEFAUT } from '../documents/pieces-jointes.ts'
import type { LecteurDocuments } from '../ports/documents.ts'
import { formatDe } from '../schemas/import-fichier.ts'
import { validation, type ErreurCommande } from './commun.ts'
import { surDecision } from './revues-options.ts'

export type DepsDeposerDossierPresente = DepsDossierDecision & { lecteurDocuments: LecteurDocuments; tailleMax?: number | undefined }

export const EntreeDeposerDossierPresente = z.strictObject({ decision: DecisionId, nom: z.string().max(255), contenu: z.instanceof(Uint8Array) })
export type EntreeDeposerDossierPresente = z.input<typeof EntreeDeposerDossierPresente>

export type ResultatDossierPresente = { readonly piece: PieceJointe; readonly document: DocumentDecision; readonly passages: number }

/**
 * Dépose le dossier présenté d'une décision (UX-E35-P3, LLD § 4.4) : un `.pptx`. Le format est lu aux octets (jamais au nom ni au type annoncé), la taille est bornée, le texte est
 * lu par le lecteur borné du port (sans macros ni DOCTYPE, archive plafonnée) avant tout dépôt. Le fichier est joint à la décision et devient son `document`. Refus : rôle (architecte,
 * ou porteur d'une décision de revue de SON initiative), décision rendue (`decision_figee`), fichier vide, trop gros, ou qui n'est pas un pptx lisible.
 */
export const deposerDossierPresente =
  (deps: DepsDeposerDossierPresente) =>
  async (entree: EntreeDeposerDossierPresente): Promise<Result<ResultatDossierPresente, ErreurCommande>> => {
    const lu = EntreeDeposerDossierPresente.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', lu.error.issues[0]?.message ?? 'invalide'))
    const e = lu.data
    const nom = nomAffichable(e.nom)
    if (nom === '') return err({ code: 'piece_jointe_refusee', raison: 'nom' })
    if (e.contenu.byteLength === 0) return err({ code: 'piece_jointe_refusee', raison: 'vide' })
    if (e.contenu.byteLength > (deps.tailleMax ?? TAILLE_MAX_PAR_DEFAUT)) return err({ code: 'piece_jointe_refusee', raison: 'taille' })
    if (formatDe(e.contenu) !== 'pptx') return err({ code: 'piece_jointe_refusee', raison: 'type' })
    return surDecision(deps, 'deposerDossierPresente', e.decision, async (decision, _revue, auteur) => {
      if (decision.statut !== 'brouillon' && decision.statut !== 'soumise') return err({ code: 'decision_figee', id: decision.id })
      const lecture = deps.lecteurDocuments.lire({ nom, octets: e.contenu })
      if (!lecture.ok) return lecture
      const base = extensionDe(nom) === '' ? nom : nom.slice(0, nom.length - extensionDe(nom).length)
      const pose = await poserDossierSurDecision(deps, decision, { nom: `${base}.pptx`, contenu: e.contenu }, auteur)
      if (!pose.ok) return pose
      return ok({ piece: pose.valeur.piece, document: pose.valeur.document, passages: lecture.valeur.passages.length })
    })
  }
