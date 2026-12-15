import { composerUseCases } from '@cadre/application'
import { CategorieInitiative, CodeParametre, DateIso, EnjId, GainsIdee, IdeId, IniId, LienDocumentIdee, MotifEcart, NiveauEnjeu, StatutIdee } from '@cadre/domaine'
import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import { corpsErreur, statutHttp } from './erreurs.ts'
import { decrire } from './catalogue.ts'
import { commande, lecture, type DepsRoutes } from './routes-aide.ts'

// Idéation (UX-E17, LLD docs/lld/ideation.md § 4) : une route par use case, entrées strictes, aucune règle ici. Les droits sont ceux de `AUTHENTIFIES`
// (toute personne connectée, même sans rôle) ; le hook d'authentification (`serveur.ts`) ne laisse passer une session sans rôle que sur les routes de `routes-sans-role.ts`.

const strict = z.strictObject
const nul = <T extends z.ZodType>(s: T) => s.nullable().optional()

const Enjeu = z.object({ id: EnjId, titre: z.string(), niveau: NiveauEnjeu })
const Ecart = z.object({ motif: z.string(), explication: z.string().nullable(), rattacheeA: z.string().nullable(), le: DateIso })
const Personnes = z.record(z.string(), z.object({ nom: z.string(), direction: z.string().nullable() }))
const Archive = z.object({ motif: z.enum(['manuel', 'expiration', 'fusion']), statutAvant: z.enum(['a_l_etude', 'incorporee', 'ecartee']), par: z.string(), le: DateIso })
const Ligne = z.object({
  id: IdeId, titre: z.string(), statut: StatutIdee, demandeur: z.string(), enjeux: z.array(Enjeu), gains: GainsIdee.nullable(), votes: z.number().int(), aVote: z.boolean(),
  commentaires: z.number().int(), deposeeLe: DateIso, portefeuille: z.string().nullable(), initiative: IniId.nullable(), ecart: Ecart.nullable(),
  expiration: DateIso.nullable(), archive: Archive.nullable(),
})
const SortieListe = z.object({
  lignes: z.array(Ligne), compteurs: z.object({ a_l_etude: z.number().int(), incorporee: z.number().int(), ecartee: z.number().int(), archivee: z.number().int() }),
  ongletArchivees: z.boolean(), personnes: Personnes, matchs: z.number().int(), tronquee: z.boolean(), peutDeposer: z.boolean(),
})
const Geste = z.object({ permis: z.boolean(), raison: z.enum(['role', 'statut', 'perimetre', 'sans_perimetre', 'incorporee', 'delai', 'fusion_non_annulable']).nullable() })
const SortieFiche = z.object({
  idee: z.object({
    id: IdeId, titre: z.string(), statut: StatutIdee, corps: z.string(), gains: GainsIdee.nullable(), portefeuille: z.string().nullable(), portefeuilleLibelle: z.string().nullable(), liensDocuments: z.array(LienDocumentIdee),
    documents: z.array(z.object({ nom: z.string(), chemin: z.string(), type: z.string(), origine: IdeId.nullable() })), visuel: z.string().nullable(), enjeux: z.array(Enjeu), demandeur: z.string(),
    deposeeLe: DateIso, derniereActivite: DateIso, votes: z.number().int(), aVote: z.boolean(),
    commentaires: z.array(z.object({ auteur: z.string(), date: DateIso, texte: z.string(), role: z.enum(['architecte', 'gouvernance']).nullable(), origine: IdeId.nullable() })),
    incorporation: z.object({ initiative: IniId, titre: z.string().nullable(), par: z.string(), le: DateIso, ouvrable: z.boolean() }).nullable(),
    ecart: Ecart.extend({ par: z.string(), rattacheeTitre: z.string().nullable() }).nullable(),
    expiration: DateIso.nullable(), archive: Archive.nullable(),
    fusionnees: z.array(z.object({ id: IdeId, titre: z.string() })),
    fusion: z.object({ dans: IdeId, titre: z.string().nullable(), le: DateIso, par: z.string(), annulableJusquau: DateIso, annulable: z.boolean() }).nullable(),
  }),
  gestes: z.object({ modifier: z.boolean(), soutenir: z.boolean(), commenter: z.boolean(), incorporer: Geste, ecarter: Geste, remettreALEtude: Geste, archiver: Geste, restaurer: Geste, supprimer: Geste, annulerFusion: Geste }),
  portefeuillesProposes: z.array(z.object({ code: z.string(), libelle: z.string() })),
  categories: z.array(z.string()),
  motifsEcart: z.array(z.string()),
  rattachables: z.array(z.object({ id: z.string(), titre: z.string() })),
  personnes: Personnes,
})
const SortiePioche = z.object({
  cartes: z.array(z.object({ id: IdeId, titre: z.string(), ligne: z.string(), visuel: z.string().nullable(), incorporer: z.boolean(), expiration: DateIso.nullable() })),
  restantes: z.number().int(),
})
const SortieMatchs = z.object({
  matchs: z.array(z.object({
    id: IdeId, titre: z.string(), ligne: z.string(), visuel: z.string().nullable(), affinite: z.number().int().nullable(), votes: z.number().int(), enjeux: z.array(Enjeu), portefeuille: z.string().nullable(),
  })),
})

