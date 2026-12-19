import { libeller, titrer } from './modele/libeller-sortie.ts'
import { EXTENSIONS_PAR_DEFAUT, NiveauSchema, nomPersonneDesignee, ObjetId, TypeObjet, IniId, type Extension, type PersonneDesignee, type Result, type Role } from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import type { OutilModele } from '../ports/conversation.ts'
import { PERMISSIONS, type Action } from '../securite/permissions.ts'
import type { listerVersions } from '../historique/usecases.ts'
import type { decisionsEnAttente } from '../requetes/decisions-en-attente.ts'
import type { carteCapacites } from '../requetes/carte-capacites.ts'
import type { consulterConnaissance } from '../requetes/connaissance.ts'
import type { Fiche, lireFiche } from '../requetes/fiche.ts'
import type { flash } from '../requetes/flash.ts'
import type { lireJurisprudence } from '../requetes/jurisprudence.ts'
import type { LigneListe, listerObjets } from '../requetes/lister.ts'
import type { matriceGaps } from '../requetes/matrice-gaps.ts'
import type { matriceTime } from '../requetes/matrice-time.ts'
import type { chercherReferences } from '../requetes/references.ts'
import type { rechercher } from '../requetes/rechercher.ts'
import type { lireSchema } from '../requetes/schema.ts'
import { masquerExtensions } from '../extensions.ts'
import { LIMITES_CHAT } from './limites.ts'

/**
 * Registre d'outils métier (L3-E01) : **un seul** registre alimente les outils déclarés au LLM du chat et, en F04, le serveur MCP.
 * Un outil = un use case existant ; ses rôles dérivent de la matrice de permissions (source unique) ; il s'exécute avec les
 * use cases composés pour l'identité de la requête, donc avec le contrôle d'accès du use case (aucun contournement).
 */

/** Les use cases que le registre appelle (structurel : `composerUseCases` les fournit tous). */
export type CasOutils = {
  rechercher: ReturnType<typeof rechercher>
  chercherReferences: ReturnType<typeof chercherReferences>
  lireFiche: ReturnType<typeof lireFiche>
  listerObjets: ReturnType<typeof listerObjets>
  flash: ReturnType<typeof flash>
  matriceGaps: ReturnType<typeof matriceGaps>
  carteCapacites: ReturnType<typeof carteCapacites>
  matriceTime: ReturnType<typeof matriceTime>
  decisionsEnAttente: ReturnType<typeof decisionsEnAttente>
  lireJurisprudence: ReturnType<typeof lireJurisprudence>
  lireSchema: ReturnType<typeof lireSchema>
  listerVersions: ReturnType<typeof listerVersions>
  consulterConnaissance: ReturnType<typeof consulterConnaissance>
}

export const PERIMETRES = ['initiatives', 'decisions', 'referentiel', 'vues', 'connaissance'] as const
export type Perimetre = (typeof PERIMETRES)[number]

export type OutilRegistre = {
  readonly nom: string
  readonly description: string
  readonly entree: z.ZodType
  readonly action: Action
  /** Rôles qui peuvent appeler l'outil : dérivés de la matrice (`PERMISSIONS[action]`). */
  readonly roles: readonly Role[]
  readonly perimetres: readonly Perimetre[]
  /** Exposable par le serveur MCP (F04) : lecture seule, sans effet de bord. */
  readonly mcp: boolean
  lancer(cas: CasOutils, entree: unknown): Promise<Result<unknown, ErreurCommande>>
  projeter(valeur: unknown): unknown
}

type Def<E extends z.ZodType> = {
  nom: string
  description: string
  entree: E
  action: Action
  perimetres: readonly Perimetre[]
  lancer: (cas: CasOutils, entree: z.infer<E>) => Promise<Result<unknown, ErreurCommande>>
  projeter?: (valeur: never) => unknown
}

