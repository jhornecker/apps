import type { ObjetApi } from '~/utils/fiches/types'
import type { TypeObjet } from '~/composables/useI18nStatut'
import { NIVEAUX, NIVEAU_PARENT, type NiveauCapacite } from '~/utils/capacites'
import { configDecision } from '~/utils/decision'
import type { Geste } from '~/utils/notation'
import { decoderPersonne, decoderPersonnes } from '~/utils/personnes'

/**
 * Actions de fiche et créations de liste, décrites par configuration : quelle commande, quels champs, quelles valeurs
 * imposées, quels rôles, dans quel état. Le front masque ; le contrôle des rôles et des états reste dans les use cases.
 */
export type Role = 'architecte' | 'decideur' | 'porteur' | 'lecteur'
/**
 * `reference` : désigne un objet **existant** du référentiel, par une recherche libre à autocomplétion (jamais un ID tapé de
 * mémoire). `id` : l'identifiant d'un objet **à créer** (saisi). */
export type KindChamp = 'texte' | 'long' | 'choix' | 'nombre' | 'date' | 'booleen' | 'id' | 'reference' | 'liste' | 'personne' | 'personnes' | 'heure'

export type ChampForm = {
  /** Chemin pointé dans le corps de la commande (`lien.cible`). */
  cle: string
  kind: KindChamp
  requis?: boolean
  /** Options d'un `choix` (codes neutres) ; libellés dans `choix.<espace>.<code>`. */
  options?: readonly string[]
  espace?: string
  /** Exemple d'ID attendu, en aide à la saisie (`id`). */
  exemple?: string
  /** `reference` : types d'objets proposés (au moins un). */
  types?: readonly TypeObjet[]
  /** `choix` : options réservées à l'extension Architecture, retirées tant qu'elle est inactive (`appliquerExtensions`). */
  reservees?: readonly string[]
  /** `reference` : statuts proposés (tous si absent), p. ex. les séances à venir. */
  statuts?: readonly string[]
  /** `reference` : valeurs littérales proposées en plus des objets (`fin_instruction`), envoyées telles quelles. */
  fixes?: readonly string[]
  /** Champ affiché (et pris en compte) seulement si un autre champ du formulaire a l'une de ces valeurs : p. ex. les tâches d'un report. */
  visibleSi?: { cle: string; valeurs: readonly string[] }
  /** `choix` dont les options dépendent d'un autre champ du formulaire (`cle`) : p. ex. la valeur d'un classement ou d'un statut selon le champ visé. */
  dependDe?: { cle: string; options: Readonly<Record<string, readonly string[]>> }
  /**
   * `reference` de capacité dont le niveau proposé dépend d'un autre champ (`cle`) : p. ex. le parent d'un îlot est un quartier.
   * `parNiveau` : valeur du champ → niveau de capacité proposé. Changer le champ efface la valeur retenue.
   */
  niveauParent?: { cle: string; parNiveau: Readonly<Record<string, string>> }
  /** Valeur initiale (correction d'un import : la valeur actuelle). */
  defaut?: string
  /** `choix` dont les codes sont des nombres (mois de début) : la valeur retenue part en nombre dans le corps. */
  numerique?: boolean
  /** Champ préréglé par l'écran qui ouvre le formulaire : affiché en lecture seule, valeur = `defaut`. */
  verrouille?: boolean
  /** `reference` verrouillée : libellé de l'objet désigné par `defaut` (affiché « ID · libellé »). */
  libelleDefaut?: string
}

