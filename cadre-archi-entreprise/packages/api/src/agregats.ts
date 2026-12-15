import { plafonnerResultat } from '@cadre/application'
import { z } from 'zod'

// UX-E18-F14 : lecture par agrégats. `lire(ids)` rend la grappe d'un objet (sa fiche et ses parties) en appelant les lectures existantes par `inject()` avec
// l'identité de l'appelant : **aucun droit n'est décidé ici**. Une partie refusée par l'API sort `{ partie, etat: "non_autorise" }`, sans contenu ni compte.
// `chercher(agregat, criteres)` filtre la liste de l'agrégat sur ses colonnes (égalité, plage, tags) et rend des lignes compactes.

export const NOMS_AGREGATS = ['initiative', 'application', 'decision', 'enjeu', 'capacite', 'instance', 'exercice', 'regle', 'nc', 'technologie', 'gap', 'idee', 'donnee_maitre', 'portefeuille'] as const
export type NomAgregat = (typeof NOMS_AGREGATS)[number]

type Partie = { readonly nom: string; readonly chemin: string; /** Rendue par défaut ; sinon seulement si `detail` la nomme. */ readonly defaut: boolean }
type Agregat = { readonly nom: NomAgregat; readonly type: string; readonly prefixes: RegExp; readonly parties: readonly Partie[]; /** Identifiant tel que les routes l'attendent (le préfixe `PTF:` n'en fait pas partie). */ readonly cle?: (id: string) => string }

const FICHE: Partie = { nom: 'fiche', chemin: '/objects/:id', defaut: true }
const ALERTES: Partie = { nom: 'alertes', chemin: '/objects/:id/alerts', defaut: true }