const outil = <E extends z.ZodType>(d: Def<E>): OutilRegistre => ({
  nom: d.nom,
  description: d.description,
  entree: d.entree,
  action: d.action,
  roles: PERMISSIONS[d.action],
  perimetres: d.perimetres,
  mcp: true,
  // `entree` a été validée par `d.entree` avant l'appel (voir `executer`) : le type est celui du schéma.
  lancer: (cas, entree) => d.lancer(cas, entree as z.infer<E>),
  projeter: (valeur) => (d.projeter === undefined ? valeur : d.projeter(valeur as never)),
})

const coupe = (s: string, max: number): string => (s.length > max ? `${s.slice(0, max)}…` : s)

const REFS = ['initiatives', 'decisions', 'referentiel'] as const satisfies readonly Perimetre[]

/** Personnes désignées d'une fiche rendues par leur nom affiché (texte, nom d'annuaire ou identifiant) : l'assistant ne lit jamais la forme `{ annuaire }`. */
const nomsDesDesignes = (f: Fiche): Record<string, unknown> => {
  const o = f.objet
  const nom = (p: PersonneDesignee | null): string | null => nomPersonneDesignee(p, f.noms)
  if (o.type === 'initiative' || o.type === 'enjeu') return { porteur: nom(o.porteur) }
  if (o.type === 'nc') return { responsable: nom(o.responsable) }
  if (o.type === 'capacite') return { responsableMetier: nom(o.responsableMetier) }
  if (o.type === 'application') return { responsableMetier: nom(o.responsableMetier), responsableIt: nom(o.responsableIt) }
  if (o.type === 'decision') return { decideur: nom(o.decideur), taches: o.taches.map((t) => ({ ...t, responsable: nom(t.responsable) })) }
  if (o.type === 'instance') return { membres: o.membres.map((m) => nom(m)), actions: o.actions.map((a) => ({ ...a, responsable: nom(a.responsable) })) }
  return {}
}

/** Fiche allégée : l'essentiel de l'objet, ses liens avec le titre de leur cible, jamais les pièces jointes ni les jetons. */
/**
 * L'assistant lit les libellés des documents de gouvernance et de la fiche de passage figée, jamais leurs URL (LLD mises-en-production § 3, seance-mep § 3) :
 * le document reste externe et une URL ne sert pas au modèle.
 */
const sansUrlsMep = (objet: Fiche['objet']): Record<string, unknown> => {
  if (objet.type !== 'initiative') return {}
  const documentsGouvernance = Object.fromEntries(Object.entries(objet.documentsGouvernance).map(([type, d]) => [type, d === null ? null : { libelle: d.libelle, par: d.par, le: d.le }]))
  const releases = objet.releases.map((r) => ({
    ...r,
    passages: r.passages.map((p) => (p.figee === null ? p : { ...p, figee: { ...p.figee, lignes: p.figee.lignes.map((l) => ({ ...l, lien: l.lien === null ? null : { libelle: l.lien.libelle } })) } })),
  }))
  return { documentsGouvernance, releases }
}

const projeterFiche = (f: Fiche): unknown => ({
  objet: {
    ...f.objet,
    ...sansUrlsMep(f.objet),
    ...nomsDesDesignes(f),
    corps: coupe(f.objet.corps, 4000),
    commentaires: f.objet.commentaires.slice(-5).map((c) => ({ auteur: c.auteur, date: c.date, texte: coupe(c.texte, 500) })),
    piecesJointes: f.objet.piecesJointes.map((p) => p.nom),
  },
  sortants: f.sortants.map((s) => ({ lien: s.lien, cible: s.cible === null ? null : { id: s.cible.id, type: s.cible.type, titre: s.cible.titre, statut: s.cible.statut } })),
  entrants: f.entrants.map((e) => ({ source: { id: e.source.id, type: e.source.type, titre: e.source.titre, statut: e.source.statut }, lien: e.lien.type })),
  hierarchie: f.hierarchie,
})

const LIGNES_MAX = 100
const projeterListe = (lignes: readonly LigneListe[]): unknown => ({
  total: lignes.length,
  lignes: lignes.slice(0, LIGNES_MAX).map((l) => ({ id: l.id, type: l.type, titre: l.titre, statut: l.statut, ...l.extrait })),
  ...(lignes.length > LIGNES_MAX ? { tronque: true } : {}),
})

