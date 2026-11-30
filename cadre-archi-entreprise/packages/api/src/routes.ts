import {
  composerUseCases,
  FICHIER_TRANSCRIPTION_MAX,
  FORMATS_DOSSIER,
  MAX_CARACTERES,
  MAX_DOCUMENTS,
  NATURES_DOCUMENT,
  type DepsApplication,
  type ErreurCommande,
  type UseCases,
} from '@cadre/application'
import {
  ActionRevue, AdrId, AppId, CapId, NiveauCapacite, Commentaire, DateIso, EnjId, FamilleRegle, ForceRegle, GapId, GraviteNc, HebergementApplication, InstanceRevue, IniId,
  IssueDecision, Lien, NatureApplication, NcId, NiveauRegle, OrigineEnjeu, PrioriteGap, RequisAvant, RevId, SourceNc, StatutApplication, StatutRegle,
  ClassementTime, Criticite, VerificationRegle, Objet, ObjetId, PieceJointe, QUESTIONS_QUALIFICATION,
  RegId, StatutInitiative, CategorieInitiative, TypeObjet, ClassementInitiative, Echeance, Valeur, SourceReponse,
  ComparablesProposes, ContenuSchema, Disposition, Jurisprudence, FournisseurTranscription, Transcription, PropositionsRevue, TacheProposee, NiveauSchema, SourceSchema, LotImport, ObjetPrepare, ResumeLot, TYPES_IMPORTABLES, PreferencesNotifications, ReglagesNotifications,
  type Result,
  ok,
  TYPES_LIEN,
} from '@cadre/domaine'
import type { FastifyInstance, FastifyReply } from 'fastify'
import { z } from 'zod'
import { corpsErreur, statutHttp } from './erreurs.ts'
import { limiteStricte } from './limite.ts'
import { SortieAdrEnAttente, SortieCarteCapacites, SortieReferences, SortieFiche, SortieFlash, SortieListe, SortieMatrice, SortieMatriceTime, SortieResumes, SortieVersions } from './sorties.ts'

/** Plafond du corps d'un appel IA : 200 000 caractères au plus, jusqu'à 4 octets chacun une fois échappés, plus l'enveloppe. */
export const CORPS_MAX_IA = MAX_CARACTERES * 4 + 64 * 1024

export type DepsRoutes = Omit<DepsApplication, 'identite'>

const sortieObjet = Objet
const optionnel = <T extends z.ZodType>(s: T) => s.optional()

/** Ligne de journal d'un refus : route, code et raison seulement (jamais le corps de la requête, ni un contenu de document). */
const journaliserRefus = (reponse: FastifyReply, evenement: string, erreur: unknown): void => {
  const e = (typeof erreur === 'object' && erreur !== null ? erreur : {}) as Record<string, unknown>
  const champs = Object.fromEntries(['code', 'raison', 'chemin', 'detail'].flatMap((k) => (typeof e[k] === 'string' ? [[k, e[k]]] : [])))
  console.warn(JSON.stringify({ evenement, route: reponse.request.url.split('?')[0], statut: reponse.statusCode, ...champs }))
}

