import { AppId, dispositionDe, err, NiveauSchema, ok, schemasEvaluation, type Result } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { RenduDocuments } from '../ports/rendu-documents.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { etatSchemaApplication } from '../schemas/application.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'
import { stacksDuGraphe } from './stacks-schema.ts'

export type EntreeExporterSchemaApplication = { id: string; niveau: string }
export type SortieExporterSchemaApplication = { nom: string; contenu: Uint8Array }

/**
 * Pptx du C1 ou du C2 de l'application (UX-E19-F03, charte « Exporter en slide ») : le schéma enregistré sur l'application s'il existe
 * (UX-E22-F08, aux positions enregistrées), sinon celui calculé du graphe ; même dessin que les schémas d'initiative (`dispositionDe`, service
 * de rendu), rien n'est écrit. Refus `schema_indisponible` si ni l'un ni l'autre n'existe pour ce niveau. Tout rôle reconnu.
 */
export const exporterSchemaApplication =
  (deps: DepsRequete & { rendu: RenduDocuments; documents: StockageDocuments }) =>
  async (entree: EntreeExporterSchemaApplication): Promise<Result<SortieExporterSchemaApplication, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSchemaApplication', entree.id)
    if (!acces.ok) return acces
    const id = AppId.safeParse(entree.id)
    if (!id.success) return err({ code: 'validation', chemin: 'id', detail: 'id_invalide' })
    const niveau = NiveauSchema.safeParse(entree.niveau)
    if (!niveau.success) return err({ code: 'validation', chemin: 'niveau', detail: 'valeur_invalide' })
    const app = await deps.index.lire(id.data)
    if (app?.type !== 'application') return err({ code: 'objet_introuvable', id: entree.id })
    const enregistre = (await etatSchemaApplication(deps, app, niveau.data)).source
    const contenu = enregistre ?? schemasEvaluation(app.conformite.graphe, { id: app.id, titre: app.titre }, await stacksDuGraphe(deps, app))[niveau.data]
    if (contenu === null) return err({ code: 'validation', chemin: 'niveau', detail: 'schema_indisponible' })
    const rendu = await deps.rendu.schema({ niveau: niveau.data, titre: app.titre, disposition: dispositionDe({ niveau: niveau.data, elements: contenu.elements, relations: contenu.relations }) })
    if (!rendu.ok) return rendu
    return ok({ nom: `${app.id}-${niveau.data.toUpperCase()}.pptx`, contenu: rendu.valeur })
  }
