import type { FastifyInstance } from 'fastify'
import { composerUseCases, COLONNES_MATRICE_GAPS, PORTEES_MATRICE_GAPS, SIGNAUX_LISTE } from '@cadre/application'
import { DateIso, NiveauCapacite, EnjId, StatutBudget, StatutInitiative, TypeObjet, Priorite, CodeParametre } from '@cadre/domaine'
import { z } from 'zod'
import { SortieDecisionsEnAttente, SortieCarteCapacites, SortieReferences, SortieFiche, SortieFlash, SortieFlashProfil, SortieNoterVisite, SortieListe, SortieMatrice, SortieArbreEnjeux, SortieApercuDepreciationEnjeu, SortieMatriceTime, SortieHistoriqueObjet, SortieResumes, SortieVersions } from './sorties.ts'
import { decrire } from './catalogue.ts'
import { lecture, repondre } from './routes-aide.ts'
import type { DepsRoutes } from './routes-aide.ts'
import { listeCsv, optionnel, Id } from './routes-communs.ts'

export const enregistrerRoutesLectures = (serveur: FastifyInstance, deps: DepsRoutes): void => {
  // Requêtes
  lecture(serveur, deps, '/objects/:id/versions', z.object({ id: Id }), SortieVersions, (c, e) => c.listerVersions(e))
  lecture(serveur, deps, '/objects/:id/history', z.object({ id: Id, limite: optionnel(z.coerce.number().int()), canal: optionnel(z.literal('assistant')) }), SortieHistoriqueObjet, (c, e) => c.lireHistoriqueObjet({ id: e.id, limite: e.limite, canal: e.canal }))
  lecture(serveur, deps, '/objects/:id', z.object({ id: Id }), SortieFiche, (c, e) => c.lireFiche(e))
  // `signal`, `finSupportAvant` et `statutBudget` sont des paramètres nommés (calculé par le serveur), pas un filtre de colonne : il ne tombe pas dans le catchall.
  lecture(serveur, deps, '/objects', z.object({ type: TypeObjet, statut: optionnel(z.string()), enjeu: optionnel(EnjId), signal: optionnel(z.enum(SIGNAUX_LISTE)), finSupportAvant: optionnel(DateIso), statutBudget: optionnel(z.enum([...StatutBudget.options, 'aucun'])) }).catchall(z.string()), SortieListe, (c, e) => {
    const { type, statut, enjeu, signal, finSupportAvant, statutBudget, ...filtres } = e
    return c.listerObjets({ type, statut, enjeu, signal, finSupportAvant, statutBudget, filtres })
  })
  lecture(serveur, deps, '/stakes/tree', z.strictObject({}), SortieArbreEnjeux, (c) => c.lireArbreEnjeux())
  lecture(serveur, deps, '/stakes/:id/deprecation/preview', z.object({ id: EnjId }), SortieApercuDepreciationEnjeu, (c, e) => c.apercuDepreciationEnjeu(e))
  lecture(serveur, deps, '/flash', z.object({}), SortieFlash, (c) => c.flash())
  // Flash par profil (LLD flash-profil) : aucun paramètre (un paramètre `profil` est ignoré), le profil vient des rôles de la session ; ajout en fin de bloc
  lecture(serveur, deps, '/flash-profile', z.object({}), SortieFlashProfil, (c) => c.flashProfil())
  // Dernière visite (RG-FLP-06) : le front appelle cette route une fois le Flash affiché ; aucun corps utile (le jour vient de l'horloge, la personne de la session)
  decrire(serveur, { methode: 'POST', chemin: '/flash-profile/visit', operation: 'noterVisite', action: 'noterVisite', nature: 'commande' })
  serveur.post('/flash-profile/visit', { bodyLimit: 1024 }, async (req, reponse) => {
    const corps = z.strictObject({}).safeParse(req.body ?? {})
    if (!corps.success) return reponse.code(400).send({ erreur: { code: 'validation', chemin: corps.error.issues[0]?.path.join('.') ?? '', detail: 'invalide' } })
    return repondre(reponse, await composerUseCases({ ...deps, identite: req.identite }).noterVisite(corps.data), SortieNoterVisite, 200, deps.extensions)
  })
  lecture(serveur, deps, '/capability-map', z.object({}), SortieCarteCapacites, (c) => c.carteCapacites())
  lecture(serveur, deps, '/time-matrix', z.object({}), SortieMatriceTime, (c) => c.matriceTime())
  // Matrice des gaps : colonnes, gaps et filtres (listes séparées par des virgules) calculés par le serveur ; un paramètre inconnu est refusé
  lecture(serveur, deps, '/gaps-matrix', z.strictObject({
    colonnes: optionnel(z.enum(COLONNES_MATRICE_GAPS)), portee: optionnel(z.enum(PORTEES_MATRICE_GAPS)),
    portefeuilles: optionnel(listeCsv(CodeParametre)), statuts: optionnel(listeCsv(StatutInitiative)), priorites: optionnel(listeCsv(Priorite)),
  }), SortieMatrice, (c, e) => c.matriceGaps(e))
  lecture(serveur, deps, '/pending-decisions', z.object({ groupe: z.enum(['enjeu', 'instance']) }), SortieDecisionsEnAttente, (c, e) => c.decisionsEnAttente(e))
  // Suggestions d'un champ de recherche d'objet lié : types obligatoires (`types=regle,gap`), statuts facultatifs, 20 résultats au plus.
  const liste = (max: number) => z.string().max(200).transform((v) => v.split(',').map((x) => x.trim()).filter((x) => x !== '')).pipe(z.array(z.string()).max(max))
  lecture(serveur, deps, '/references', z.object({
    texte: z.string().max(100).default(''),
    types: liste(8).pipe(z.array(TypeObjet).min(1)),
    statuts: liste(10).optional(),
    limite: z.coerce.number().int().min(1).max(20).optional(),
    niveaux: liste(4).pipe(z.array(NiveauCapacite)).optional(),
    pour: z.literal('ordre_du_jour').optional(),
  }), SortieReferences, (c, e) => c.chercherReferences({
    texte: e.texte, types: e.types, ...(e.statuts === undefined ? {} : { statuts: e.statuts }), ...(e.limite === undefined ? {} : { limite: e.limite }), ...(e.niveaux === undefined ? {} : { niveaux: e.niveaux }), ...(e.pour === undefined ? {} : { pour: e.pour }),
  }))
  lecture(serveur, deps, '/search', z.object({ texte: z.string() }), SortieResumes, (c, e) => c.rechercher(e))
}