export type ActionConfig = {
  cle: string
  commande: string
  roles: readonly Role[]
  champs: readonly ChampForm[]
  /** Valeurs imposées (chemins pointés) : jamais saisies. */
  constantes?: Readonly<Record<string, unknown>>
  /** Chemin qui reçoit l'ID de l'objet de la fiche (défaut `id`). */
  champId?: string | null
  /** Message propre à un code d'erreur du serveur : code → clé i18n (p. ex. `objet_deja_existant` pour un exercice dont l'année est prise). */
  erreurs?: Readonly<Record<string, string>>
  /** Types d'objets dont le titre doit rester unique : le formulaire refuse un titre déjà pris (comparaison sans casse) avant d'envoyer. */
  titreUniqueParmi?: readonly TypeObjet[]
  /** Seconde commande envoyée juste après la première (p. ex. créer un écart puis le rattacher à la non-conformité) : elle reçoit le résultat de la première. */
  /** La commande renvoie un fichier (nom, type, contenuBase64) : on le télécharge sans rien enregistrer. */
  telecharge?: boolean
  puis?: (resultat: unknown, idObjet: string | undefined) => { commande: string; corps: Record<string, unknown> } | undefined
  /** Action réservée à une extension : masquée tant qu'elle est inactive. */
  extension?: 'architecture'
  visible?: (objet: ObjetApi) => boolean
  /** Dernière mise en forme du corps avant l'envoi (p. ex. une tâche saisie en un bloc devient une liste). */
  transformer?: (corps: Record<string, unknown>) => Record<string, unknown>
  /**
   * Gestes annoncés par le serveur selon la valeur d'un champ (`cle`) : une valeur refusée rend l'envoi désactivé avec sa raison
   * (`BoutonGeste`) ; p. ex. accepter une porte B franchie sans valeur déclarée (UX-E08-F02, RG-VPB-06). Le serveur revalide.
   */
  gestes?: { cle: string; parValeur: Readonly<Record<string, Geste>> }
}

const ARCH: readonly Role[] = ['architecte']
/** Types de décision et d'instance (codes du domaine) ; ceux de l'extension Architecture sont retirés tant qu'elle est inactive. */
const TYPES_DECISION = ['arbitrage', 'porte', 'avis_architecture', 'adr'] as const
const TYPES_DECISION_ARCHITECTURE = ['adr'] as const
// `arbitrage_budgetaire` (extension Budget) n'est volontairement pas proposé ici : une décision de ce type n'est créée que par l'acte d'un snapshot (F04).
const TYPES_INSTANCE = ['comite_dsi', 'revue_architecture', 'comite_mep', 'comite_investissement'] as const
const TYPES_INSTANCE_ARCHITECTURE = ['revue_architecture'] as const
export const EXTENSIONS_TOUTES: readonly string[] = ['architecture']
const ARCH_PORTEUR: readonly Role[] = ['architecte', 'porteur']

const requis = (c: ChampForm): ChampForm => ({ ...c, requis: true })
const choix = (cle: string, espace: string, options: readonly string[], r = true): ChampForm => ({ cle, kind: 'choix', espace, options, ...(r ? { requis: true } : {}) })

/** Niveaux qui ont un parent, et niveau du parent de chacun (formulaire de création d'une capacité). */
const NIVEAUX_AVEC_PARENT = NIVEAUX.filter((n) => NIVEAU_PARENT[n] !== null)
const PARENT_PAR_NIVEAU: Readonly<Record<string, string>> = Object.fromEntries(
  NIVEAUX_AVEC_PARENT.flatMap((n: NiveauCapacite) => {
    const parent = NIVEAU_PARENT[n]
    return parent === null ? [] : [[n, parent] as const]
  }),
)

