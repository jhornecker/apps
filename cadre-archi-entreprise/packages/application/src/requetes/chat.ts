import { ConvId, err, IdProposition, LIGNES_PAGE_MASSE, ok, type BlocChat, type CorrespondanceValeur, type CreationProposee, type FichierChat, type Instant, type LigneCreation, type LigneMasse, type MasseProposee, type ModificationProposee, type OrigineMasse, type OrigineMasseVue, type Proposition, type QuestionTableauVue, type Result, type ResumeConversation } from '@cadre/domaine'
import { z } from 'zod'
import { limitesAffichees, SEUIL_RESUME_MASSE } from '../chat/limites.ts'
import { tourEnCours } from '../commandes/chat.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { DepsChat } from '../chat/deps.ts'
import { masseReprenable } from '../chat/masse/reprise.ts'
import { autoriser } from '../securite/autoriser.ts'

/** État du chat pour le panneau : l'assistant est-il utilisable, et dans quelles limites. Tout rôle (le panneau explique le mode dégradé). */
export type EtatChat = {
  readonly actif: boolean
  readonly limites: { readonly messageCaracteres: number; readonly messagesUtilisateur: number; readonly fichiers: number; readonly conversations: number }
}

export const lireEtatChat =
  (deps: DepsChat) =>
  async (): Promise<Result<EtatChat, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireEtatChat')
    if (!acces.ok) return acces
    return ok({
      actif: deps.conversationnel?.actif === true && deps.conversations !== undefined,
      limites: limitesAffichees(),
    })
  }

export const listerConversations =
  (deps: DepsChat) =>
  async (): Promise<Result<readonly ResumeConversation[], ErreurCommande>> => {
    const acces = autoriser(deps, 'listerConversations')
    if (!acces.ok) return acces
    if (deps.conversations === undefined) return ok([])
    const liste = await deps.conversations.lister(acces.valeur.id)
    return ok(
      liste
        .map((c) => ({ id: c.id, titre: c.titre, modifieLe: c.modifieLe, messages: c.messages.filter((m) => m.role !== 'outils').length }))
        .sort((a, b) => b.modifieLe.localeCompare(a.modifieLe)),
    )
  }

/** Message tel que le client l'affiche : ni arguments d'appel ni résultats d'outils, seulement le nom des outils consultés. */
export type MessageVue =
  | { readonly role: 'utilisateur'; readonly date: Instant; readonly texte: string; readonly fichiers: readonly string[]; /** UX-E13-L5 (A9) : le message porte un tableau collé, lu par le code et **non transmis au modèle** (mention « tableau lu par Cadre, non transmis à l'assistant »). */ readonly tableauMasque: boolean }
  | { readonly role: 'assistant'; readonly date: Instant; readonly texte: string; readonly outils: readonly string[]; readonly blocs: readonly BlocChat[]; readonly coupee: boolean }

/** Modification telle que le client la lit : sans l'empreinte ni les changements normalisés (ce que la confirmation rejoue reste au serveur). */
export type ModificationVue = Omit<ModificationProposee, 'empreinte' | 'changements'>

/** Création telle que le client la lit : sans les compléments normalisés, que la confirmation rejoue (UX-E13-L2). */
export type CreationVue = Omit<CreationProposee, 'complements'>

// --- Masse par segment (UX-E13-L4) ----------------------------------------------------------------------------------------

/**
 * Classe d'une ligne **telle que l'écran la range et la filtre** : ce que la ligne est devenue à la confirmation, sinon ce qu'elle est à l'aperçu.
 * `echec` : en conflit (modifiée par un tiers) ou refusée par sa commande ; `non_tentee` : application interrompue avant elle ; `inchangee` : rien à écrire
 * (à l'aperçu, ou déjà à la valeur cible à la confirmation) ; `modifiee` : à écrire, ou écrite. Les cinq classes **partitionnent** les lignes.
 */
