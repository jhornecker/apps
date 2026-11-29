import type { ObjetApi } from '~/utils/fiches/types'
import type { TypeObjet } from '~/composables/useI18nStatut'

/**
 * Actions de fiche et créations de liste, décrites par configuration : quelle commande, quels champs, quelles valeurs
 * imposées, quels rôles, dans quel état. Le front masque ; le contrôle des rôles et des états reste dans les use cases.
 */
export type Role = 'architecte' | 'decideur' | 'porteur' | 'lecteur'
/**
 * `reference` : désigne un objet **existant** du référentiel, par une recherche libre à autocomplétion (jamais un ID tapé de
 * mémoire). `id` : l'identifiant d'un objet **à créer** (saisi). */
export type KindChamp = 'texte' | 'long' | 'choix' | 'nombre' | 'date' | 'booleen' | 'id' | 'reference' | 'liste'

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
  /** `reference` : statuts proposés (tous si absent), p. ex. les revues à venir. */
  statuts?: readonly string[]
  /** `reference` : valeurs littérales proposées en plus des objets (`fin_instruction`), envoyées telles quelles. */
  fixes?: readonly string[]
  /** Valeur initiale (correction d'un import : la valeur actuelle). */
  defaut?: string
}

export type ActionConfig = {
  cle: string
  commande: string
  roles: readonly Role[]
  champs: readonly ChampForm[]
  /** Valeurs imposées (chemins pointés) : jamais saisies. */
  constantes?: Readonly<Record<string, unknown>>
  /** Chemin qui reçoit l'ID de l'objet de la fiche (défaut `id`). */
  champId?: string
  visible?: (objet: ObjetApi) => boolean
}

const ARCH: readonly Role[] = ['architecte']
const ARCH_PORTEUR: readonly Role[] = ['architecte', 'porteur']
const STATUTS_INITIATIVE = ['brouillon', 'en_qualification', 'en_instruction', 'en_arbitrage', 'decidee', 'en_realisation', 'cloturee', 'abandonnee'] as const

const requis = (c: ChampForm): ChampForm => ({ ...c, requis: true })
const choix = (cle: string, espace: string, options: readonly string[], r = true): ChampForm => ({ cle, kind: 'choix', espace, options, ...(r ? { requis: true } : {}) })