export const ACTIONS: Readonly<Record<TypeObjet, readonly ActionConfig[]>> = {
  initiative: [
    { cle: 'reactiver', commande: 'reactiverInitiative', roles: ARCH, champs: [], visible: (o) => o.statut === 'abandonnee' },
    { cle: 'ouvrir_nc', commande: 'ouvrirNc', roles: ARCH, champId: 'concerne', champs: [requis({ cle: 'titre', kind: 'texte' }), requis({ cle: 'regle', kind: 'reference', types: ['regle'] }), choix('gravite', 'gravite', ['mineure', 'moyenne', 'majeure']), choix('source', 'source', ['instruction', 'audit'])] },
  ],
  decision: [
    // Décision : par la configuration commune (`utils/decision.ts`), en séance depuis l'ordre du jour ou hors séance depuis la fiche.
    { ...configDecision(), champs: [{ cle: 'revue', kind: 'reference', types: ['instance'], statuts: ['ordre_du_jour_valide'] }, ...configDecision().champs.map((c) => (c.cle === 'issue' ? { ...c, options: ['accepte', 'refuse', 'reporte', 'complement_demande'] } : c))], visible: (o) => o.statut === 'soumise' || o.statut === 'acceptee' },
    { cle: 'generer_slide', commande: 'genererSlideDecision', roles: ARCH, champs: [] },
    { cle: 'telecharger_slide', commande: 'exporterSlideDecision', roles: ARCH, champs: [], telecharge: true },
    { cle: 'remplacer', commande: 'remplacerAdr', roles: ARCH, champs: [requis({ cle: 'remplacePar', kind: 'reference', types: ['decision'] })], visible: (o) => o.statut === 'acceptee' },
  ],
  nc: [
    { cle: 'creer_gap_nc', commande: 'creerGap', roles: ARCH, champId: null, champs: [requis({ cle: 'titre', kind: 'texte' }), choix('priorite', 'priorite', ['basse', 'moyenne', 'haute']), requis({ cle: 'etatActuel', kind: 'long' }), requis({ cle: 'etatCible', kind: 'long' })], puis: (r, nc) => { const gap = (r as { id?: unknown } | null)?.id; return typeof gap === 'string' && nc !== undefined ? { commande: 'rattacherNcAGap', corps: { nc, gap } } : undefined }, visible: (o) => o.statut !== 'levee' },
    { cle: 'rattacher_gap', commande: 'rattacherNcAGap', roles: ARCH, champId: 'nc', champs: [requis({ cle: 'gap', kind: 'reference', types: ['gap'] })], visible: (o) => o.statut !== 'levee' },
    { cle: 'accepter_par_adr', commande: 'accepterNcParAdr', roles: ['decideur'], champId: 'nc', champs: [requis({ cle: 'adr', kind: 'reference', types: ['decision'] }), { cle: 'dateRevue', kind: 'date' }], visible: (o) => o.statut === 'ouverte' },
  ],
  regle: [
  ],
  application: [
  ],
  enjeu: [],
  capacite: [
    // Créer l'écart depuis la capacité : il est créé, puis rattaché (lien « porte sur ») à cette capacité.
    { cle: 'creer_gap_capacite', commande: 'creerGap', roles: ARCH, champId: null, champs: [requis({ cle: 'titre', kind: 'texte' }), choix('priorite', 'priorite', ['basse', 'moyenne', 'haute']), requis({ cle: 'etatActuel', kind: 'long' }), requis({ cle: 'etatCible', kind: 'long' })], puis: (r, capacite) => { const gap = (r as { id?: unknown } | null)?.id; return typeof gap === 'string' && capacite !== undefined ? { commande: 'gererLien', corps: { id: gap, action: 'ajouter', lien: { type: 'porte_sur', cible: capacite } } } : undefined }, visible: (o) => o.statut === 'active' },
  ],
  gap: [],
  // Aucune action en L1 : les écrans de l'exercice viennent après la maquette (UX-E04).
  exercice: [],
  technologie: [],
  // Données maîtres : leurs gestes ont leur écran (`pages/donnees-maitres/`), pas la fiche générique.
  donnee_maitre: [],
  instance: [
    // L'inscription d'une décision se fait par le « + » de la liste « Décisions inscrites » (`utils/liens.ts`), plus par un bouton en tête de fiche.
    { cle: 'generer_pack', commande: 'genererPackRevue', roles: ARCH, champs: [] },
  ],
}

