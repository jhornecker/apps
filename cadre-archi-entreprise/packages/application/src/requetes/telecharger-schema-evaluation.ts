import { applicationEvaluee, disposer, err, EvaId, NiveauSchema, ok, schemasEvaluation, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { RenduDocuments } from '../ports/rendu-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'

export type EntreeTelechargerSchemaEvaluation = { id: string; niveau: string }
export type SortieTelechargerSchemaEvaluation = { nom: string; contenu: Uint8Array }

/**
 * Pptx du C1 ou du C2 d'une évaluation (UX-E10-F07, RG-EVA-05) : même dessin que les schémas d'initiative (`disposer`, service de
 * rendu), rien n'est écrit. Refus `schema_indisponible` si le graphe ne permet pas ce niveau. Tout rôle reconnu.
 */
export const telechargerSchemaEvaluation =
  (deps: DepsRequete & { rendu: RenduDocuments }) =>
  async (entree: EntreeTelechargerSchemaEvaluation): Promise<Result<SortieTelechargerSchemaEvaluation, ErreurCommande>> => {
    const acces = autoriser(deps, 'telechargerSchemaEvaluation', entree.id)
    if (!acces.ok) return acces
    const id = EvaId.safeParse(entree.id)
    if (!id.success) return err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
    const niveau = NiveauSchema.safeParse(entree.niveau)
    if (!niveau.success) return err({ code: 'validation', chemin: 'niveau', detail: 'valeur_invalide' })
    const evaluation = await deps.index.lire(id.data)
    if (evaluation?.type !== 'evaluation') return err({ code: 'objet_introuvable', id: entree.id })
    const appId = applicationEvaluee(evaluation)
    const app = appId === null ? undefined : await deps.index.lire(appId)
    const systeme = app?.type === 'application' ? { id: app.id, titre: app.titre } : { id: '', titre: evaluation.titre }
    const contenu = schemasEvaluation(evaluation.graphe, systeme)[niveau.data]
    if (contenu === null) return err({ code: 'validation', chemin: 'niveau', detail: 'schema_indisponible' })
    const rendu = await deps.rendu.schema({ niveau: niveau.data, titre: evaluation.titre, disposition: disposer({ niveau: niveau.data, ...contenu }) })
    if (!rendu.ok) return rendu
    return ok({ nom: `${evaluation.id}-${niveau.data.toUpperCase()}.pptx`, contenu: rendu.valeur })
  }