/** Image du visuel ou document joint : base64, 2 Mo au plus pour une image (contrôlé par le use case), plus l'enveloppe JSON. */
const Fichier = strict({ nom: z.string().trim().min(1).max(255), contenuBase64: z.string().max(3_000_000) })
const decoder = (f: { nom: string; contenuBase64: string }) => ({ nom: f.nom, contenu: new Uint8Array(Buffer.from(f.contenuBase64, 'base64')) })

const champs = {
  corps: z.string().max(5000).optional(),
  gains: GainsIdee.nullable().optional(),
  enjeux: z.array(EnjId).max(5).optional(),
  portefeuille: nul(CodeParametre),
  liensDocuments: z.array(LienDocumentIdee).max(10).optional(),
}

export const enregistrerRoutesIdees = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  const tailleMax = deps.tailleMaxDocument ?? 20 * 1024 * 1024
  const corpsFichier = { bodyLimit: Math.ceil(tailleMax * 1.4) + 4096 }

  // Lectures : les routes statiques (`/ideas/stakes`, `/ideas/matcher`, `/ideas/my-matches`) passent avant `/ideas/:id`.
  lecture(serveur, deps, '/ideas', z.object({
    statut: StatutIdee.optional(), tri: z.enum(['votes', 'recentes', 'commentaires']).optional(), enjeu: EnjId.optional(), portefeuille: CodeParametre.optional(),
    demandeur: z.string().max(128).optional(), recherche: z.string().max(100).optional(),
  }), SortieListe, (c, e) => c.listerIdees(e))
  lecture(serveur, deps, '/ideas/stakes', z.object({}), z.array(Enjeu), (c) => c.enjeuxPourIdees())
  lecture(serveur, deps, '/ideas/matcher', z.object({ nombre: z.coerce.number().int().min(1).max(20).optional() }), SortiePioche, (c, e) => c.piocherIdees(e))
  lecture(serveur, deps, '/ideas/my-matches', z.object({}), SortieMatchs, (c) => c.mesMatchs())
  lecture(serveur, deps, '/ideas/:id', z.object({ id: IdeId }), SortieFiche, (c, e) => c.lireIdee(e))
  decrire(serveur, { methode: 'GET', chemin: '/ideas/:id/documents', operation: 'lireDocumentIdee', action: 'lireDocumentIdee', nature: 'lecture', sortie: 'fichier' })
  serveur.get('/ideas/:id/documents', async (req, reponse) => {
    const requete = z.object({ id: IdeId }).safeParse(req.params)
    const chemin = z.object({ chemin: z.string().min(1).max(512) }).safeParse(req.query)
    if (!requete.success || !chemin.success) return reponse.code(400).send({ erreur: { code: 'validation', chemin: 'requete', detail: 'invalide' } })
    const r = await composerUseCases({ ...deps, identite: req.identite }).lireDocumentIdee({ id: requete.data.id, chemin: chemin.data.chemin })
    if (!r.ok) return reponse.code(statutHttp(r.erreur)).send(corpsErreur(r.erreur))
    // Jamais exécuté par le navigateur : une image s'affiche, tout le reste se télécharge ; nom assaini pour l'en-tête.
    const nom = r.valeur.nom.replaceAll(/[^\w.\- ()]/g, '_')
    const image = r.valeur.type.startsWith('image/')
    return reponse.header('content-disposition', `${image ? 'inline' : 'attachment'}; filename="${nom}"`).header('x-content-type-options', 'nosniff').header('content-type', r.valeur.type).send(Buffer.from(r.valeur.contenu))
  })

  // Gestes de tous
  commande(serveur, deps, 'deposerIdee', strict({ titre: z.string(), visuel: Fichier.optional(), ...champs }), z.object({ id: IdeId }),
    (c, e) => c.deposerIdee({ ...e, ...(e.visuel === undefined ? { visuel: undefined } : { visuel: decoder(e.visuel) }) }), corpsFichier)
  commande(serveur, deps, 'modifierIdee', strict({ id: IdeId, titre: z.string().optional(), visuel: Fichier.nullable().optional(), ...champs }), z.object({ id: IdeId }),
    (c, e) => c.modifierIdee({ ...e, ...(e.visuel === undefined ? { visuel: undefined } : { visuel: e.visuel === null ? null : decoder(e.visuel) }) }), corpsFichier)
  commande(serveur, deps, 'joindreDocumentIdee', strict({ id: IdeId, nom: z.string().max(255), contenuBase64: z.string() }),
    z.object({ nom: z.string(), chemin: z.string(), type: z.string().optional(), ajoutePar: z.string(), date: DateIso }),
    (c, e) => c.joindreDocumentIdee({ id: e.id, nom: e.nom, contenu: new Uint8Array(Buffer.from(e.contenuBase64, 'base64')) }), corpsFichier)
  commande(serveur, deps, 'soutenirIdee', strict({ id: IdeId }), z.object({ votes: z.number().int(), aVote: z.boolean() }), (c, e) => c.soutenirIdee(e))
  commande(serveur, deps, 'passerIdee', strict({ id: IdeId, passee: z.boolean() }), z.object({ passee: z.boolean() }), (c, e) => c.passerIdee(e))
  commande(serveur, deps, 'commenterIdee', strict({ id: IdeId, texte: z.string() }),
    z.object({ auteur: z.string(), date: DateIso, source: z.string(), texte: z.string(), role: z.enum(['architecte', 'gouvernance']).optional() }), (c, e) => c.commenterIdee(e))

  // Gouvernance : architecte, décideur, porteur dans son périmètre (contrôlé dans le use case)
  commande(serveur, deps, 'incorporerIdee', strict({ id: IdeId, titre: z.string().max(200).optional(), portefeuille: CodeParametre, categorie: CategorieInitiative }),
    z.object({ idee: IdeId, initiative: IniId, enjeuxIgnores: z.array(EnjId) }), (c, e) => c.incorporerIdee(e))
  commande(serveur, deps, 'ecarterIdee', strict({ id: IdeId, motif: MotifEcart, explication: z.string().max(1000).nullable().optional(), rattacheeA: z.union([IniId, IdeId]).nullable().optional() }),
    z.object({ id: IdeId, statut: z.literal('ecartee') }), (c, e) => c.ecarterIdee(e))
  commande(serveur, deps, 'remettreALEtude', strict({ id: IdeId }), z.object({ id: IdeId, statut: z.literal('a_l_etude') }), (c, e) => c.remettreALEtude(e))

  // Ménage et durée de vie (I5, LLD § 5 bis) : architecte seulement, contrôlé dans le use case
  commande(serveur, deps, 'archiverIdees', strict({ ids: z.array(IdeId).length(1), motif: z.string().max(500).optional() }),
    z.object({ archivees: z.array(IdeId), ignorees: z.array(IdeId) }), (c, e) => c.archiverIdees(e))
  commande(serveur, deps, 'restaurerIdee', strict({ id: IdeId }), z.object({ id: IdeId, statut: StatutIdee }), (c, e) => c.restaurerIdee(e))
  commande(serveur, deps, 'supprimerIdee', strict({ id: IdeId, motif: z.string().max(500) }), z.object({ id: IdeId }), (c, e) => c.supprimerIdee(e))
  const Reglages = z.object({ dureeVieJours: z.number().int(), rappelJours: z.number().int() })
  lecture(serveur, deps, '/settings/ideas', z.object({}), z.object({
    reglages: Reglages, erreur: z.string().nullable(), source: z.enum(['fichier', 'defaut']),
    bornes: z.object({ dureeMin: z.number(), dureeMax: z.number(), rappelMin: z.number(), rappelMax: z.number() }),
  }), (c) => c.lireParametrageIdees())
  commande(serveur, deps, 'modifierParametrageIdees', strict({ dureeVieJours: z.number().int(), rappelJours: z.number().int() }), Reglages, (c, e) => c.modifierParametrageIdees(e), { bodyLimit: 4096 })
}