/** Créations proposées par les listes (une par rubrique). `champId` absent : rien n'est imposé. */
export const CREATIONS: Readonly<Record<string, ActionConfig>> = {
  initiative: { cle: 'creer_initiative', commande: 'creerInitiative', roles: ARCH_PORTEUR, champs: [requis({ cle: 'titre', kind: 'texte' }), choix('categorie', 'categorie', ['nouveau_produit', 'evolution', 'remplacement', 'tactique'])] },
  decision: { cle: 'creer_decision', commande: 'redigerBrouillonDecision', roles: ARCH, champs: [{ ...choix('typeDecision', 'type_decision', TYPES_DECISION), reservees: TYPES_DECISION_ARCHITECTURE }, requis({ cle: 'titre', kind: 'texte' }), requis({ cle: 'decideur', kind: 'personne' }), { cle: 'corps', kind: 'long' }] },
  nc: { cle: 'creer_nc', commande: 'ouvrirNc', roles: ARCH, champs: [requis({ cle: 'titre', kind: 'texte' }), requis({ cle: 'regle', kind: 'reference', types: ['regle'] }), requis({ cle: 'concerne', kind: 'reference', types: ['initiative', 'application'] }), choix('gravite', 'gravite', ['mineure', 'moyenne', 'majeure']), choix('source', 'source', ['instruction', 'audit']), { cle: 'responsable', kind: 'texte' }, { cle: 'echeance', kind: 'date' }] },
  regle: { cle: 'creer_regle', commande: 'creerRegle', roles: ARCH, titreUniqueParmi: ['regle'], champs: [choix('famille', 'famille', ['donnees', 'integration', 'build', 'saas', 'code', 'securite']), requis({ cle: 'titre', kind: 'texte' }), choix('niveau', 'niveau', ['principe', 'urbanisme', 'standard_technique']), choix('force', 'force', ['obligatoire', 'recommandee']), choix('verification', 'verification', ['code', 'flux', 'entretien']), requis({ cle: 'critere', kind: 'long' })] },
  enjeu: { cle: 'creer_enjeu', commande: 'creerEnjeu', roles: ARCH, champs: [requis({ cle: 'titre', kind: 'texte' }), choix('origine', 'origine_enjeu', ['sdsi', 'initiative']), { cle: 'porteur', kind: 'texte' }, { cle: 'horizon', kind: 'nombre' }] },
  capacite: { cle: 'creer_capacite', commande: 'creerCapacite', roles: ARCH, champs: [requis({ cle: 'titre', kind: 'texte' }), choix('niveau', 'niveau_capacite', NIVEAUX), { cle: 'parent', kind: 'reference', requis: true, types: ['capacite'], statuts: ['active'], visibleSi: { cle: 'niveau', valeurs: NIVEAUX_AVEC_PARENT }, niveauParent: { cle: 'niveau', parNiveau: PARENT_PAR_NIVEAU } }, { cle: 'responsableMetier', kind: 'texte' }] },
  gap: { cle: 'creer_gap', commande: 'creerGap', roles: ARCH, champs: [requis({ cle: 'titre', kind: 'texte' }), choix('priorite', 'priorite', ['basse', 'moyenne', 'haute']), requis({ cle: 'etatActuel', kind: 'long' }), requis({ cle: 'etatCible', kind: 'long' }), { cle: 'enjeu', kind: 'reference', types: ['enjeu'] }] },
  application: { cle: 'creer_application', commande: 'creerApplication', roles: ARCH, titreUniqueParmi: ['application'], champs: [requis({ cle: 'titre', kind: 'texte' }), { cle: 'domaine', kind: 'texte' }, { cle: 'editeur', kind: 'texte' }, choix('statut', 'statut_application', ['actuelle', 'cible'], false), choix('nature', 'nature_application', ['developpement', 'progiciel', 'saas']), choix('hebergement', 'hebergement', ['on_premise', 'cloud', 'saas']), choix('criticite', 'criticite', ['basse', 'moyenne', 'haute']), { cle: 'utilisateurs', kind: 'nombre' }] },
  instance: { cle: 'planifier_revue', commande: 'planifierRevue', roles: ARCH, champs: [{ ...choix('typeInstance', 'type_instance', TYPES_INSTANCE), reservees: TYPES_INSTANCE_ARCHITECTURE }, { ...choix('organe', 'instance', ['design_authority', 'comite_architecture', 'revue_technique'], false), visibleSi: { cle: 'typeInstance', valeurs: ['revue_architecture'] } }, requis({ cle: 'date', kind: 'date' }), { cle: 'heure', kind: 'heure' }, requis({ cle: 'dureeMin', kind: 'nombre' })] },
}