/** Réponse commune : succès validé par le schéma de sortie, ou erreur traduite. */
const repondre = async <S>(
  reponse: FastifyReply,
  resultat: Result<unknown, ErreurCommande>,
  sortie: z.ZodType<S>,
  succes = 200,
): Promise<FastifyReply> => {
  if (!resultat.ok) {
    const statut = statutHttp(resultat.erreur)
    reponse.code(statut)
    journaliserRefus(reponse, 'commande_refusee', resultat.erreur)
    return reponse.send(corpsErreur(resultat.erreur))
  }
  const valide = sortie.safeParse(resultat.valeur)
  // Une sortie hors schéma est un défaut du serveur : rien n'en sort.
  if (!valide.success) {
    reponse.code(500)
    journaliserRefus(reponse, 'sortie_invalide', { code: 'sortie_invalide' })
    return reponse.send({ erreur: { code: 'sortie_invalide' } })
  }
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
  options: { bodyLimit?: number; config?: object } = {},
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

/** Une route GET par requête : paramètres de chemin et de requête validés par zod, puis use case, puis sortie validée. */
const lecture = <E extends Schema, S>(
  serveur: FastifyInstance,
  deps: DepsRoutes,
  chemin: string,
  entree: E,
  sortie: z.ZodType<S>,
  appeler: (cas: UseCases, e: z.infer<E>) => Promise<Result<unknown, ErreurCommande>>,
): void => {
  serveur.get(chemin, async (req, reponse) => {
    const lu = entree.safeParse({ ...(req.query as object), ...(req.params as object) })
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

  // Modification à la main : champs validés par la liste blanche du type et le schéma, dans le use case
  const cibleLien = z.strictObject({ type: z.enum(TYPES_LIEN), cible: Id })
  commande(serveur, deps, 'changerStatut', strict({ id: Id, vers: z.string().max(40), empreinte: optionnel(z.string().max(32)), motif: optionnel(z.string().max(4000)) }), sortieObjet, (c, e) => c.changerStatut({ id: e.id, vers: e.vers, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }), ...(e.motif === undefined ? {} : { motif: e.motif }) }))
  commande(serveur, deps, 'gererLien', z.union([
    strict({ id: Id, action: z.literal('ajouter'), lien: Lien, empreinte: optionnel(z.string().max(32)) }),
    strict({ id: Id, action: z.literal('retirer'), lien: cibleLien, empreinte: optionnel(z.string().max(32)) }),
  ]), sortieObjet, (c, e) => c.gererLien(e.action === 'ajouter' ? { id: e.id, action: 'ajouter', lien: e.lien, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }) } : { id: e.id, action: 'retirer', lien: e.lien, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }) }))
  commande(serveur, deps, 'modifierObjet', strict({ id: Id, champs: z.record(z.string().max(64), z.unknown()), empreinte: optionnel(z.string().max(32)) }), sortieObjet, (c, e) => c.modifierObjet({ id: e.id, champs: e.champs, ...(e.empreinte === undefined ? {} : { empreinte: e.empreinte }) }))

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
  commande(serveur, deps, 'proposerAdr', strict({ id: AdrId, motif: optionnel(z.string().max(4000)) }), sortieObjet, (c, e) => c.proposerAdr(e))
  commande(serveur, deps, 'desinscrireAdr', strict({ revue: RevId, adr: AdrId }), sortieObjet, (c, e) => c.desinscrireAdr(e))
  commande(serveur, deps, 'inscrireAdrARevue', strict({
    id: AdrId, revue: RevId, ordre: optionnel(z.number().int().min(1)), dureeMin: optionnel(z.number().int().min(1)),
  }), sortieObjet, (c, e) => c.inscrireAdrARevue(e))
  const tacheNouvelle = strict({ libelle: z.string().max(4000), responsable: z.string().max(200), echeance: DateIso })
  commande(serveur, deps, 'deciderAdr', strict({
    id: AdrId, revue: optionnel(RevId), issue: IssueDecision, motif: z.string().max(4000), dateRevue: optionnel(DateIso), taches: optionnel(z.array(tacheNouvelle).max(20)),
  }), sortieObjet, (c, e) => c.deciderAdr({
    id: e.id, issue: e.issue, motif: e.motif, ...(e.revue === undefined ? {} : { revue: e.revue }), ...(e.dateRevue === undefined ? {} : { dateRevue: e.dateRevue }), ...(e.taches === undefined ? {} : { taches: e.taches }),
  }))
  commande(serveur, deps, 'gererTacheAdr', z.union([
    strict({ adr: AdrId, operation: z.literal('ajouter'), tache: tacheNouvelle }),
    strict({ adr: AdrId, operation: z.literal('modifier'), id: z.string().max(10), tache: strict({ libelle: optionnel(z.string().max(4000)), responsable: optionnel(z.string().max(200)), echeance: optionnel(DateIso) }) }),
    strict({ adr: AdrId, operation: z.literal('statut'), id: z.string().max(10), statut: z.enum(['todo', 'abandonnee', 'done']), motif: optionnel(z.string().max(4000)) }),
  ]), sortieObjet, (c, e) => c.gererTacheAdr(e as never))
  commande(serveur, deps, 'genererSlideDecision', strict({ id: AdrId }), PieceJointe, (c, e) => c.genererSlideDecision({ adr: e.id }))
  commande(serveur, deps, 'genererPackRevue', strict({ id: RevId }), PieceJointe, (c, e) => c.genererPackRevue({ revue: e.id }))
  commande(serveur, deps, 'remplacerAdr', strict({ id: AdrId, remplacePar: AdrId }), sortieObjet, (c, e) => c.remplacerAdr(e))

  // Notifications (architecte ; préférences : tout rôle)
  commande(serveur, deps, 'envoyerAlertes', strict({}), z.object({
    alertes: z.number(), alertesEnvoyees: z.number(), resumesEnvoyes: z.number(), sansAdresse: z.array(z.string()), coupes: z.number(), echecs: z.number(), interrompu: z.boolean(),
  }), (c) => c.envoyerAlertes())
  commande(serveur, deps, 'configurerNotifications', ReglagesNotifications, ReglagesNotifications, (c, e) => c.configurerNotifications(e))
  commande(serveur, deps, 'definirPreferencesNotifications', PreferencesNotifications, PreferencesNotifications, (c, e) => c.definirPreferencesNotifications(e))
  lecture(serveur, deps, '/notifications/reglages', z.object({}), ReglagesNotifications, (c) => c.lireReglagesNotifications())
  lecture(serveur, deps, '/notifications/preferences', z.object({}), PreferencesNotifications, (c) => c.lirePreferencesNotifications())

  // Revues d'architecture
  commande(serveur, deps, 'planifierRevue', strict({
    instance: InstanceRevue, date: DateIso, dureeMin: z.number().int().min(1), membres: optionnel(z.array(z.string())), titre: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.planifierRevue(e))
  commande(serveur, deps, 'proposerOrdreDuJour', strict({ revue: RevId }), z.object({
    revue: RevId,
    sujets: z.array(z.object({
      type: z.enum(['adr', 'initiative']), id: z.string(), titre: z.string(), raisons: z.array(z.enum(['requis_avant', 'propose_ancien', 'derogation_echue', 'nc_majeure', 'reporte_precedent'])), tachesOuvertes: z.number(),
      statut: z.string().optional(), attenteJours: z.number().optional(), reports: z.number(), signale: z.boolean(), references: z.array(z.string()),
    })),
  }), (c, e) => c.proposerOrdreDuJour(e))
  commande(serveur, deps, 'validerOrdreDuJour', strict({
    revue: RevId,
    sujets: z.array(strict({ id: z.union([AdrId, IniId]), ordre: z.number().int().min(1), dureeMin: optionnel(z.number().int().min(1)) })),
  }), z.object({ revue: Objet, adrNonPrets: z.array(AdrId) }), (c, e) => c.validerOrdreDuJour(e))
  commande(serveur, deps, 'cloreRevue', strict({
    revue: RevId, actions: z.array(ActionRevue).max(100), compteRendu: optionnel(z.string().max(100_000)),
  }), sortieObjet, (c, e) => c.cloreRevue(e))

  const actionRevue = ActionRevue
  commande(serveur, deps, 'gererActionRevue', z.union([
    strict({ revue: RevId, operation: z.literal('ajouter'), action: actionRevue }),
    strict({ revue: RevId, operation: z.literal('modifier'), index: z.number().int().min(0), action: actionRevue }),
    strict({ revue: RevId, operation: z.literal('retirer'), index: z.number().int().min(0) }),
  ]), sortieObjet, (c, e) => c.gererActionRevue(e))

  commande(serveur, deps, 'redigerCompteRendu', strict({ revue: RevId, compteRendu: z.string().max(100_000) }), sortieObjet, (c, e) => c.redigerCompteRendu(e))

  // Non-conformités
  commande(serveur, deps, 'ouvrirNc', strict({
    titre: z.string(), regle: RegId, concerne: z.union([IniId, AppId]), gravite: GraviteNc, source: SourceNc,
    responsable: optionnel(z.string()), echeance: optionnel(DateIso), corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.ouvrirNc(e))
  commande(serveur, deps, 'accepterNcParDerogation', strict({ nc: NcId, adr: AdrId, dateRevue: optionnel(DateIso) }), sortieObjet, (c, e) => c.accepterNcParDerogation(e))
  commande(serveur, deps, 'rattacherNcAGap', strict({ nc: NcId, gap: GapId }), sortieObjet, (c, e) => c.rattacherNcAGap(e))
  commande(serveur, deps, 'leverNc', strict({ nc: NcId }), sortieObjet, (c, e) => c.leverNc(e))

  // Référentiel
  const champsRegle = {
    titre: z.string(), niveau: NiveauRegle, force: ForceRegle, verification: VerificationRegle, critere: z.string(),
    applicabilite: z.array(z.string().regex(/^[a-z][a-z0-9_]*$/)), source: z.string().nullable(), corps: z.string(),
  }
  commande(serveur, deps, 'creerRegle', strict({
    famille: FamilleRegle, statut: optionnel(z.enum(['brouillon', 'active'])),
    ...champsRegle, applicabilite: optionnel(champsRegle.applicabilite), source: optionnel(champsRegle.source), corps: optionnel(champsRegle.corps),
  }), sortieObjet, (c, e) => c.creerRegle(e))
  commande(serveur, deps, 'modifierRegle', strict({
    id: RegId, statut: optionnel(StatutRegle),
    titre: optionnel(champsRegle.titre), niveau: optionnel(NiveauRegle), force: optionnel(ForceRegle), verification: optionnel(VerificationRegle),
    critere: optionnel(champsRegle.critere), applicabilite: optionnel(champsRegle.applicabilite), source: optionnel(champsRegle.source), corps: optionnel(champsRegle.corps),
  }), sortieObjet, (c, e) => c.modifierRegle(e))
  commande(serveur, deps, 'creerGap', strict({
    titre: z.string(), priorite: PrioriteGap, etatActuel: z.string(), etatCible: z.string(),
    enjeu: optionnel(EnjId), applications: optionnel(z.array(AppId)), corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.creerGap(e))
  commande(serveur, deps, 'creerEnjeu', strict({
    titre: z.string(), origine: OrigineEnjeu, porteur: optionnel(z.string()), indicateur: optionnel(z.string()),
    horizon: optionnel(z.number().int()), corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.creerEnjeu(e))
  commande(serveur, deps, 'creerCapacite', strict({
    titre: z.string(), niveau: NiveauCapacite, parent: optionnel(CapId), responsableMetier: optionnel(z.string()),
    maturiteActuelle: optionnel(z.number().int()), maturiteCible: optionnel(z.number().int()), criticite: optionnel(Criticite), corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.creerCapacite(e))
  const texteOuNull = optionnel(z.string().nullable())
  const note = optionnel(z.number().int().nullable())
  commande(serveur, deps, 'mettreAJourApplication', strict({
    id: AppId, titre: optionnel(z.string()), statut: optionnel(StatutApplication), domaine: texteOuNull, responsableMetier: texteOuNull,
    responsableIt: texteOuNull, nature: optionnel(NatureApplication), editeur: texteOuNull, version: texteOuNull, stack: optionnel(z.array(z.string())),
    hebergement: optionnel(HebergementApplication), finSupport: note, time: optionnel(ClassementTime.nullable()), timeJustification: texteOuNull,
    criticite: optionnel(Criticite), adequationFonctionnelle: note, santeTechnique: note, corps: optionnel(z.string()),
  }), sortieObjet, (c, e) => c.mettreAJourApplication(e))

  // Requêtes
  lecture(serveur, deps, '/objets/:id/versions', z.object({ id: Id }), SortieVersions, (c, e) => c.listerVersions(e))
  lecture(serveur, deps, '/objets/:id', z.object({ id: Id }), SortieFiche, (c, e) => c.lireFiche(e))
  lecture(serveur, deps, '/objets', z.object({ type: TypeObjet, statut: optionnel(z.string()), enjeu: optionnel(EnjId) }).catchall(z.string()), SortieListe, (c, e) => {
    const { type, statut, enjeu, ...filtres } = e
    return c.listerObjets({ type, statut, enjeu, filtres })
  })
  lecture(serveur, deps, '/flash', z.object({}), SortieFlash, (c) => c.flash())
  lecture(serveur, deps, '/carte-capacites', z.object({}), SortieCarteCapacites, (c) => c.carteCapacites())
  lecture(serveur, deps, '/matrice-time', z.object({}), SortieMatriceTime, (c) => c.matriceTime())
  lecture(serveur, deps, '/matrice-gaps', z.object({}), SortieMatrice, (c) => c.matriceGaps())
  lecture(serveur, deps, '/adr-en-attente', z.object({ groupe: z.enum(['enjeu', 'revue']) }), SortieAdrEnAttente, (c, e) => c.adrEnAttente(e))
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
  lecture(serveur, deps, '/recherche', z.object({ texte: z.string() }), SortieResumes, (c, e) => c.rechercher(e))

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

  // Import par gabarits (architecte) : le dépôt est limité plus strictement que le reste de l'API
  const tailleImport = deps.tailleMaxImport ?? 10 * 1024 * 1024
  commande(
    serveur, deps, 'importerDocuments',
    strict({ nom: z.string().max(255), contenuBase64: z.string() }),
    LotImport,
    (c, e) => c.importerDocuments({ nom: e.nom, contenu: new Uint8Array(Buffer.from(e.contenuBase64, 'base64')) }),
    { bodyLimit: Math.ceil(tailleImport * 1.4) + 4096, config: limiteStricte(5, 60_000) },
  )

  // IA embarquée : appels coûteux, donc limités plus strictement ; le corps est plafonné (413 au-delà).
  commande(
    serveur, deps, 'qualifierDepuisEdb',
    strict({
      id: IniId,
      documents: z.array(strict({ nom: z.string().max(255), nature: z.enum(NATURES_DOCUMENT), texte: z.string().max(MAX_CARACTERES) })).max(MAX_DOCUMENTS),
    }),
    z.object({
      degrade: z.boolean(),
      appliquees: z.array(z.object({ question: z.enum(QUESTIONS_QUALIFICATION), source: z.enum(NATURES_DOCUMENT), extrait: z.string() })),
      ignorees: z.array(z.enum(QUESTIONS_QUALIFICATION)),
      contradictions: z.array(z.object({ question: z.enum(QUESTIONS_QUALIFICATION), detail: z.string() })),
    }),
    (c, e) => c.qualifierDepuisEdb(e),
    { bodyLimit: CORPS_MAX_IA, config: limiteStricte(10, 60_000) },
  )
  commande(
    serveur, deps, 'genererBrouillonAdr',
    strict({ initiative: IniId, decideur: z.string().max(200), titre: optionnel(z.string().max(300)), bloquant: z.boolean(), requisAvant: optionnel(RequisAvant) }),
    z.object({ adr: Objet, degrade: z.boolean() }),
    (c, e) => c.genererBrouillonAdr(e),
    { config: limiteStricte(10, 60_000) },
  )
  // Import de documents par l'assistant (L2-E03) : jusqu'à 5 documents dans un corps plafonné, appel IA donc limite stricte
  commande(
    serveur, deps, 'extraireDepuisDocuments',
    strict({
      documents: z.array(strict({ nom: z.string().max(255), contenuBase64: z.string() })).min(1).max(MAX_DOCUMENTS),
      types: optionnel(z.array(z.enum(TYPES_IMPORTABLES)).max(TYPES_IMPORTABLES.length)),
    }),
    z.object({ degrade: z.boolean(), lot: LotImport.nullable() }),
    (c, e) => c.extraireDepuisDocuments({ documents: e.documents.map((d) => ({ nom: d.nom, contenu: new Uint8Array(Buffer.from(d.contenuBase64, 'base64')) })), ...(e.types === undefined ? {} : { types: e.types }) }),
    { bodyLimit: Math.ceil(tailleImport * 1.4) + 4096 * MAX_DOCUMENTS, config: limiteStricte(5, 60_000) },
  )
  // Schémas C1 et C2 (L2-E04) : l'assistant propose la structure, le service dessine ; générer est coûteux, donc limité
  const sortieSchema = z.object({ degrade: z.boolean(), source: SourceSchema, pieces: z.array(PieceJointe) })
  commande(
    serveur, deps, 'genererSchema',
    strict({ initiative: IniId, niveau: NiveauSchema, precision: optionnel(z.string().max(1000)) }),
    sortieSchema,
    (c, e) => c.genererSchema({ initiative: e.initiative, niveau: e.niveau, ...(e.precision === undefined ? {} : { precision: e.precision }) }),
    { config: limiteStricte(10, 60_000) },
  )
  commande(
    serveur, deps, 'regenererSchema',
    strict({ initiative: IniId, niveau: NiveauSchema, contenu: optionnel(ContenuSchema) }),
    sortieSchema,
    (c, e) => c.regenererSchema({ initiative: e.initiative, niveau: e.niveau, ...(e.contenu === undefined ? {} : { contenu: e.contenu }) }),
    { bodyLimit: 256 * 1024, config: limiteStricte(20, 60_000) },
  )
  lecture(
    serveur, deps, '/schemas/:initiative/:niveau', strict({ initiative: IniId, niveau: NiveauSchema }),
    z.object({ schema: z.object({ source: SourceSchema, disposition: Disposition, pptx: PieceJointe.nullable(), fichierSource: PieceJointe }).nullable() }),
    async (c, e) => {
      const r = await c.lireSchema(e)
      return r.ok ? ok({ schema: r.valeur }) : r
    },
  )
  // Dossier d'architecture complet (L2-E04-F02) : photographie versionnée, narration par l'assistant
  commande(
    serveur, deps, 'genererDossier',
    strict({ initiative: IniId, format: z.enum(FORMATS_DOSSIER) }),
    z.object({ degrade: z.boolean(), version: z.number().int().min(1), piece: PieceJointe }),
    (c, e) => c.genererDossier(e),
    { config: limiteStricte(10, 60_000) },
  )
  // Transcription des revues (L2-E05) : le fichier ou la réunion vient de l'architecte, le contenu reste une donnée non fiable
  commande(
    serveur, deps, 'importerTranscription',
    strict({
      revue: RevId, fournisseur: FournisseurTranscription, reunion: optionnel(z.string().max(2048)),
      fichier: optionnel(strict({ nom: z.string().max(255), contenuBase64: z.string() })),
    }),
    z.object({
      piece: PieceJointe,
      transcription: z.object({
        fournisseur: FournisseurTranscription, reference: z.string(), importeLe: DateIso, importePar: z.string(), intervenants: z.array(z.string()),
        nombreSegments: z.number().int(), empreinte: z.string(),
      }),
    }),
    (c, e) => c.importerTranscription({
      revue: e.revue, fournisseur: e.fournisseur, ...(e.reunion === undefined ? {} : { reunion: e.reunion }),
      ...(e.fichier === undefined ? {} : { fichier: { nom: e.fichier.nom, contenu: new Uint8Array(Buffer.from(e.fichier.contenuBase64, 'base64')) } }),
    }),
    { bodyLimit: Math.ceil(FICHIER_TRANSCRIPTION_MAX * 1.4) + 4096, config: limiteStricte(10, 60_000) },
  )
  lecture(
    serveur, deps, '/revues/:revue/transcription', strict({ revue: RevId }),
    z.object({ vue: z.object({ transcription: Transcription, piece: PieceJointe, empreinte: z.string() }).nullable() }),
    async (c, e) => {
      const r = await c.lireTranscriptionRevue(e)
      return r.ok ? ok({ vue: r.valeur }) : r
    },
  )
  lecture(serveur, deps, '/revues/:revue/invitation', strict({ revue: RevId }), z.object({ sujet: z.string(), texte: z.string() }), (c, e) => c.lireInvitationRevue(e))
  lecture(
    serveur, deps, '/transcriptions/fournisseurs', strict({}),
    z.object({ fournisseurs: z.array(FournisseurTranscription), defaut: FournisseurTranscription }),
    (c) => c.lireFournisseursTranscription(),
  )
  // Issues et actions proposées par l'assistant (L2-E05-F02) : l'architecte propose et valide, le décideur applique
  const vueErreurs = z.looseObject({ code: z.string() })
  commande(
    serveur, deps, 'proposerIssuesDepuisTranscription', strict({ revue: RevId }),
    z.object({ degrade: z.boolean(), propositions: PropositionsRevue.nullable() }),
    (c, e) => c.proposerIssuesDepuisTranscription(e),
    { config: limiteStricte(10, 60_000) },
  )
  commande(
    serveur, deps, 'validerPropositionsRevue',
    strict({
      revue: RevId,
      issues: z.array(strict({
        adr: AdrId, decision: z.enum(['retenir', 'ecarter']), issue: optionnel(IssueDecision), taches: optionnel(z.array(TacheProposee).max(5)), commentaire: optionnel(z.string().max(1000)),
      })).max(100),
      actions: z.array(strict({
        index: z.number().int().min(0).max(99), decision: z.enum(['retenir', 'ecarter']), libelle: optionnel(z.string().max(1000)),
        responsable: optionnel(z.string().max(200)), echeance: optionnel(z.string().max(10)),
      })).max(100),
    }),
    z.object({ propositions: PropositionsRevue, actionsAjoutees: z.number().int() }),
    (c, e) => c.validerPropositionsRevue({
      revue: e.revue,
      issues: e.issues.map((i) => ({ adr: i.adr, decision: i.decision, ...(i.issue === undefined ? {} : { issue: i.issue }), ...(i.taches === undefined ? {} : { taches: i.taches }), ...(i.commentaire === undefined ? {} : { commentaire: i.commentaire }) })),
      actions: e.actions.map((a) => ({ index: a.index, decision: a.decision, ...(a.libelle === undefined ? {} : { libelle: a.libelle }), ...(a.responsable === undefined ? {} : { responsable: a.responsable }), ...(a.echeance === undefined ? {} : { echeance: a.echeance }) })),
    }),
  )
  commande(
    serveur, deps, 'appliquerIssuesRetenues', strict({ revue: RevId }),
    z.object({ appliquees: z.array(AdrId), refusees: z.array(z.object({ adr: AdrId, erreur: vueErreurs })) }),
    (c, e) => c.appliquerIssuesRetenues(e),
  )
  lecture(
    serveur, deps, '/revues/:revue/propositions', strict({ revue: RevId }),
    z.object({ vue: z.object({ propositions: PropositionsRevue, piece: PieceJointe, obsolete: z.boolean() }).nullable() }),
    async (c, e) => {
      const r = await c.lirePropositionsRevue(e)
      return r.ok ? ok({ vue: r.valeur }) : r
    },
  )
  // Passages de la transcription importés en commentaires (L2-E05-F03)
  commande(
    serveur, deps, 'importerCommentaires',
    strict({
      revue: RevId,
      commentaires: z.array(strict({ objet: Id, segments: z.array(z.number().int().min(1).max(20_000)).min(1).max(5), note: optionnel(z.string().max(500)) })).min(1).max(20),
    }),
    z.object({
      importes: z.array(z.object({ objet: Id, segments: z.array(z.number().int()) })),
      ignores: z.array(z.object({ objet: Id, segments: z.array(z.number().int()) })),
    }),
    (c, e) => c.importerCommentaires({ revue: e.revue, commentaires: e.commentaires.map((x) => ({ objet: x.objet, segments: x.segments, ...(x.note === undefined ? {} : { note: x.note }) })) }),
  )
  // Jurisprudence (L2-E06) : lecture ouverte, proposition de l'assistant réservée à l'architecte (limite stricte)
  lecture(serveur, deps, '/jurisprudence/:id', strict({ id: Id }), Jurisprudence, (c, e) => c.lireJurisprudence(e))
  commande(
    serveur, deps, 'proposerDecisionsComparables', strict({ initiative: IniId }), ComparablesProposes,
    (c, e) => c.proposerDecisionsComparables(e),
    { config: limiteStricte(10, 60_000) },
  )
  const cleLot = strict({ lot: z.string().max(32), cle: z.string().max(64) })
  commande(serveur, deps, 'corrigerObjetImporte', strict({
    lot: z.string().max(32), cle: z.string().max(64), corrections: z.record(z.string().max(64), z.string().max(20_000)),
  }), ObjetPrepare, (c, e) => c.corrigerObjetImporte(e))
  commande(serveur, deps, 'validerObjetImporte', cleLot, ObjetPrepare, (c, e) => c.validerObjetImporte(e))
  commande(serveur, deps, 'validerObjetsImportes', strict({ lot: z.string().max(32), cles: z.array(z.string().max(64)).max(5000) }), z.object({
    integres: z.array(z.string()),
    refuses: z.array(z.object({ cle: z.string(), erreur: z.looseObject({ code: z.string() }) })),
  }), (c, e) => c.validerObjetsImportes(e))
  commande(serveur, deps, 'rejeterObjetImporte', cleLot, ObjetPrepare, (c, e) => c.rejeterObjetImporte(e))
  commande(serveur, deps, 'arbitrerObjetImporteParAdr', strict({ lot: z.string().max(32), cle: z.string().max(64), decideur: z.string().max(200), titre: optionnel(z.string().max(300)) }), ObjetPrepare, (c, e) => c.arbitrerObjetImporteParAdr({ lot: e.lot, cle: e.cle, decideur: e.decideur, ...(e.titre === undefined ? {} : { titre: e.titre }) }))
  commande(serveur, deps, 'fusionnerObjetImporte', strict({ lot: z.string().max(32), cle: z.string().max(64), avec: z.string().max(32) }), ObjetPrepare, (c, e) => c.fusionnerObjetImporte(e))
  lecture(serveur, deps, '/import/lots', z.object({}), z.array(ResumeLot), (c) => c.listerLotsImport())
  lecture(serveur, deps, '/import/lots/:lot', z.object({ lot: z.string().max(32) }), LotImport, (c, e) => c.lireLotImport(e))
  serveur.get('/gabarits/:gabarit', async (req, reponse) => {
    const lu = z.object({ gabarit: z.string().max(32), langue: z.string().max(8).optional() }).safeParse({ ...(req.query as object), ...(req.params as object) })
    if (!lu.success) return reponse.code(400).send({ erreur: { code: 'validation', chemin: 'requete', detail: 'invalide' } })
    const r = await composerUseCases({ ...deps, identite: req.identite }).obtenirGabarit(lu.data)
    if (!r.ok) return reponse.code(statutHttp(r.erreur)).send(corpsErreur(r.erreur))
    return reponse
      .header('content-disposition', `attachment; filename="${r.valeur.nom}"`)
      .header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      .send(Buffer.from(r.valeur.contenu))
  })

}