export const AGREGATS: readonly Agregat[] = [
  {
    nom: 'initiative', type: 'initiative', prefixes: /^INI-\d{3,}$/,
    parties: [
      FICHE,
      { nom: 'lots', chemin: '/objects/:id/work-packages', defaut: true },
      // Totaux calculés par Cadre (demandé avec accompagnement, accordé, capex, opex, run) : le modèle ne les additionne pas lui-même.
      { nom: 'totaux', chemin: '/budget/initiatives/:id/totals', defaut: true },
      { nom: 'reste_a_faire', chemin: '/budget/initiatives/:id/remaining-work', defaut: false },
      { nom: 'dependances', chemin: '/objects/:id/dependencies', defaut: true },
      // UX-E33-F05 : paires d'initiatives qui se touchent (score, signaux, qualification posée), avec le titre des deux initiatives.
      { nom: 'adherences', chemin: '/adherences?parmi=:id', defaut: true },
      { nom: 'gouvernance', chemin: '/objects/:id/validation', defaut: true },
      ALERTES,
      { nom: 'valeur', chemin: '/objects/:id/value/preview', defaut: false },
      { nom: 'documents', chemin: '/objects/:id/documents', defaut: false },
      { nom: 'historique', chemin: '/objects/:id/history', defaut: false },
    ],
  },
  {
    nom: 'application', type: 'application', prefixes: /^APP-\d{3,}$/,
    parties: [
      FICHE,
      { nom: 'adequation', chemin: '/applications/:id/adequacy/summary', defaut: true },
      { nom: 'notation', chemin: '/applications/:id/rating/summary', defaut: true },
      { nom: 'technologies', chemin: '/applications/:id/stack-matches', defaut: true },
      { nom: 'adequation_technique', chemin: '/applications/:id/adequacy/technical', defaut: false },
      ALERTES,
    ],
  },
  {
    nom: 'decision', type: 'decision', prefixes: /^(?:DEC|ADR)-\d{3,}$/,
    parties: [FICHE, { nom: 'alertes_decision', chemin: '/decisions/:id/alerts', defaut: true }, { nom: 'decisions_comparables', chemin: '/case-law/:id', defaut: false }, { nom: 'gestes', chemin: '/objects/:id/decision/actions', defaut: false }],
  },
  { nom: 'enjeu', type: 'enjeu', prefixes: /^ENJ-\d{2,}$/, parties: [FICHE, ALERTES] },
  { nom: 'capacite', type: 'capacite', prefixes: /^CAP-\d{2,}$/, parties: [FICHE, ALERTES] },
  { nom: 'instance', type: 'instance', prefixes: /^(?:INS-\d{2,}|REV-\d{4}-\d{2})$/, parties: [FICHE] },
  {
    nom: 'exercice', type: 'exercice', prefixes: /^EXE-\d{4}$/,
    parties: [
      { nom: 'fiche', chemin: '/budget/fiscal-years/:id', defaut: true },
      // Total unique calculé par Cadre (enveloppe, disponible, arbitré, engagé, reste à affecter) et ce que chacun mesure : jamais additionner les portefeuilles soi-même.
      { nom: 'synthese', chemin: '/budget/fiscal-years/:id/summary', defaut: true },
      { nom: 'montants', chemin: '/budget/fiscal-years/:id/amounts', defaut: true },
      { nom: 'campagnes', chemin: '/budget/fiscal-years/:id/campaign-summaries', defaut: true },
      { nom: 'arbitrages', chemin: '/budget/fiscal-years/:id/arbitrations', defaut: false },
    ],
  },
  { nom: 'regle', type: 'regle', prefixes: /^REG-[A-Z]+-\d{2,}$/, parties: [FICHE] },
  { nom: 'nc', type: 'nc', prefixes: /^NC-\d{3,}$/, parties: [FICHE, ALERTES] },
  { nom: 'technologie', type: 'technologie', prefixes: /^TEC-\d{3,}$/, parties: [{ nom: 'fiche', chemin: '/technologies/:id', defaut: true }] },
  // Types que l'ancien outil de lecture du chat (`lire_fiche`, `lister_objets`) savait lire : sans ces agrégats, `lire({ ids: ['G-03'] })` dirait « introuvable » à tort.
  { nom: 'gap', type: 'gap', prefixes: /^G-\d{2,}$/, parties: [FICHE] },
  { nom: 'idee', type: 'idee', prefixes: /^IDE-\d{3,}$/, parties: [FICHE] },
  { nom: 'donnee_maitre', type: 'donnee_maitre', prefixes: /^DM-\d{2,}$/, parties: [FICHE] },
  // UX-E33-F02 : un portefeuille se lit par `PTF:<code>` (ex. PTF:soins) : libellé, budget calculé par Cadre, équipes, initiatives par statut.
  { nom: 'portefeuille', type: 'portefeuille', prefixes: /^PTF:[a-z][a-z0-9_]{0,39}$/, cle: (id) => id.slice('PTF:'.length), parties: [{ nom: 'fiche', chemin: '/portfolios/:code/summary', defaut: true }] },
]

/** L'identifiant dit l'agrégat (`INI-`, `APP-`…). */
export const agregatDeId = (id: string): Agregat | undefined => AGREGATS.find((a) => a.prefixes.test(id))

/** Appel d'une route de lecture avec l'identité de l'appelant : fourni par `outils-catalogue.ts` (même jeton, même provenance). */
export type Lecteur = (chemin: string) => Promise<{ readonly statut: number; readonly corps: string }>

const MAX_ELEMENTS = 20
/** Liste tronquée avec le compte du reste ; jamais de champ d'affichage inventé. */
const resumer = (valeur: unknown): unknown => (Array.isArray(valeur) && valeur.length > MAX_ELEMENTS ? { elements: valeur.slice(0, MAX_ELEMENTS), reste: valeur.length - MAX_ELEMENTS } : valeur)

export type PartieLue = { readonly partie: string; readonly etat: 'ok' | 'non_autorise' | 'absente' | 'indisponible'; readonly donnee?: unknown }

const lireUnePartie = async (p: Partie, id: string, lire: Lecteur): Promise<PartieLue> => {
  const r = await lire(p.chemin.replace(':id', encodeURIComponent(id)).replace(':code', encodeURIComponent(id)))
  if (r.statut === 401 || r.statut === 403) return { partie: p.nom, etat: 'non_autorise' }
  if (r.statut === 404) return { partie: p.nom, etat: 'absente' }
  if (r.statut >= 400) return { partie: p.nom, etat: 'indisponible' }
  try { return { partie: p.nom, etat: 'ok', donnee: resumer(JSON.parse(r.corps)) } } catch { return { partie: p.nom, etat: 'indisponible' } }
}