export type Saisie = Readonly<Record<string, string | boolean | undefined>>
export type ErreurSaisie = { cle: string; code: 'requis' | 'nombre_invalide' }

const poser = (cible: Record<string, unknown>, chemin: string, valeur: unknown): void => {
  const morceaux = chemin.split('.')
  let noeud = cible
  for (const m of morceaux.slice(0, -1)) {
    const suivant = noeud[m]
    if (typeof suivant !== 'object' || suivant === null) noeud[m] = {}
    noeud = noeud[m] as Record<string, unknown>
  }
  const dernier = morceaux.at(-1)
  if (dernier !== undefined) noeud[dernier] = valeur
}

/** Un champ conditionné (`visibleSi`) n'existe que si l'autre champ a la valeur attendue. */
export const champVisible = (c: ChampForm, saisie: Saisie): boolean => c.visibleSi === undefined || c.visibleSi.valeurs.includes(String(saisie[c.visibleSi.cle] ?? ''))

/** Pose une valeur texte non vide, convertie selon le genre du champ (nombre, liste, ID en majuscules). */
const poserTexte = (c: ChampForm, texte: string, corps: Record<string, unknown>, erreurs: ErreurSaisie[]): void => {
  if (c.kind === 'nombre' || (c.kind === 'choix' && c.numerique)) {
    const n = Number(texte)
    if (Number.isFinite(n)) poser(corps, c.cle, n)
    else erreurs.push({ cle: c.cle, code: 'nombre_invalide' })
  } else if (c.kind === 'personne') {
    // Personne désignée : le texte libre, ou `{ annuaire }` quand une suggestion de l'annuaire a été retenue.
    poser(corps, c.cle, decoderPersonne(texte))
  } else if (c.kind === 'personnes') {
    // Choix multiple de personnes désignées : chacune en texte libre ou `{ annuaire }`.
    poser(corps, c.cle, decoderPersonnes(texte))
  } else if (c.kind === 'liste') {
    poser(corps, c.cle, texte.split(',').map((x) => x.trim()).filter(Boolean))
  } else {
    // Un ID est en majuscules ; une valeur fixe (`fin_instruction`) reste telle quelle.
    poser(corps, c.cle, c.kind === 'id' || (c.kind === 'reference' && !(c.fixes ?? []).includes(texte)) ? texte.toUpperCase() : texte)
  }
}

/** Pose dans le corps la valeur saisie d'un champ, convertie selon son genre ; un champ vide est ignoré (erreur s'il est requis). */
const poserChamp = (c: ChampForm, brut: Saisie[string], corps: Record<string, unknown>, erreurs: ErreurSaisie[]): void => {
  if (c.kind === 'booleen') {
    if (brut === true) poser(corps, c.cle, true)
    else if (c.requis) poser(corps, c.cle, false)
    return
  }
  const texte = typeof brut === 'string' ? brut.trim() : ''
  if (texte !== '') poserTexte(c, texte, corps, erreurs)
  else if (c.requis) erreurs.push({ cle: c.cle, code: 'requis' })
}

/**
 * Corps de la commande depuis la saisie : champs vides ignorés (sauf requis), nombres, listes et booléens convertis,
 * constantes et ID de l'objet posés. Pure : aucun appel réseau, la validation faisant foi reste celle du serveur.
 */
