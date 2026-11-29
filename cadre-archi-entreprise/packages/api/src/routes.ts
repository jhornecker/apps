import {
  composerUseCases,
  type DepsApplication,
  type ErreurCommande,
  type UseCases,
} from '@cadre/application'
import {
  ActionRevue, AdrId, Commentaire, DateIso, InstanceRevue, IniId, IssueDecision, Lien, RequisAvant, RevId, Objet, ObjetId, PieceJointe, QUESTIONS_QUALIFICATION,
  RegId, StatutInitiative, CategorieInitiative, ClassementInitiative, Echeance, Valeur, SourceReponse,
  type Result,
} from '@cadre/domaine'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { z } from 'zod'
import { corpsErreur, statutHttp } from './erreurs.ts'

export type DepsRoutes = Omit<DepsApplication, 'identite'>

const sortieObjet = Objet
const optionnel = <T extends z.ZodType>(s: T) => s.optional()

/** Réponse commune : succès validé par le schéma de sortie, ou erreur traduite. */
const repondre = async <S>(
  reponse: FastifyReply,
  resultat: Result<unknown, ErreurCommande>,
  sortie: z.ZodType<S>,
  succes = 200,
): Promise<FastifyReply> => {
  if (!resultat.ok) return reponse.code(statutHttp(resultat.erreur)).send(corpsErreur(resultat.erreur))
  const valide = sortie.safeParse(resultat.valeur)
  // Une sortie hors schéma est un défaut du serveur : rien n'en sort.
  if (!valide.success) return reponse.code(500).send({ erreur: { code: 'sortie_invalide' } })
  return reponse.code(succes).send(valide.data)
}

type Schema = z.ZodType<unknown>

/**
 * Une route POST par commande : le corps est validé par zod, la route compose les use cases pour l'appelant
 * (son identité), appelle le use case et traduit le résultat. Aucune règle métier ici.
 */
const commande = <E extends Schema, S>(
  serveur: FastifyInstance,
  deps: DepsRoutes,
  nom: keyof UseCases,
  entree: E,
  sortie: z.ZodType<S>,
  appeler: (cas: UseCases, e: z.infer<E>) => Promise<Result<unknown, ErreurCommande>>,
  options: { bodyLimit?: number } = {},
): void => {
  serveur.post(`/commandes/${nom}`, { ...options }, async (req, reponse) => {
    const lu = entree.safeParse(req.body)
    if (!lu.success) {
      const [p] = lu.error.issues
      return reponse.code(400).send({ erreur: { code: 'validation', chemin: p?.path.join('.') ?? '', detail: p?.message ?? 'invalide' } })
    }
    const cas = composerUseCases({ ...deps, identite: req.identite })
    return repondre(reponse, await appeler(cas, lu.data as z.infer<E>), sortie)
  })
}

const Id = ObjetId