export const ARGS_LIRE = z.strictObject({ ids: z.array(z.string().min(1).max(40)).min(1).max(5), detail: z.array(z.string().max(40)).max(12).optional() })

/** Grappes des objets demandés. Objet inexistant ou invisible : même réponse `introuvable` (comme l'API, aucune fuite d'existence). */
export const lireGrappes = async (args: z.infer<typeof ARGS_LIRE>, lire: Lecteur): Promise<string> => {
  const sorties = await Promise.all(args.ids.map(async (id) => {
    const a = agregatDeId(id)
    if (a === undefined) return { id, etat: 'introuvable' }
    const choisies = a.parties.filter((p) => p.defaut || args.detail?.includes(p.nom) === true)
    const parties = await Promise.all(choisies.map((p) => lireUnePartie(p, a.cle?.(id) ?? id, lire)))
    // Fiche absente ou refusée : tout l'objet l'est (les autres parties ne diraient rien de plus que « il existe »).
    const fiche = parties.find((p) => p.partie === 'fiche' || p.partie === 'fiche_exercice')
    if (fiche !== undefined && fiche.etat === 'absente') return { id, etat: 'introuvable' }
    return { id, agregat: a.nom, parties, partiesDisponibles: a.parties.filter((p) => !choisies.includes(p)).map((p) => p.nom) }
  }))
  return plafonnerResultat(JSON.stringify(sorties))
}

const Plage = z.strictObject({ colonne: z.string().min(1).max(40), de: z.string().max(40).optional(), a: z.string().max(40).optional() })
export const ARGS_CHERCHER_AGREGAT = z.strictObject({
  agregat: z.enum(NOMS_AGREGATS),
  criteres: z.strictObject({
    statut: z.string().max(60).optional(),
    enjeu: z.string().max(20).optional(),
    /** Signal calculé par le serveur (UX-E33) : `en_retard` pour une initiative. */
    signal: z.enum(['en_retard', 'hors_support', 'porte_bloquee', 'sans_initiative_active']).optional(),
    /** Initiatives : statut budget (`entrant_roadmap`, `qualifiee`, `engagee`, `non_retenue`, ou `aucun` s'il est vide) ; se combine avec `tags` et `signal`. */
    statutBudget: z.enum(['entrant_roadmap', 'qualifiee', 'engagee', 'non_retenue', 'aucun']).optional(),
    /** Applications dont la fin de support tombe au plus tard ce jour-là (AAAA-MM-JJ, incluse). */
    finSupportAvant: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    egalite: z.record(z.string().max(40), z.string().max(200)).optional(),
    plages: z.array(Plage).max(5).optional(),
    tags: z.array(z.string().max(80)).max(10).optional(),
  }).optional(),
  tri: z.strictObject({ colonne: z.string().min(1).max(40), ordre: z.enum(['asc', 'desc']).optional() }).optional(),
  limite: z.number().int().min(1).max(50).optional(),
})

type Ligne = { id: string; type: string; titre: string; statut: string; extrait?: Record<string, string | number | null>; tags?: string[]; signaux?: unknown[]; finSupport?: unknown }
const norme = (s: string): string => s.normalize('NFD').replaceAll(/[̀-ͯ]/g, '').toLowerCase()

const COLONNES_PORTEFEUILLE = ['enveloppe', 'arbitre', 'engage', 'projete', 'atterrissage', 'reste', 'depassement', 'etatLibelle', 'budget'] as const
/** Les synthèses de portefeuille en lignes de liste : titre = libellé, statut = état de l'enveloppe, colonnes = les chiffres calculés par Cadre. */
const lignesPortefeuilles = (lu: unknown[], statut: string | undefined): Ligne[] =>
  (lu as Record<string, string | number | null>[])
    .map((p) => ({ id: `PTF:${String(p['code'])}`, type: 'portefeuille', titre: String(p['libelle']), statut: String(p['etat'] ?? p['budget']), extrait: Object.fromEntries(COLONNES_PORTEFEUILLE.map((k) => [k, p[k] ?? null])) }))
    .filter((l) => statut === undefined || l.statut === statut)