export const ACTIONS: Readonly<Record<TypeObjet, readonly ActionConfig[]>> = {
  initiative: [
    { cle: 'changer_etape', commande: 'changerEtapeInitiative', roles: ARCH, champs: [choix('vers', 'statut_initiative', STATUTS_INITIATIVE)] },
    { cle: 'classer', commande: 'classerInitiative', roles: ARCH, champs: [choix('classement', 'classement_choix', ['cible', 'transitoire', 'tactique', 'hors_trajectoire']), { cle: 'echeance', kind: 'texte', exemple: '2027-T3' }] },
    { cle: 'viser_gap', commande: 'lierInitiative', roles: ARCH, constantes: { action: 'ajouter', 'lien.type': 'vise' }, champs: [requis({ cle: 'lien.cible', kind: 'reference', types: ['gap'] }), choix('lien.niveau', 'lien_niveau', ['reduit', 'contribue'])] },
    { cle: 'toucher_application', commande: 'lierInitiative', roles: ARCH, constantes: { action: 'ajouter', 'lien.type': 'touche' }, champs: [requis({ cle: 'lien.cible', kind: 'reference', types: ['application'] }), choix('lien.nature', 'lien_nature', ['cree', 'modifie', 'decommissionne'])] },
    { cle: 'evaluer_regle', commande: 'evaluerRegle', roles: ARCH, champs: [requis({ cle: 'regle', kind: 'reference', types: ['regle'] }), choix('evaluation', 'lien_evaluation', ['conforme', 'ecart', 'a_confirmer'])] },
    { cle: 'rediger_adr', commande: 'redigerBrouillonAdr', roles: ARCH, champId: 'initiative.id', champs: [requis({ cle: 'titre', kind: 'texte' }), requis({ cle: 'decideur', kind: 'texte' }), { cle: 'corps', kind: 'long' }, { cle: 'initiative.bloquant', kind: 'booleen', requis: true }, { cle: 'initiative.requisAvant', kind: 'reference', types: ['revue'], statuts: ['planifiee', 'ordre_du_jour_valide'], fixes: ['fin_instruction'] }] },
    { cle: 'rediger_adr_assistant', commande: 'genererBrouillonAdr', roles: ARCH, champId: 'initiative', champs: [requis({ cle: 'decideur', kind: 'texte' }), { cle: 'titre', kind: 'texte' }, { cle: 'bloquant', kind: 'booleen', requis: true }, { cle: 'requisAvant', kind: 'reference', types: ['revue'], statuts: ['planifiee', 'ordre_du_jour_valide'], fixes: ['fin_instruction'] }] },
    { cle: 'ouvrir_nc', commande: 'ouvrirNc', roles: ARCH, champId: 'concerne', champs: [requis({ cle: 'titre', kind: 'texte' }), requis({ cle: 'regle', kind: 'reference', types: ['regle'] }), choix('gravite', 'gravite', ['mineure', 'moyenne', 'majeure']), choix('source', 'source', ['instruction', 'audit'])] },
  ],
  adr: [
    { cle: 'proposer', commande: 'proposerAdr', roles: ARCH, champs: [], visible: (o) => o.statut === 'brouillon' },
    { cle: 'inscrire', commande: 'inscrireAdrARevue', roles: ARCH, champs: [requis({ cle: 'revue', kind: 'reference', types: ['revue'], statuts: ['planifiee', 'ordre_du_jour_valide'] }), { cle: 'ordre', kind: 'nombre' }, { cle: 'dureeMin', kind: 'nombre' }], visible: (o) => o.statut === 'propose' },
    { cle: 'decider', commande: 'deciderAdr', roles: ['decideur'], champs: [requis({ cle: 'revue', kind: 'reference', types: ['revue'], statuts: ['planifiee', 'ordre_du_jour_valide', 'tenue'] }), choix('issue', 'lien_issue', ['accepte', 'refuse', 'reporte', 'complement_demande']), { cle: 'dateRevue', kind: 'date' }], visible: (o) => o.statut === 'propose' || o.statut === 'accepte' },
    { cle: 'generer_slide', commande: 'genererSlideDecision', roles: ARCH, champs: [] },
    { cle: 'remplacer', commande: 'remplacerAdr', roles: ARCH, champs: [requis({ cle: 'remplacePar', kind: 'reference', types: ['adr'] })], visible: (o) => o.statut === 'accepte' },
  ],
  nc: [
    { cle: 'lever', commande: 'leverNc', roles: ARCH, champId: 'nc', champs: [], visible: (o) => o.statut !== 'levee' },
    { cle: 'rattacher_gap', commande: 'rattacherNcAGap', roles: ARCH, champId: 'nc', champs: [requis({ cle: 'gap', kind: 'reference', types: ['gap'] })], visible: (o) => o.statut !== 'levee' },
    { cle: 'deroger', commande: 'accepterNcParDerogation', roles: ['decideur'], champId: 'nc', champs: [requis({ cle: 'adr', kind: 'reference', types: ['adr'] }), { cle: 'dateRevue', kind: 'date' }], visible: (o) => o.statut === 'ouverte' },
  ],
  regle: [
    // Le reste de la règle se modifie par le formulaire commun (« Modifier ») ; ici, seul le changement d'état.
    { cle: 'changer_statut_regle', commande: 'modifierRegle', roles: ARCH, champs: [choix('statut', 'statut_regle', ['brouillon', 'active', 'retiree'])] },
  ],
  application: [
    { cle: 'changer_statut_application', commande: 'mettreAJourApplication', roles: ARCH, champs: [choix('statut', 'statut_application', ['actuelle', 'cible', 'a_decommissionner', 'decommissionnee'])] },
  ],
  enjeu: [],
  gap: [],
  revue: [
    // Depuis la revue : on retrouve l'ADR à inscrire par son identifiant ou son libellé (seuls les ADR proposés sont inscriptibles).
    { cle: 'inscrire_adr', commande: 'inscrireAdrARevue', roles: ARCH, champId: 'revue', champs: [requis({ cle: 'id', kind: 'reference', types: ['adr'], statuts: ['propose'] }), { cle: 'ordre', kind: 'nombre' }, { cle: 'dureeMin', kind: 'nombre' }], visible: (o) => o.statut === 'planifiee' || o.statut === 'ordre_du_jour_valide' },
    { cle: 'generer_pack', commande: 'genererPackRevue', roles: ARCH, champs: [] },
  ],
}