const vide = z.strictObject({})

const OUTILS: readonly OutilRegistre[] = [
  outil({
    nom: 'rechercher',
    description: "Recherche plein texte (titre, corps, identifiant) dans tous les objets du référentiel. Rend au plus 50 résumés (id, type, titre, statut).",
    entree: z.strictObject({ texte: z.string().min(2).max(200) }),
    action: 'rechercher',
    perimetres: REFS,
    lancer: (c, e) => c.rechercher(e),
  }),
  outil({
    nom: 'chercher_references',
    description: "Retrouve des objets par morceau d'identifiant ou de libellé, pour un ou plusieurs types (ex. « portail » parmi les initiatives). Rend au plus 20 suggestions (id, type, titre, statut).",
    entree: z.strictObject({ texte: z.string().max(100).default(''), types: z.array(TypeObjet).min(1).max(9), statuts: z.array(z.string().max(40)).max(10).optional(), limite: z.number().int().min(1).max(20).optional() }),
    action: 'chercherReferences',
    perimetres: REFS,
    lancer: (c, e) => c.chercherReferences({ texte: e.texte, types: e.types, ...(e.statuts === undefined ? {} : { statuts: e.statuts }), ...(e.limite === undefined ? {} : { limite: e.limite }) }),
  }),
  outil({
    nom: 'lire_fiche',
    description: "Lit la fiche d'un objet par son identifiant (INI-009, ADR-004, REG-INT-03, G-03, ENJ-02, CAP-12, APP-001, REV-2026-03, NC-002) : champs, liens sortants et entrants avec le titre de leur cible, commentaires récents.",
    entree: z.strictObject({ id: ObjetId }),
    action: 'lireFiche',
    perimetres: REFS,
    lancer: (c, e) => c.lireFiche(e),
    projeter: projeterFiche,
  }),
  outil({
    nom: 'lister_objets',
    description: "Liste les objets d'un type, éventuellement par statut ou par valeur d'une colonne de liste (ex. type adr, statut propose ; type initiative, filtres {categorie: \"evolution\"}). Rend id, titre, statut et les colonnes du type.",
    entree: z.strictObject({ type: TypeObjet, statut: z.string().max(40).optional(), filtres: z.record(z.string().max(40), z.string().max(80)).optional() }),
    action: 'listerObjets',
    perimetres: REFS,
    lancer: (c, e) => c.listerObjets({ type: e.type, statut: e.statut, filtres: e.filtres }),
    projeter: projeterListe,
  }),
  outil({
    nom: 'flash',
    description: "Le Flash de l'accueil : initiatives en instruction, décisions à arbitrer, écarts acceptés à revoir, non-conformités ouvertes, couverture des gaps, dette d'architecture, sujets reportés.",
    entree: vide,
    action: 'flash',
    perimetres: ['vues', 'initiatives', 'decisions'],
    lancer: (c) => c.flash(),
  }),
  outil({
    nom: 'matrice_gaps',
    description: 'La matrice des gaps : gaps par enjeu, initiatives qui les visent, gaps sans initiative, initiatives sans gap, gaps surchargés.',
    entree: vide,
    action: 'matriceGaps',
    perimetres: ['vues'],
    lancer: (c) => c.matriceGaps(),
  }),
  outil({
    nom: 'carte_capacites',
    description: 'La carte des capacités métier en quatre niveaux (zone, quartier, îlot, capacité métier) avec applications, couverture, criticité et alertes.',
    entree: vide,
    action: 'carteCapacites',
    perimetres: ['vues'],
    lancer: (c) => c.carteCapacites(),
  }),
  outil({
    nom: 'matrice_time',
    description: 'La matrice TIME des applications (Tolerate, Invest, Migrate, Eliminate) selon adéquation fonctionnelle et santé technique.',
    entree: vide,
    action: 'matriceTime',
    perimetres: ['vues'],
    lancer: (c) => c.matriceTime(),
  }),
  outil({
    nom: 'adr_en_attente',
    description: "Les décisions soumises qui attendent une issue, groupées par enjeu ou par séance d'instance, avec l'ancienneté et le caractère bloquant.",
    entree: z.strictObject({ groupe: z.enum(['enjeu', 'instance']) }),
    action: 'decisionsEnAttente',
    perimetres: ['decisions', 'vues'],
    lancer: (c, e) => c.decisionsEnAttente(e),
  }),
  outil({
    nom: 'lire_jurisprudence',
    description: "La jurisprudence d'une règle, d'un ADR ou d'une initiative : décisions déjà rendues sur les mêmes règles, et décisions comparables.",
    entree: z.strictObject({ id: ObjetId }),
    action: 'lireJurisprudence',
    perimetres: ['decisions', 'initiatives'],
    lancer: (c, e) => c.lireJurisprudence(e),
  }),
  outil({
    nom: 'lire_schema',
    description: "Le schéma d'architecture C1 (contexte) ou C2 (conteneurs) conservé d'une initiative, ou null s'il n'a pas été généré.",
    entree: z.strictObject({ initiative: IniId, niveau: NiveauSchema }),
    action: 'lireSchema',
    perimetres: ['initiatives'],
    lancer: (c, e) => c.lireSchema(e),
  }),
  outil({
    nom: 'lister_versions',
    description: "L'historique des versions d'un objet (date, auteur, modification hors application).",
    entree: z.strictObject({ id: ObjetId }),
    action: 'listerVersions',
    perimetres: REFS,
    lancer: (c, e) => c.listerVersions(e),
  }),
  outil({
    nom: 'consulter_connaissance',
    description: "Cherche dans la documentation de l'application (spécification et métamodèle) pour répondre à une question sur son FONCTIONNEMENT : écrans, objets, statuts, règles, rôles. Rend des extraits avec leur source et leur section ; une liste vide veut dire que la documentation ne dit rien : réponds alors que tu ne sais pas.",
    entree: z.strictObject({ question: z.string().min(3).max(300) }),
    action: 'consulterConnaissance',
    perimetres: ['connaissance'],
    lancer: (c, e) => c.consulterConnaissance(e),
  }),
]