/** Lignes de l'agrégat qui répondent aux critères : colonnes d'extrait seulement (ce que la liste de l'IHM montre), jamais un champ interne. */
export const chercherAgregat = async (args: z.infer<typeof ARGS_CHERCHER_AGREGAT>, lire: Lecteur): Promise<{ readonly statut: 'ok' | 'refuse' | 'erreur'; readonly texte: string }> => {
  const a = AGREGATS.find((x) => x.nom === args.agregat)
  if (a === undefined) return { statut: 'erreur', texte: 'agregat_inconnu' }
  const c = args.criteres ?? {}
  const requete = new URLSearchParams({ type: a.type, ...(c.statut === undefined ? {} : { statut: c.statut }), ...(c.enjeu === undefined ? {} : { enjeu: c.enjeu }), ...(c.signal === undefined ? {} : { signal: c.signal }), ...(c.finSupportAvant === undefined ? {} : { finSupportAvant: c.finSupportAvant }), ...(c.statutBudget === undefined ? {} : { statutBudget: c.statutBudget }) })
  const r = await lire(a.nom === 'portefeuille' ? '/portfolios/summaries' : `/objects?${requete.toString()}`)
  if (r.statut === 401 || r.statut === 403) return { statut: 'refuse', texte: 'non_autorise' }
  if (r.statut >= 400) return { statut: 'erreur', texte: `requete_refusee_${String(r.statut)}` }
  let lignes: Ligne[]
  try {
    const lu: unknown = JSON.parse(r.corps)
    if (!Array.isArray(lu)) return { statut: 'erreur', texte: 'reponse_inattendue' }
    lignes = a.nom === 'portefeuille' ? lignesPortefeuilles(lu, c.statut) : (lu as Ligne[])
  } catch {
    return { statut: 'erreur', texte: 'reponse_inattendue' }
  }
  const colonne = (l: Ligne, nom: string): string | number | null | undefined => (nom === 'titre' ? l.titre : nom === 'statut' ? l.statut : l.extrait?.[nom])
  for (const [nom, valeur] of Object.entries(c.egalite ?? {})) lignes = lignes.filter((l) => { const v = colonne(l, nom); return v !== undefined && v !== null && norme(String(v)) === norme(valeur) })
  for (const p of c.plages ?? []) {
    lignes = lignes.filter((l) => {
      const v = colonne(l, p.colonne)
      if (v === undefined || v === null) return false
      if (typeof v === 'number') return (p.de === undefined || v >= Number(p.de)) && (p.a === undefined || v <= Number(p.a))
      const t = String(v)
      return (p.de === undefined || t >= p.de) && (p.a === undefined || t <= p.a)
    })
  }
  for (const t of c.tags ?? []) lignes = lignes.filter((l) => (l.tags ?? []).some((x) => norme(x) === norme(t)))
  if (args.tri !== undefined) {
    const { colonne: col, ordre } = args.tri
    const sens = ordre === 'desc' ? -1 : 1
    lignes = [...lignes].sort((x, y) => {
      const vx = colonne(x, col) ?? ''
      const vy = colonne(y, col) ?? ''
      return (vx < vy ? -1 : vx > vy ? 1 : 0) * sens
    })
  }
  const limite = args.limite ?? 20
  const compactes = lignes.slice(0, limite).map((l) => ({ id: l.id, titre: l.titre, statut: l.statut, ...(l.extrait === undefined ? {} : { colonnes: l.extrait }), ...(l.tags === undefined || l.tags.length === 0 ? {} : { tags: l.tags }), ...(l.signaux === undefined || l.signaux.length === 0 ? {} : { signaux: l.signaux }), ...(l.finSupport === undefined ? {} : { finSupport: l.finSupport }) }))
  return { statut: 'ok', texte: plafonnerResultat(JSON.stringify({ agregat: a.nom, total: lignes.length, retournes: compactes.length, lignes: compactes })) }
}