export const enregistrerRoutes = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const tailleMax = deps.tailleMaxDocument ?? 20 * 1024 * 1024
  const strict = z.strictObject

  // Administration et historique
  commande(serveur, deps, 'reindexer', strict({}), z.object({ objets: z.number() }), (c) => c.reindexer())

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
  serveur.get('/objets/:id/documents', async (req, reponse) => {
    const requete = z.object({ id: Id }).safeParse(req.params)
    const chemin = z.object({ chemin: z.string().min(1).max(512) }).safeParse(req.query)
    if (!requete.success || !chemin.success) return reponse.code(400).send({ erreur: { code: 'validation', chemin: 'requete', detail: 'invalide' } })
    const r = await composerUseCases({ ...deps, identite: req.identite }).telechargerPieceJointe({ id: requete.data.id, chemin: chemin.data.chemin })
    if (!r.ok) return reponse.code(statutHttp(r.erreur)).send(corpsErreur(r.erreur))
    // Jamais affiché dans le navigateur : toujours en téléchargement, nom assaini pour l'en-tête.
    const nom = r.valeur.nom.replace(/[^\w.\- ()]/g, '_')
    return reponse
      .header('content-disposition', `attachment; filename="${nom}"`)
      .header('content-type', r.valeur.type)
      .send(Buffer.from(r.valeur.contenu))
  })

  // ADR
  commande(serveur, deps, 'redigerBrouillonAdr', strict({
    titre: z.string(), decideur: z.string(), corps: optionnel(z.string()),
    initiative: optionnel(strict({ id: IniId, bloquant: z.boolean(), requisAvant: optionnel(RequisAvant) })),
    regles: optionnel(z.array(strict({ regle: RegId, action: z.enum(['cree', 'modifie', 'deroge']) }))),
  }), sortieObjet, (c, e) => c.redigerBrouillonAdr(e))
  commande(serveur, deps, 'proposerAdr', strict({ id: AdrId }), sortieObjet, (c, e) => c.proposerAdr(e))
  commande(serveur, deps, 'inscrireAdrARevue', strict({
    id: AdrId, revue: RevId, ordre: optionnel(z.number().int().min(1)), dureeMin: optionnel(z.number().int().min(1)),
  }), sortieObjet, (c, e) => c.inscrireAdrARevue(e))
  commande(serveur, deps, 'deciderAdr', strict({ id: AdrId, revue: RevId, issue: IssueDecision }), sortieObjet, (c, e) => c.deciderAdr(e))
  commande(serveur, deps, 'remplacerAdr', strict({ id: AdrId, remplacePar: AdrId }), sortieObjet, (c, e) => c.remplacerAdr(e))

  // Revues d'architecture
  commande(serveur, deps, 'planifierRevue', strict({
    instance: InstanceRevue, date: DateIso, dureeMin: z.number().int().min(1), membres: optionnel(z.array(z.string())), titre: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.planifierRevue(e))
  commande(serveur, deps, 'proposerOrdreDuJour', strict({ revue: RevId }), z.object({
    revue: RevId,
    sujets: z.array(z.object({
      type: z.enum(['adr', 'initiative']), id: z.string(), raisons: z.array(z.enum(['requis_avant', 'propose_ancien', 'derogation_echue', 'nc_majeure'])),
      statut: z.string().optional(), attenteJours: z.number().optional(), reports: z.number(), signale: z.boolean(), references: z.array(z.string()),
    })),
  }), (c, e) => c.proposerOrdreDuJour(e))
  commande(serveur, deps, 'validerOrdreDuJour', strict({
    revue: RevId,
    sujets: z.array(strict({ id: z.union([AdrId, IniId]), ordre: z.number().int().min(1), dureeMin: optionnel(z.number().int().min(1)) })),
  }), z.object({ revue: Objet, adrNonPrets: z.array(AdrId) }), (c, e) => c.validerOrdreDuJour(e))
  commande(serveur, deps, 'cloreRevue', strict({
    revue: RevId, actions: z.array(ActionRevue), compteRendu: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.cloreRevue(e))

  // Initiatives
  const valeur = Valeur.partial()
  commande(serveur, deps, 'creerInitiative', strict({
    titre: z.string(), categorie: CategorieInitiative,
    sponsor: optionnel(z.string()), porteur: optionnel(z.string()), echeance: optionnel(Echeance),
    tags: optionnel(z.array(z.string())), corps: optionnel(z.string()), valeur: optionnel(valeur),
  }), sortieObjet, (c, e) => c.creerInitiative(e))
  commande(serveur, deps, 'repondreQualification', strict({
    id: IniId, question: z.enum(QUESTIONS_QUALIFICATION), reponse: z.string().nullable(), source: optionnel(SourceReponse), valide: z.boolean(),
  }), sortieObjet, (c, e) => c.repondreQualification(e))
  commande(serveur, deps, 'lierInitiative', strict({
    id: IniId, action: z.enum(['ajouter', 'retirer']),
    lien: Lien.refine((l): l is Extract<typeof l, { type: 'vise' | 'touche' }> => l.type === 'vise' || l.type === 'touche', { message: 'lien_non_modifiable' }),
  }), sortieObjet, (c, e) => c.lierInitiative({ id: e.id, action: e.action, lien: e.lien as Extract<typeof e.lien, { type: 'vise' | 'touche' }> }))
  commande(serveur, deps, 'evaluerRegle', strict({
    id: IniId, regle: RegId, evaluation: z.enum(['conforme', 'ecart', 'a_confirmer']),
  }), sortieObjet, (c, e) => c.evaluerRegle(e))
  commande(serveur, deps, 'classerInitiative', strict({
    id: IniId, classement: ClassementInitiative, echeance: optionnel(Echeance),
  }), sortieObjet, (c, e) => c.classerInitiative(e))
  commande(serveur, deps, 'changerEtapeInitiative', strict({ id: IniId, vers: StatutInitiative }), sortieObjet, (c, e) => c.changerEtapeInitiative(e))
  commande(serveur, deps, 'renseignerValeur', strict({ id: IniId, valeur }), sortieObjet, (c, e) => c.renseignerValeur(e))

}