/** Résultat d'un outil rendu au modèle : du JSON (jamais une instruction), plafonné. */
export type ResultatOutil = { readonly ok: boolean; readonly contenu: string; readonly code: string | null }

const MARQUE_TRONQUE = '…[résultat tronqué]'
export const plafonnerResultat = (texte: string, max: number = LIMITES_CHAT.resultatOutil): string =>
  texte.length > max ? `${texte.slice(0, max - MARQUE_TRONQUE.length)}${MARQUE_TRONQUE}` : texte

/** Erreur métier réduite aux champs sans contenu : code et position, jamais un message libre ni un chemin disque. */
const erreurVisible = (e: ErreurCommande): Record<string, unknown> => {
  const brute = e as Record<string, unknown>
  const visible: Record<string, unknown> = { code: e.code }
  for (const cle of ['chemin', 'detail', 'usecase', 'raison', 'statut', 'id'] as const) {
    const v = brute[cle]
    if (typeof v === 'string' && e.code !== 'fichier_invalide') visible[cle] = v.slice(0, 200)
  }
  return visible
}

export type Registre = {
  readonly outils: readonly OutilRegistre[]
  /** Outils proposés au modèle (ou à un client MCP) pour ces rôles ; `filtre` restreint (périmètres, MCP). */
  definitions(roles: readonly Role[], filtre?: { mcp?: boolean; perimetres?: readonly Perimetre[] }): readonly OutilModele[]
  executer(nom: string, entree: unknown): Promise<ResultatOutil>
}

