import type { FastifyInstance } from 'fastify'
import { composerUseCases } from '@cadre/application'
import { Commentaire, DecisionId, DocumentDecision, IniId, Objet, PieceJointe, TypeDocumentGouvernance } from '@cadre/domaine'
import { z } from 'zod'
import { corpsErreur, statutHttp } from './erreurs.ts'
import { decrire } from './catalogue.ts'
import { commande } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { Id } from './routes-communs.ts'

export const enregistrerRoutesDocuments = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const strict = z.strictObject
  const tailleMax = deps.tailleMaxDocument ?? 20 * 1024 * 1024
  // Commentaires et pièces jointes
  commande(serveur, deps, 'ajouterCommentaire', strict({ id: Id, texte: z.string() }), Commentaire, (c, e) => c.ajouterCommentaire(e))
  commande(
    serveur, deps, 'joindreDocument',
    strict({ id: Id, nom: z.string().max(255), contenuBase64: z.string() }),
    PieceJointe,
    (c, e) => c.joindreDocument({ id: e.id, nom: e.nom, contenu: new Uint8Array(Buffer.from(e.contenuBase64, 'base64')) }),
    // Base64 : un tiers de plus que le fichier, plus l'enveloppe JSON.
    { bodyLimit: Math.ceil(tailleMax * 1.4) + 4096 },
  )
  // Document de gouvernance déposé en fichier (UX-E40) : même enveloppe base64 que `joindreDocument`.
  commande(
    serveur, deps, 'deposerDocumentGouvernance',
    strict({ initiative: IniId, type: TypeDocumentGouvernance, nom: z.string().max(255), contenuBase64: z.string() }),
    Objet,
    (c, e) => c.deposerDocumentGouvernance({ initiative: e.initiative, type: e.type, nom: e.nom, contenu: new Uint8Array(Buffer.from(e.contenuBase64, 'base64')) }),
    { bodyLimit: Math.ceil(tailleMax * 1.4) + 4096 },
  )
  decrire(serveur, { methode: 'GET', chemin: '/objects/:id/documents', operation: 'telechargerPieceJointe', action: 'telechargerPieceJointe', nature: 'lecture', sortie: 'fichier' })
  serveur.get('/objects/:id/documents', async (req, reponse) => {
    const requete = z.object({ id: Id }).safeParse(req.params)
    const chemin = z.object({ chemin: z.string().min(1).max(512) }).safeParse(req.query)
    if (!requete.success || !chemin.success) return reponse.code(400).send({ erreur: { code: 'validation', chemin: 'requete', detail: 'invalide' } })
    const r = await composerUseCases({ ...deps, identite: req.identite }).telechargerPieceJointe({ id: requete.data.id, chemin: chemin.data.chemin })
    if (!r.ok) return reponse.code(statutHttp(r.erreur)).send(corpsErreur(r.erreur))
    // Jamais affiché dans le navigateur : toujours en téléchargement, nom assaini pour l'en-tête.
    const nom = r.valeur.nom.replaceAll(/[^\w.\- ()]/g, '_')
    return reponse
      .header('content-disposition', `attachment; filename="${nom}"`)
      .header('content-type', r.valeur.type)
      .send(Buffer.from(r.valeur.contenu))
  })

  // Dossier présenté d'une décision (UX-E35 § 4.4 et 4.6) : dépôt d'un pptx (base64 comme les pièces jointes : le BFF relève le plafond de corps du chemin), téléchargement en pièce jointe.
  commande(
    serveur, deps, 'deposerDossierPresente',
    strict({ decision: DecisionId, nom: z.string().max(255), contenuBase64: z.string() }),
    strict({ piece: PieceJointe, document: DocumentDecision, passages: z.number() }),
    (c, e) => c.deposerDossierPresente({ decision: e.decision, nom: e.nom, contenu: new Uint8Array(Buffer.from(e.contenuBase64, 'base64')) }),
    { bodyLimit: Math.ceil(tailleMax * 1.4) + 4096 },
  )
  decrire(serveur, { methode: 'GET', chemin: '/decisions/:id/presented-file', operation: 'telechargerDossierPresente', action: 'telechargerDossierPresente', nature: 'lecture', sortie: 'fichier' })
  serveur.get('/decisions/:id/presented-file', async (req, reponse) => {
    const requete = z.object({ id: DecisionId }).safeParse(req.params)
    if (!requete.success) return reponse.code(400).send({ erreur: { code: 'validation', chemin: 'requete', detail: 'invalide' } })
    const r = await composerUseCases({ ...deps, identite: req.identite }).telechargerDossierPresente({ decision: requete.data.id })
    if (!r.ok) return reponse.code(statutHttp(r.erreur)).send(corpsErreur(r.erreur))
    // Un document `lien` : le lien https, jamais suivi par le serveur.
    if (r.valeur.nature === 'lien') return reponse.send({ nature: 'lien', url: r.valeur.url, libelle: r.valeur.libelle })
    // Jamais affiché dans le navigateur : toujours en téléchargement, nom assaini pour l'en-tête.
    const nom = r.valeur.nom.replaceAll(/[^\w.\- ()]/g, '_')
    return reponse
      .header('content-disposition', `attachment; filename="${nom}"`)
      .header('content-type', r.valeur.type)
      .send(Buffer.from(r.valeur.contenu))
  })
}