/** Créations proposées par les listes (une par rubrique). `champId` absent : rien n'est imposé. */
export const CREATIONS: Readonly<Record<string, ActionConfig>> = {
  initiative: { cle: 'creer_initiative', commande: 'creerInitiative', roles: ARCH_PORTEUR, champs: [requis({ cle: 'titre', kind: 'texte' }), choix('categorie', 'categorie', ['nouveau_produit', 'evolution', 'remplacement', 'tactique'])] },
  adr: { cle: 'creer_adr', commande: 'redigerBrouillonAdr', roles: ARCH, champs: [requis({ cle: 'titre', kind: 'texte' }), requis({ cle: 'decideur', kind: 'texte' }), { cle: 'corps', kind: 'long' }] },
  nc: { cle: 'creer_nc', commande: 'ouvrirNc', roles: ARCH, champs: [requis({ cle: 'titre', kind: 'texte' }), requis({ cle: 'regle', kind: 'reference', types: ['regle'] }), requis({ cle: 'concerne', kind: 'reference', types: ['initiative', 'application'] }), choix('gravite', 'gravite', ['mineure', 'moyenne', 'majeure']), choix('source', 'source', ['instruction', 'audit']), { cle: 'responsable', kind: 'texte' }, { cle: 'echeance', kind: 'date' }] },
  regle: { cle: 'creer_regle', commande: 'creerRegle', roles: ARCH, champs: [choix('famille', 'famille', ['donnees', 'integration', 'build', 'saas', 'code', 'securite']), requis({ cle: 'titre', kind: 'texte' }), choix('niveau', 'niveau', ['principe', 'urbanisme', 'standard_technique']), choix('force', 'force', ['obligatoire', 'recommandee']), choix('verification', 'verification', ['code', 'flux', 'entretien']), requis({ cle: 'critere', kind: 'long' })] },
  enjeu: { cle: 'creer_enjeu', commande: 'creerEnjeu', roles: ARCH, champs: [requis({ cle: 'titre', kind: 'texte' }), choix('origine', 'origine_enjeu', ['sdsi', 'initiative']), { cle: 'porteur', kind: 'texte' }, { cle: 'indicateur', kind: 'texte' }, { cle: 'horizon', kind: 'nombre' }] },
  gap: { cle: 'creer_gap', commande: 'creerGap', roles: ARCH, champs: [requis({ cle: 'titre', kind: 'texte' }), choix('priorite', 'priorite', ['basse', 'moyenne', 'haute']), requis({ cle: 'etatActuel', kind: 'long' }), requis({ cle: 'etatCible', kind: 'long' }), { cle: 'enjeu', kind: 'reference', types: ['enjeu'] }] },
  application: { cle: 'creer_application', commande: 'mettreAJourApplication', roles: ARCH, champs: [requis({ cle: 'id', kind: 'id', exemple: 'APP-001' }), requis({ cle: 'titre', kind: 'texte' }), { cle: 'domaine', kind: 'texte' }] },
  revue: { cle: 'planifier_revue', commande: 'planifierRevue', roles: ARCH, champs: [choix('instance', 'instance', ['design_authority', 'comite_architecture', 'revue_technique']), requis({ cle: 'date', kind: 'date' }), requis({ cle: 'dureeMin', kind: 'nombre' })] },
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
  const dernier = morceaux[morceaux.length - 1]
  if (dernier !== undefined) noeud[dernier] = valeur
}