export const CLASSES_LIGNE_MASSE = ['echec', 'refusee', 'non_tentee', 'modifiee', 'inchangee'] as const
export type ClasseLigneMasse = (typeof CLASSES_LIGNE_MASSE)[number]

export const classeLigneMasse = (l: Pick<LigneMasse, 'issue' | 'bilan'>): ClasseLigneMasse => {
  const statut = l.bilan?.statut ?? null
  if (statut === 'conflit' || statut === 'echec') return 'echec'
  if (l.issue === 'refusee') return 'refusee'
  if (statut === 'non_tentee') return 'non_tentee'
  return l.issue === 'inchangee' || statut === 'inchangee' ? 'inchangee' : 'modifiee'
}

/**
 * Ordre servi (décision du porteur, scénarios 17 et 18) : les lignes à regarder d'abord. À l'aperçu : refusées, modifiées, inchangées. Après le « oui » :
 * en échec ou en conflit, refusées, non tentées, modifiées, inchangées. Stable : dans chaque classe, l'ordre de la liste (`listerObjets`).
 */
export const ordonnerLignesMasse = <L extends Pick<LigneMasse, 'issue' | 'bilan'>>(lignes: readonly L[]): L[] =>
  lignes.map((l, i) => ({ l, i, r: CLASSES_LIGNE_MASSE.indexOf(classeLigneMasse(l)) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.l)

/** Nombre de lignes par classe, et au total : ce que montrent les boutons du filtre (« Modifiées (24) ») sans que le front ne compte rien. */
export type EffectifsMasse = Readonly<Record<ClasseLigneMasse | 'toutes', number>>

export const effectifsMasse = (lignes: readonly Pick<LigneMasse, 'issue' | 'bilan'>[]): EffectifsMasse => {
  const n: Record<ClasseLigneMasse | 'toutes', number> = { toutes: lignes.length, echec: 0, refusee: 0, non_tentee: 0, modifiee: 0, inchangee: 0 }
  for (const l of lignes) n[classeLigneMasse(l)]++
  return n
}

/** Ligne telle que le client la lit : sans l'empreinte ni les valeurs cibles normalisées (ce que la confirmation écrit reste au serveur). */
export type LigneMasseVue = Omit<LigneMasse, 'empreinte' | 'cibles'>

/** UX-E13-L6 : ligne à créer telle que le client la lit : sans les valeurs cibles normalisées (`cibles` reste au serveur). */
export type LigneCreationVue = Omit<LigneCreation, 'cibles'>

export const vueLigneCreation = (l: LigneCreation): LigneCreationVue => ({
  type: l.type, feuille: l.feuille, rang: l.rang, titre: l.titre, valeurs: l.valeurs, alertes: l.alertes, cree: l.cree, bilan: l.bilan,
})

export const vueLigneMasse = (l: LigneMasse): LigneMasseVue => ({
  cible: l.cible, type: l.type, rang: l.rang, titre: l.titre, issue: l.issue, raison: l.raison, motif: l.motif, champ: l.champ, valeurs: l.valeurs, bilan: l.bilan,
})

/**
 * Masse telle que le client la lit : la **première page** (100 lignes, dans l'ordre servi), le nombre de pages et les effectifs par classe ; le reste par
 * `lireLignesMasse`. Ni empreintes ni `cibles`.
 */
export type MasseVue = Omit<MasseProposee, 'lignes' | 'progresLe' | 'origine' | 'creations' | 'resolues'> & {
  /** UX-E13-L5 : pour une source, **sans** les lignes à arbitrer (`aProbleme` reste au serveur : fichier d'arbitrage et redépôt). */
  readonly origine: OrigineMasseVue
  /** Gestes servis (le client ne les déduit pas de l'état) : `arreter` seulement quand l'application tourne et que l'arrêt n'est pas déjà demandé ; `reprendre` quand `reprendreMasse` serait accepté (même décision, `masseReprenable` : interrompue ou arrêtée reprenable, ou orpheline). */
  readonly gestes: { readonly arreter: boolean; readonly reprendre: boolean; /** UX-E13-L5 : le fichier d'arbitrage est prêt à télécharger (`arbitrage = fichier` et au moins une ligne à arbitrer) ; jamais vrai pour un segment. */ readonly telecharger: boolean }
  readonly lignes: readonly LigneMasseVue[]
  /** UX-E13-L6 : première page des objets à créer (même ordre que la proposition : une section par type, dans l'ordre des dépendances), sans `cibles` ; le reste par `lireLignesMasse` (filtre `a_creer`). Les liens (`liens`) sont servis entiers. */
  readonly creations: readonly LigneCreationVue[]
  readonly pagesCreations: number
  readonly pages: number
  readonly effectifs: EffectifsMasse
  /** Servi par le code (`SEUIL_RESUME_MASSE`) : `resume` au-delà de 20 lignes (tableau replié sous « Voir le détail »), sinon `complet`. Le client ne décide pas. */
  readonly affichage: 'resume' | 'complet'
}

/** Filtre par classe de ligne (`issue` : une des cinq classes) puis page de 1 à 20. */
export const EntreeLignesMasse = z.strictObject({
  id: ConvId,
  proposition: IdProposition,
  page: z.coerce.number().int().min(1).max(20).default(1),
  /** UX-E13-L6 : `a_creer` pagine les objets à créer (`creations`) ; les autres valeurs, les lignes à mettre à jour (`lignes`). */
  issue: z.enum(['modifiee', 'inchangee', 'refusee', 'echec', 'non_tentee', 'a_creer']).optional(),
})
export type EntreeLignesMasse = z.input<typeof EntreeLignesMasse>

/** Une page de lignes ; `total` : lignes du filtre (toutes sans filtre), `pages` : pages du filtre (1 au moins). */
export type PageLignesMasse = { readonly page: number; readonly pages: number; readonly total: number; readonly lignes: readonly LigneMasseVue[]; /** UX-E13-L6 : les objets à créer de la page (filtre `a_creer`), vide pour les autres filtres. */ readonly creations: readonly LigneCreationVue[] }

/** La page `page` (à partir de 1) des lignes d'une masse, dans l'ordre servi, filtrée par classe ; hors des bornes : page vide. */
export const pageLignesMasse = (m: Pick<MasseProposee, 'lignes' | 'creations'>, page: number, issue?: ClasseLigneMasse | 'a_creer'): PageLignesMasse => {
  // UX-E13-L6 : le filtre `a_creer` pagine les objets à créer, dans l'ordre de la proposition (une section par type, dans l'ordre des dépendances).
  if (issue === 'a_creer') {
    const debutCreations = (page - 1) * LIGNES_PAGE_MASSE
    return { page, pages: Math.max(1, Math.ceil(m.creations.length / LIGNES_PAGE_MASSE)), total: m.creations.length, lignes: [], creations: m.creations.slice(debutCreations, debutCreations + LIGNES_PAGE_MASSE).map(vueLigneCreation) }
  }
  const servies = ordonnerLignesMasse(m.lignes).filter((l) => issue === undefined || classeLigneMasse(l) === issue)
  const debut = (page - 1) * LIGNES_PAGE_MASSE
  return { page, pages: Math.max(1, Math.ceil(servies.length / LIGNES_PAGE_MASSE)), total: servies.length, lignes: servies.slice(debut, debut + LIGNES_PAGE_MASSE).map(vueLigneMasse), creations: [] }
}

/** L'origine rendue au client : la source **sans** `aProbleme` (le seul endroit où une ligne à arbitrer pourrait sortir). */
export const vueOrigineMasse = (o: OrigineMasse): OrigineMasseVue => {
  if (o.genre === 'segment') return o
  const { aProbleme, ...source } = o.source
  void aProbleme
  return { genre: 'source', source }
}

/** Le fichier d'arbitrage est téléchargeable : un arbitrage par fichier, tant que la proposition n'est ni annulée ni expirée (le fichier se lit avant ou après le « oui », § 3). */
export const fichierDisponible = (m: MasseProposee, statut: Proposition['statut']): boolean =>
  m.origine.genre === 'source' && m.origine.source.arbitrage === 'fichier' && m.origine.source.aProbleme.length > 0 && statut !== 'annulee' && statut !== 'remplacee' && statut !== 'expiree'

export const vueMasse = (m: MasseProposee, statut: Proposition['statut'], reprenable: boolean): MasseVue => {
  const { lignes, pages } = pageLignesMasse(m, 1)
  return { origine: vueOrigineMasse(m.origine), comptes: m.comptes, liens: m.liens, alertes: m.alertes, infos: m.infos, traitees: m.traitees, bilan: m.bilan, arretDemande: m.arretDemande, gestes: { arreter: statut === 'en_cours' && !m.arretDemande && !reprenable, reprendre: reprenable, telecharger: fichierDisponible(m, statut) }, lignes, creations: m.creations.slice(0, LIGNES_PAGE_MASSE).map(vueLigneCreation), pagesCreations: Math.max(1, Math.ceil(m.creations.length / LIGNES_PAGE_MASSE)), pages, effectifs: effectifsMasse(m.lignes), affichage: m.lignes.length > SEUIL_RESUME_MASSE ? 'resume' : 'complet' }
}

/**
 * `modifiable` : vrai seulement pour une création d'avant L2 (sans `creation`) ; faux pour une collecte (le classeur fait foi), une
 * modification, une masse et toute création nouvelle (« Corriger » passe par le chat).
 */
/** Commande du catalogue proposée par l'assistant, telle que le client l'affiche : ni l'entrée de la route ni les empreintes. */
export type CommandeVue = Omit<NonNullable<Proposition['commande']>, 'entree' | 'empreintes'>

export type PropositionVue = Omit<Proposition, 'jeton' | 'objets' | 'modification' | 'creation' | 'masse' | 'commande'> & {
  readonly commande: CommandeVue | null
  readonly jeton: string | null
  readonly modifiable: boolean
  readonly modification: ModificationVue | null
  readonly creation: CreationVue | null
  /** Mise à jour en masse par segment (UX-E13-L4) ; nulle pour une création, une collecte et une modification. */
  readonly masse: MasseVue | null
}

export type ConversationVue = {
  readonly id: string
  readonly titre: string
  readonly creeLe: Instant
  readonly modifieLe: Instant
  /** Un tour tourne encore (le navigateur s'est peut-être déconnecté) : relire dans quelques secondes. */
  readonly enCours: boolean
  readonly messages: readonly MessageVue[]
  /** § 22 : un fichier retiré garde son rang et son nom ; `retireLe` non nul : le client affiche « fichier retiré » et plus aucun geste. */
  readonly fichiers: readonly Omit<FichierChat, 'passages'>[]
  readonly propositions: readonly PropositionVue[]
  /** Questions de valeur inconnue et choix retenus (UX-E13-L2). */
  readonly correspondances: readonly CorrespondanceValeur[]
  /** Questions directes posées par le code sur les tableaux lus (UX-E13-L5), avec leur lecture ; jamais un profil ni une cellule. */
  readonly questions: readonly QuestionTableauVue[]
}

/** Proposition telle que le client l'affiche : sans les objets bruts ; le jeton n'est rendu que tant qu'elle peut être confirmée. */
export const vueProposition = (p: Proposition, maintenant: Instant): PropositionVue => ({
  id: p.id, creeLe: p.creeLe, expireLe: p.expireLe, statut: p.statut, fondeeSurDonnees: p.fondeeSurDonnees, synthese: p.synthese, resultat: p.resultat, erreur: p.erreur,
  collecte: p.collecte, raisonAnnulation: p.raisonAnnulation, modifiable: p.collecte === null && p.modification === null && p.creation === null && p.masse === null && p.commande === null,
  commande: p.commande === null ? null : { commande: p.commande.commande, resume: p.commande.resume, sansApercu: p.commande.sansApercu, effets: p.commande.effets, differences: p.commande.differences, bilan: p.commande.bilan }, masse: p.masse === null ? null : vueMasse(p.masse, p.statut, masseReprenable(p, maintenant)), jeton: p.statut === 'en_attente' ? p.jeton : null,
  prealables: p.prealables, creation: p.creation === null ? null : { objets: p.creation.objets, bilan: p.creation.bilan },
  modification: p.modification === null ? null : { cible: p.modification.cible, type: p.modification.type, titre: p.modification.titre, lignes: p.modification.lignes, alertes: p.modification.alertes, infos: p.modification.infos, bilan: p.modification.bilan, source: p.modification.source },
})

export const lireConversation =
  (deps: DepsChat) =>
  async (entree: { id: string }): Promise<Result<ConversationVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireConversation', entree.id)
    if (!acces.ok) return acces
    const id = ConvId.safeParse(entree.id)
    if (!id.success) return err(validation('id', 'id_invalide'))
    const c = await deps.conversations?.lire(acces.valeur.id, id.data)
    if (c === undefined) return err({ code: 'objet_introuvable', id: entree.id })
    const messages: MessageVue[] = []
    for (const m of c.messages) {
      if (m.role === 'utilisateur') messages.push({ role: 'utilisateur', date: m.date, texte: m.texte, fichiers: m.fichiers, tableauMasque: m.tableau !== null })
      else if (m.role === 'assistant') messages.push({ role: 'assistant', date: m.date, texte: m.texte, outils: [...new Set(m.appels.map((a) => a.nom))], blocs: m.blocs, coupee: m.coupee })
    }
    return ok({
      id: c.id, titre: c.titre, creeLe: c.creeLe, modifieLe: c.modifieLe, enCours: tourEnCours(c, deps.horloge.maintenant()), messages,
      fichiers: c.fichiers.map((f) => ({ id: f.id, nom: f.nom, format: f.format, taille: f.taille, caracteres: f.caracteres, deposeLe: f.deposeLe, retireLe: f.retireLe })),
      // Le jeton n'est rendu qu'à son propriétaire et seulement tant que la proposition peut encore être confirmée.
      propositions: c.propositions.map((p) => vueProposition(p, deps.horloge.maintenant())),
      correspondances: c.correspondances,
      questions: c.tableaux.flatMap((t) => t.questions.map((q) => ({ ...q, lecture: t.id }))),
    })
  }

/**
 * Une page des lignes d'une masse (UX-E13-L4) : la conversation du propriétaire seulement (`objet_introuvable` sinon, `proposition_incoherente` si la
 * proposition n'est pas une masse), page de 1 à 20, filtre par classe de ligne, dans l'ordre servi ; jamais l'empreinte ni les `cibles`. Tout rôle.
 */
export const lireLignesMasse =
  (deps: DepsChat) =>
  async (entree: EntreeLignesMasse): Promise<Result<PageLignesMasse, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireLignesMasse', entree.id)
    if (!acces.ok) return acces
    const lue = EntreeLignesMasse.safeParse(entree)
    if (!lue.success) return err(validation(lue.error.issues[0]?.path.join('.') ?? '', 'entree_invalide'))
    const conversation = await deps.conversations?.lire(acces.valeur.id, lue.data.id)
    // Une conversation d'un autre utilisateur n'est jamais lue : introuvable, sans autre indice.
    const proposition = conversation?.propositions.find((p) => p.id === lue.data.proposition)
    if (proposition === undefined) return err({ code: 'objet_introuvable', id: lue.data.proposition })
    if (proposition.masse === null) return err(validation('proposition', 'proposition_incoherente'))
    return ok(pageLignesMasse(proposition.masse, lue.data.page, lue.data.issue))
  }