export const construireCorps = (action: ActionConfig, saisie: Saisie, idObjet?: string): { corps: Record<string, unknown>; erreurs: ErreurSaisie[] } => {
  const corps: Record<string, unknown> = {}
  const erreurs: ErreurSaisie[] = []
  for (const c of action.champs) {
    if (champVisible(c, saisie)) poserChamp(c, saisie[c.cle], corps, erreurs)
  }
  for (const [cle, valeur] of Object.entries(action.constantes ?? {})) poser(corps, cle, valeur)
  if (idObjet !== undefined && action.champId !== null) poser(corps, action.champId ?? 'id', idObjet)
  return { corps: action.transformer ? action.transformer(corps) : corps, erreurs }
}

/** Actions visibles pour cet objet et ces rôles (le serveur refuse de toute façon ce qui n'est pas permis). */
export const actionsVisibles = (type: TypeObjet, objet: ObjetApi, roles: readonly string[], extensions: readonly string[] = EXTENSIONS_TOUTES): readonly ActionConfig[] =>
  ACTIONS[type].filter((a) => a.roles.some((r) => roles.includes(r)) && (a.visible?.(objet) ?? true) && (a.extension === undefined || extensions.includes(a.extension)))

export const creationVisible = (rubrique: string, roles: readonly string[], extensions: readonly string[] = EXTENSIONS_TOUTES): ActionConfig | undefined => {
  const c = CREATIONS[rubrique]
  return c?.roles.some((r) => roles.includes(r)) ? appliquerExtensions(c, extensions) : undefined
}

/** Retire les options réservées à une extension inactive (le type de décision `adr`, la revue d'architecture). */
export const appliquerExtensions = (action: ActionConfig, extensions: readonly string[]): ActionConfig =>
  extensions.includes('architecture') ? action : { ...action, champs: action.champs.map((c) => (c.reservees === undefined || c.options === undefined ? c : { ...c, options: c.options.filter((o) => !c.reservees?.includes(o)) })) }

/** Objet qui référence encore une capacité (`capacite_referencee`) : de quoi afficher un lien cliquable. */
export type ReferenceBloquante = { id: string; type: string; lien: string }
export type ErreurApi = {
  statut: number | undefined; code: string; chemin: string | undefined; detail?: string | undefined; id?: string | undefined; raison?: string | undefined
  /** Objets bloquants d'une suppression refusée (`capacite_referencee`). */
  references?: readonly ReferenceBloquante[] | undefined
  /** Ce qui manque pour calculer un calendrier (`calendrier_incomplet` : `duree`, `cout_build`, `cout_equipe`). */
  manque?: string | undefined
}

const lireReferences = (v: unknown): readonly ReferenceBloquante[] | undefined =>
  Array.isArray(v)
    ? v.flatMap((r: unknown) => {
        const x = r as { id?: unknown; type?: unknown; lien?: unknown } | null
        return typeof x?.id === 'string' ? [{ id: x.id, type: typeof x.type === 'string' ? x.type : '', lien: typeof x.lien === 'string' ? x.lien : '' }] : []
      })
    : undefined

/** Lit l'erreur d'un appel (FetchError) : code neutre du corps `{ erreur: { code, chemin? } }`, sinon `inconnue`. */
export const lireErreurApi = (e: unknown): ErreurApi => {
  const x = e as { statusCode?: number; status?: number; data?: { erreur?: { code?: unknown; chemin?: unknown; detail?: unknown; id?: unknown; raison?: unknown; references?: unknown; manque?: unknown } } } | null
  const corps = x?.data?.erreur
  return {
    statut: x?.statusCode ?? x?.status,
    code: typeof corps?.code === 'string' ? corps.code : 'inconnue',
    detail: typeof corps?.detail === 'string' ? corps.detail : undefined,
    id: typeof corps?.id === 'string' ? corps.id : undefined,
    raison: typeof corps?.raison === 'string' ? corps.raison : undefined,
    references: lireReferences(corps?.references),
    manque: typeof corps?.manque === 'string' ? corps.manque : undefined,
    chemin: typeof corps?.chemin === 'string' && corps.chemin !== '' ? corps.chemin : undefined,
  }
}
