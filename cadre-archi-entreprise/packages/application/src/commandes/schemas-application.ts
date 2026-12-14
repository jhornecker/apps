import { AppId, empreintesFlux, err, NiveauSchema, ok, schemasEvaluation, type Application, type ContenuSchema, type Result, type SourceSchema } from '@cadre/domaine'
import { joindrePiecesGenerees } from '../documents/pieces-generees.ts'
import { etatSchemaApplication, nomSourceSchemaApplication } from '../schemas/application.ts'
import { sourceVersMarkdown } from '../schemas/source.ts'
import { autoriser } from '../securite/autoriser.ts'
import { charger, validation, type ErreurCommande } from './commun.ts'
import { proposerMiseEnPage, type PositionSchema, type ResultatMiseEnPage } from './schemas-mise-en-page.ts'
import { decoderReconstruction, reconstruireSchema, type ResultatReconstruction } from './schemas-import.ts'
import { contenuEditeurValide, type DepsSchemas } from './schemas.ts'

// Schéma C1 / C2 propre à une application (UX-E22-F08, LLD docs/lld/editeur-graphe-c1c2.md § 2.10) : le même éditeur que l'initiative,
// une face seulement (pas de cible), enregistré en pièce jointe de l'application. La cible d'une initiative n'y touche jamais.

const refus = (chemin: string, detail: string): Result<never, ErreurCommande> => err(validation(chemin, detail))

/** Droit, identifiant, niveau et application : contrôles communs aux trois commandes, dans cet ordre. */
const preparer = async (
  deps: DepsSchemas, action: 'enregistrerSchemaApplication' | 'proposerMiseEnPageSchemaApplication' | 'reconstruireSchemaApplicationDepuisFichier', id: string, niveau: string,
): Promise<Result<{ auteur: string; app: Application; niveau: NiveauSchema }, ErreurCommande>> => {
  const acces = autoriser(deps, action, id)
  if (!acces.ok) return acces
  if (!AppId.safeParse(id).success) return refus('id', 'id_invalide')
  const n = NiveauSchema.safeParse(niveau)
  if (!n.success) return refus('niveau', 'niveau_inconnu')
  const app = await charger(deps.depot, id, 'application')
  if (!app.ok) return app
  return ok({ auteur: acces.valeur.id, app: app.valeur, niveau: n.data })
}

export type EntreeEnregistrerSchemaApplication = { id: string; niveau: NiveauSchema; revision: number; contenu: ContenuSchema }
export type ResultatEnregistrerSchemaApplication = { source: SourceSchema; revision: number }

/**
 * Enregistre le schéma C1 ou C2 d'une application depuis l'éditeur (architecte). Mêmes contrôles de contenu que l'initiative (zod, règles du niveau,
 * applications citées), contrôle de version sous verrou (`conflit_version`, 409). La source est écrite en `manuel`, révision + 1 ; la genèse de la
 * première écriture est « faits » (l'éditeur part du schéma calculé). Les empreintes des flux du référentiel du moment sont gardées : un flux
 * apparu ensuite sera signalé, un flux retiré à la main ne le sera pas. Aucun pptx stocké (« Exporter en slide » dessine à la demande).
 */
export const enregistrerSchemaApplication =
  (deps: DepsSchemas) =>
  async (entree: EntreeEnregistrerSchemaApplication): Promise<Result<ResultatEnregistrerSchemaApplication, ErreurCommande>> => {
    const p = await preparer(deps, 'enregistrerSchemaApplication', entree.id, entree.niveau)
    if (!p.ok) return p
    const { auteur, app, niveau } = p.valeur
    if (!Number.isInteger(entree.revision) || entree.revision < 0) return refus('revision', 'revision_invalide')
    const contenu = await contenuEditeurValide(deps, niveau, entree.contenu)
    if (!contenu.ok) return contenu
    const conflit = (courante: { revision: number; par: string }): Result<null, ErreurCommande> =>
      courante.revision === entree.revision ? ok(null) : err({ code: 'conflit_version', revision: courante.revision, par: courante.par })
    const avant = await etatSchemaApplication(deps, app, niveau)
    const premier = conflit(avant)
    if (!premier.ok) return premier
    const aujourdhui = deps.horloge.aujourdhui()
    const referentiel = schemasEvaluation(app.conformite.graphe, { id: app.id, titre: app.titre })[niveau]
    const source: SourceSchema = {
      niveau, titre: `${niveau.toUpperCase()} · ${app.titre}`.slice(0, 200), origine: 'manuel', genereLe: aujourdhui,
      elements: contenu.valeur.elements, relations: contenu.valeur.relations, face: 'actuel',
      genese: avant.source?.genese ?? { origine: 'faits', le: aujourdhui }, revision: avant.revision + 1, fluxReferentiel: empreintesFlux(referentiel),
    }
    // Sous verrou, l'application est relue : la révision est vérifiée une seconde fois (deux enregistrements simultanés).
    const pieces = await joindrePiecesGenerees(
      deps, app.id, 'application', [{ nom: nomSourceSchemaApplication(niveau, app.id), extension: '.md', contenu: sourceVersMarkdown(source) }], auteur,
      async (objet) => (objet.type === 'application' ? conflit(await etatSchemaApplication(deps, objet, niveau)) : ok(null)),
    )
    return pieces.ok ? ok({ source, revision: source.revision }) : pieces
  }

export type EntreeProposerMiseEnPageSchemaApplication = {
  id: string
  niveau: NiveauSchema
  contenu: ContenuSchema
  consigne?: string | undefined
  precedente?: readonly PositionSchema[] | undefined
}

/** Mise en page proposée pour le schéma d'une application (architecte) : le cœur `proposerMiseEnPage`, l'application comme objet tracé. N'écrit rien. */
export const proposerMiseEnPageSchemaApplication =
  (deps: DepsSchemas) =>
  async (entree: EntreeProposerMiseEnPageSchemaApplication): Promise<Result<ResultatMiseEnPage, ErreurCommande>> => {
    const p = await preparer(deps, 'proposerMiseEnPageSchemaApplication', entree.id, entree.niveau)
    if (!p.ok) return p
    return proposerMiseEnPage(deps, {
      auteur: p.valeur.auteur, objet: p.valeur.app.id, niveau: p.valeur.niveau, contenu: entree.contenu, consigne: entree.consigne, precedente: entree.precedente,
    })
  }

export type EntreeReconstruireSchemaApplication = { id: string; niveau: NiveauSchema; fichier: string; diapositive?: number | undefined; consigne?: string | undefined }

/** Refaire le schéma d'une application depuis une image ou une diapositive (architecte) : le cœur `reconstruireSchema`, l'application comme objet tracé. N'écrit rien. */
export const reconstruireSchemaApplicationDepuisFichier =
  (deps: DepsSchemas) =>
  async (entree: EntreeReconstruireSchemaApplication): Promise<Result<ResultatReconstruction, ErreurCommande>> => {
    const p = await preparer(deps, 'reconstruireSchemaApplicationDepuisFichier', entree.id, entree.niveau)
    if (!p.ok) return p
    const octets = decoderReconstruction(entree.fichier)
    if (!octets.ok) return octets
    return reconstruireSchema(deps, {
      auteur: p.valeur.auteur, objet: p.valeur.app.id, niveau: p.valeur.niveau, fichier: { octets: octets.valeur, diapositive: entree.diapositive }, consigne: entree.consigne,
    })
  }