const schemaJson = (s: z.ZodType): Record<string, unknown> => {
  const schema = z.toJSONSchema(s, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>
  delete schema['$schema']
  return schema
}

export const outilsDisponibles = (roles: readonly Role[], filtre: { mcp?: boolean; perimetres?: readonly Perimetre[] } = {}): readonly OutilRegistre[] =>
  OUTILS.filter(
    (o) =>
      o.roles.some((r) => roles.includes(r)) &&
      (filtre.mcp !== true || o.mcp) &&
      (filtre.perimetres === undefined || o.perimetres.some((p) => filtre.perimetres?.includes(p) === true)),
  )

export const definitionModele = (o: Pick<OutilRegistre, 'nom' | 'description' | 'entree'>): OutilModele => ({ nom: o.nom, description: o.description, schemaEntree: schemaJson(o.entree) })

/**
 * Registre lié à des use cases composés pour **une identité** : `executer` valide l'entrée par zod, appelle le use case (qui
 * contrôle le rôle), projette et plafonne la sortie. Toute erreur est une sortie d'outil, jamais une exception.
 *
 * `extensions` : extensions actives (défaut : `EXTENSIONS_PAR_DEFAUT`, Capacité inactive). Point commun du chat et du MCP : quand
 * Capacité est inactive, aucune notion de capacité ne sort d'un outil (RG-CAP-05, « aucune trace »), quelle que soit sa projection.
 */
export const creerRegistre = (cas: CasOutils, extensions: readonly Extension[] = EXTENSIONS_PAR_DEFAUT): Registre => ({
  outils: OUTILS,
  definitions: (roles, filtre) => outilsDisponibles(roles, filtre).map(definitionModele),
  executer: async (nom, brut) => {
    const o = OUTILS.find((x) => x.nom === nom)
    const erreur = (code: string, plus: Record<string, unknown> = {}): ResultatOutil => ({ ok: false, contenu: JSON.stringify({ ok: false, erreur: { code, ...plus } }), code })
    if (o === undefined) return erreur('outil_inconnu')
    const lu = o.entree.safeParse(brut)
    if (!lu.success) {
      const [p] = lu.error.issues
      return erreur('entree_invalide', { chemin: (p?.path ?? []).join('.').slice(0, 80), detail: (p?.message ?? '').slice(0, 120) })
    }
    let r: Result<unknown, ErreurCommande>
    try {
      r = await o.lancer(cas, lu.data)
    } catch {
      return erreur('erreur_interne')
    }
    if (!r.ok) return { ok: false, contenu: plafonnerResultat(JSON.stringify({ ok: false, erreur: erreurVisible(r.erreur) })), code: r.erreur.code }
    const projete = await titrer(o.projeter(r.valeur), async (id, type) => {
      const refs = await cas.chercherReferences({ texte: id, types: [type as never], limite: 5 })
      if (!refs.ok) return null
      const trouve = (refs.valeur as readonly { id: string; titre: string; code?: string }[]).find((x) => x.id === id)
      return trouve === undefined ? null : { titre: trouve.titre, code: trouve.code }
    })
    return { ok: true, contenu: plafonnerResultat(JSON.stringify({ ok: true, donnee: masquerExtensions(libeller(projete), extensions) })), code: null }
  },
})

/**
 * Outils du registre en processus gardés à côté des tools du MCP (UX-E33) : ils n'ont pas d'équivalent parmi les tools de lecture
 * (trouver un objet par un morceau de libellé pour une question à choix, aide à l'utilisation de Cadre).
 */
export const OUTILS_GARDES_AVEC_MCP: readonly string[] = ['chercher_references', 'consulter_connaissance']

/** Registre des tools du MCP complété des outils gardés du registre en processus ; à nom égal, le MCP l'emporte. */
export const combinerRegistres = (mcp: Registre, local: Registre, gardes: readonly string[] = OUTILS_GARDES_AVEC_MCP): Registre => ({
  outils: mcp.outils,
  definitions: (roles, filtre) => {
    const premiers = mcp.definitions(roles, filtre)
    const noms = new Set(premiers.map((d) => d.nom))
    return [...premiers, ...local.definitions(roles, filtre).filter((d) => gardes.includes(d.nom) && !noms.has(d.nom))]
  },
  // Les tools du MCP (rechercher, lire, chercher…) ne portent aucun de ces noms : un outil gardé va au registre en processus.
  executer: (nom, entree) => (gardes.includes(nom) ? local.executer(nom, entree) : mcp.executer(nom, entree)),
})