/**
 * Corps de la commande depuis la saisie : champs vides ignorés (sauf requis), nombres, listes et booléens convertis,
 * constantes et ID de l'objet posés. Pure : aucun appel réseau, la validation faisant foi reste celle du serveur.
 */
export const construireCorps = (action: ActionConfig, saisie: Saisie, idObjet?: string): { corps: Record<string, unknown>; erreurs: ErreurSaisie[] } => {
  const corps: Record<string, unknown> = {}
  const erreurs: ErreurSaisie[] = []
  for (const c of action.champs) {
    const brut = saisie[c.cle]
    if (c.kind === 'booleen') {
      if (brut === true) poser(corps, c.cle, true)
      else if (c.requis) poser(corps, c.cle, false)
      continue
    }
    const texte = typeof brut === 'string' ? brut.trim() : ''
    if (texte === '') {
      if (c.requis) erreurs.push({ cle: c.cle, code: 'requis' })
      continue
    }
    if (c.kind === 'nombre') {
      const n = Number(texte)
      if (!Number.isFinite(n)) erreurs.push({ cle: c.cle, code: 'nombre_invalide' })
      else poser(corps, c.cle, n)
    } else if (c.kind === 'liste') {
      poser(corps, c.cle, texte.split(',').map((x) => x.trim()).filter(Boolean))
    } else {
      // Un ID est en majuscules ; une valeur fixe (`fin_instruction`) reste telle quelle.
      poser(corps, c.cle, c.kind === 'id' || (c.kind === 'reference' && !(c.fixes ?? []).includes(texte)) ? texte.toUpperCase() : texte)
    }
  }
  for (const [cle, valeur] of Object.entries(action.constantes ?? {})) poser(corps, cle, valeur)
  if (idObjet !== undefined) poser(corps, action.champId ?? 'id', idObjet)
  return { corps, erreurs }
}

/** Actions visibles pour cet objet et ces rôles (le serveur refuse de toute façon ce qui n'est pas permis). */
export const actionsVisibles = (type: TypeObjet, objet: ObjetApi, roles: readonly string[]): readonly ActionConfig[] =>
  ACTIONS[type].filter((a) => a.roles.some((r) => roles.includes(r)) && (a.visible?.(objet) ?? true))

export const creationVisible = (rubrique: string, roles: readonly string[]): ActionConfig | undefined => {
  const c = CREATIONS[rubrique]
  return c !== undefined && c.roles.some((r) => roles.includes(r)) ? c : undefined
}

export type ErreurApi = { statut: number | undefined; code: string; chemin: string | undefined; detail?: string | undefined; id?: string | undefined }

/** Lit l'erreur d'un appel (FetchError) : code neutre du corps `{ erreur: { code, chemin? } }`, sinon `inconnue`. */
export const lireErreurApi = (e: unknown): ErreurApi => {
  const x = e as { statusCode?: number; status?: number; data?: { erreur?: { code?: unknown; chemin?: unknown; detail?: unknown; id?: unknown } } } | null
  const corps = x?.data?.erreur
  return {
    statut: x?.statusCode ?? x?.status,
    code: typeof corps?.code === 'string' ? corps.code : 'inconnue',
    detail: typeof corps?.detail === 'string' ? corps.detail : undefined,
    id: typeof corps?.id === 'string' ? corps.id : undefined,
    chemin: typeof corps?.chemin === 'string' && corps.chemin !== '' ? corps.chemin : undefined,
  }
}
