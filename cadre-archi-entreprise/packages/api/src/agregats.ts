import { LIMITES_CHAT, plafonnerResultat } from '@cadre/application'
import { z } from 'zod'
import { avecNomsLisibles, titreLisible } from './noms-lisibles.ts'

// UX-E18-F14 : lecture par agrégats. `lire(ids)` rend la grappe d'un objet (sa fiche et ses parties) en appelant les lectures existantes par `inject()` avec
// l'identité de l'appelant : **aucun droit n'est décidé ici**. Une partie refusée par l'API sort `{ partie, etat: "non_autorise" }`, sans contenu ni compte.
// `chercher(agregat, criteres)` filtre la liste de l'agrégat sur ses colonnes (égalité, plage, tags) et rend des lignes compactes.

export const NOMS_AGREGATS = ['initiative', 'application', 'decision', 'enjeu', 'capacite', 'instance', 'exercice', 'regle', 'nc', 'technologie', 'portefeuille', 'gap'] as const
export type NomAgregat = (typeof NOMS_AGREGATS)[number]

type Partie = {
  readonly nom: string
  readonly chemin: string
  /** Rendue par défaut ; sinon seulement si `detail` la nomme. */
  readonly defaut: boolean
  /** Quand la route rend plus que l'objet (un arbre), garde ce qui le concerne ; `undefined` : l'objet n'y figure pas. */
  readonly extrait?: (donnee: unknown, id: string) => unknown
}
type Agregat = { readonly nom: NomAgregat; readonly type: string; readonly prefixes: RegExp; readonly parties: readonly Partie[]; /** Identifiant tel que les routes l'attendent (le préfixe `PTF:` n'en fait pas partie). */ readonly cle?: (id: string) => string }

/** Dans l'arbre des enjeux, la ligne de l'enjeu : code, résultats clés avec valeur actuelle (calculée par le serveur pour le mode « calculé ») et progression, alertes. */
function resultatsClesDe(arbre: unknown, id: string): unknown {
  type Ligne = { id: string; code?: string; titre: string; resultatsCles?: unknown; alertes?: unknown; operationnels?: Ligne[] }
  const a = arbre as { strategiques?: Ligne[]; nonRattaches?: Ligne[] }
  const lignes = [...(a.strategiques ?? []), ...(a.strategiques ?? []).flatMap((s) => s.operationnels ?? []), ...(a.nonRattaches ?? [])]
  const l = lignes.find((x) => x.id === id)
  if (l === undefined) return undefined
  return { code: l.code ?? null, titre: l.titre, resultatsCles: l.resultatsCles ?? [], alertes: l.alertes ?? [], note: 'actuel et progression sont calculés par Cadre (nul = « à mesurer »), jamais par vous.' }
}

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
  // Rejeu du 16 décembre (Q40, Q41) : la fiche porte la valeur saisie ; la valeur calculée et la progression des résultats clés sont celles de l'arbre des enjeux, calculées par Cadre.
  { nom: 'enjeu', type: 'enjeu', prefixes: /^ENJ-\d{2,}$/, parties: [FICHE, ALERTES, { nom: 'resultats_cles', chemin: '/stakes/tree', defaut: true, extrait: resultatsClesDe }] },
  // Rejeu du 16 décembre (Q1, Q53) : la recherche trouvait G-01 mais `lire` répondait « introuvable » faute d'agrégat. Un gap se lit par sa fiche (l'enjeu qu'il sert, l'écart, la priorité, l'échéance).
  { nom: 'gap', type: 'gap', prefixes: /^G-\d{2,}$/, parties: [FICHE] },
  { nom: 'capacite', type: 'capacite', prefixes: /^CAP-\d{2,}$/, parties: [FICHE, ALERTES] },
  // Préparer un comité (rejeu du 15 décembre : plafond d'appels atteint) : la séance (ordre du jour, points, décisions attendues) vient dans la même lecture que la fiche.
  { nom: 'instance', type: 'instance', prefixes: /^(?:INS-\d{2,}|REV-\d{4}-\d{2})$/, parties: [FICHE, { nom: 'seance', chemin: '/instances/:id/seance', defaut: true }] },
  {
    nom: 'exercice', type: 'exercice', prefixes: /^EXE-\d{4}(?:-(?:A|T[1-4]|S[12]))?$/,
    // Rejeu du 16 décembre (Q28) : sur l'écran d'une campagne (EXE-2027-A), l'identifiant de la page est celui de la campagne ; elle se lit par son exercice.
    cle: (id) => id.slice(0, 8),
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
  try {
    const brut: unknown = JSON.parse(r.corps)
    if (p.extrait === undefined) return { partie: p.nom, etat: 'ok', donnee: resumer(avecNomsLisibles(brut)) }
    const part = p.extrait(brut, id)
    return part === undefined ? { partie: p.nom, etat: 'absente' } : { partie: p.nom, etat: 'ok', donnee: resumer(avecNomsLisibles(part, (brut as { noms?: never }).noms)) }
  } catch { return { partie: p.nom, etat: 'indisponible' } }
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
  return tenirDansLaLimite(sorties, new Set(args.detail ?? []))
}

/**
 * Rejeu du 15 décembre (INI-014, Q30) : une grosse fiche était coupée en pleine ligne et le modèle n'avait plus le détail. Tant que le texte dépasse la limite, la plus grosse partie est
 * REMPLACÉE par un aperçu (sauf une partie demandée en `detail`) (début de la partie) avec sa taille et la façon de la lire en entier ; rien n'est coupé sans le dire, et la partie résumée est nommée.
 */
const tenirDansLaLimite = (sorties: { id: string; parties?: PartieLue[]; [cle: string]: unknown }[], demandees: ReadonlySet<string>): string => {
  const max = LIMITES_CHAT.resultatOutil
  let texte = JSON.stringify(sorties)
  let apercu = 1500
  while (texte.length > max) {
    let plus: { partie: PartieLue; taille: number } | undefined
    for (const g of sorties) for (const p of g.parties ?? []) {
      const taille = JSON.stringify(p.donnee ?? '').length
      const deja = (p.donnee as { resume?: boolean } | undefined)?.resume === true
      if (p.etat === 'ok' && !deja && !demandees.has(p.partie) && taille > apercu && (plus === undefined || taille > plus.taille)) plus = { partie: p, taille }
    }
    if (plus === undefined) {
      if (apercu <= 300) break
      apercu = Math.floor(apercu / 2)
      continue
    }
    const complet = JSON.stringify(plus.partie.donnee)
    ;(plus.partie as { donnee?: unknown }).donnee = { resume: true, tailleCaracteres: plus.taille, apercu: complet.slice(0, apercu), note: `Partie « ${plus.partie.partie} » trop grosse pour tenir : seul son début est rendu. Pour la lire en entier, appelez lire avec un seul identifiant et detail: ["${plus.partie.partie}"], ou utilisez appeler_operation avec limite et decalage.` }
    texte = JSON.stringify(sorties)
  }
  return plafonnerResultat(texte)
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
    /** Texte contenu dans l'identifiant, le titre ou une colonne (sans casse ni accents) : « postgre » trouve PostgreSQL 14. Pour une technologie, le produit endoflife.date est cherché aussi. */
    recherche: z.string().min(1).max(80).optional(),
    egalite: z.record(z.string().max(40), z.string().max(200)).optional(),
    plages: z.array(Plage).max(5).optional(),
    tags: z.array(z.string().max(80)).max(10).optional(),
  }).optional(),
  tri: z.strictObject({ colonne: z.string().min(1).max(40), ordre: z.enum(['asc', 'desc']).optional() }).optional(),
  limite: z.number().int().min(1).max(50).optional(),
})

type Ligne = { id: string; type: string; titre: string; statut: string; extrait?: Record<string, string | number | null>; tags?: string[]; signaux?: unknown[]; finSupport?: unknown; libelles?: Record<string, string> }
const norme = (s: string): string => s.normalize('NFD').replaceAll(/[̀-ͯ]/g, '').toLowerCase()

const COLONNES_PORTEFEUILLE = ['enveloppe', 'arbitre', 'engage', 'projete', 'atterrissage', 'reste', 'depassement', 'atterrissageAuDessus', 'signalLibelle', 'etatLibelle', 'budget'] as const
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
  // Rejeu du 16 décembre (Q30, Q17) : coût total et montant accordé viennent du service des totaux, pour que l'assistant n'ouvre pas les fiches une par une.
  const touche = (nom: string): boolean => COLONNES_COUT.includes(nom)
  const besoinCout = a.nom === 'initiative' && (touche(args.tri?.colonne ?? '') || (c.egalite !== undefined && Object.keys(c.egalite).some(touche)) || (c.plages ?? []).some((p) => touche(p.colonne)))
  if (besoinCout) lignes = await avecCouts(lignes, lire)
  const egalites = Object.entries(c.egalite ?? {})
  // Rejeu du 15 décembre : « Parcours patient » (libellé) ne trouvait rien là où la colonne porte le code `parcours` : le libellé du paramétrage est accepté comme le code.
  const portefeuilles = a.nom !== 'portefeuille' && egalites.some(([nom]) => nom === 'portefeuille') ? await libellesPortefeuilles(lire) : new Map<string, string>()
  for (const [nom, valeur] of egalites) {
    const attendu = nom === 'portefeuille' ? portefeuilles.get(norme(valeur)) ?? valeur : valeur
    lignes = lignes.filter((l) => { const v = colonne(l, nom); return v !== undefined && v !== null && norme(String(v)) === norme(attendu) })
  }
  for (const p of c.plages ?? []) {
    lignes = lignes.filter((l) => {
      const v = colonne(l, p.colonne)
      if (v === undefined || v === null) return false
      if (typeof v === 'number') return (p.de === undefined || v >= Number(p.de)) && (p.a === undefined || v <= Number(p.a))
      const t = String(v)
      return (p.de === undefined || t >= p.de) && (p.a === undefined || t <= p.a)
    })
  }
  if (c.recherche !== undefined) {
    const mot = norme(c.recherche)
    lignes = lignes.filter((l) => [l.id, l.titre, ...Object.values(l.extrait ?? {})].some((v) => v !== null && v !== undefined && norme(String(v)).includes(mot)))
  }
  for (const t of c.tags ?? []) lignes = lignes.filter((l) => (l.tags ?? []).some((x) => norme(x) === norme(t)))
  if (args.tri !== undefined) {
    const { colonne: col, ordre } = args.tri
    const sens = ordre === 'desc' ? -1 : 1
    lignes = [...lignes].sort((x, y) => {
      const vx = colonne(x, col)
      const vy = colonne(y, col)
      // Une valeur absente (montant accordé non arbitré, par exemple) reste en fin de liste, quel que soit le sens.
      if (vx === undefined || vx === null) return vy === undefined || vy === null ? 0 : 1
      if (vy === undefined || vy === null) return -1
      return (vx < vy ? -1 : vx > vy ? 1 : 0) * sens
    })
  }
  const limite = args.limite ?? 20
  if (a.nom === 'initiative' && !besoinCout) lignes = [...(await avecCouts(lignes.slice(0, limite), lire)), ...lignes.slice(limite)]
  // Technologie absente du référentiel : la liste officielle endoflife.date propose le produit à rattacher (le code cherche, le modèle ne devine pas un nom de produit).
  const produits = a.nom === 'technologie' && c.recherche !== undefined ? await produitsEndoflife(c.recherche, lire) : undefined
  const compacte = (l: Ligne) => ({ id: l.id, titre: titreLisible(l.titre), statut: l.statut, ...(l.extrait === undefined ? {} : { colonnes: l.extrait }), ...(l.tags === undefined || l.tags.length === 0 ? {} : { tags: l.tags }), ...(l.signaux === undefined || l.signaux.length === 0 ? {} : { signaux: l.signaux }), ...(l.finSupport === undefined ? {} : { finSupport: l.finSupport }), ...(l.libelles === undefined ? {} : { noms: l.libelles }) })
  // Le texte rendu ne doit jamais être coupé en pleine ligne (le modèle croirait la liste finie) : on retire des lignes entières jusqu'à ce que tout tienne, et on dit ce qui reste.
  let n = Math.min(limite, lignes.length)
  for (;;) {
    const compactes = lignes.slice(0, n).map(compacte)
    const texte = JSON.stringify({ agregat: a.nom, total: lignes.length, retournes: n, ...(produits === undefined ? {} : { produitsEndoflife: produits }), ...(n < lignes.length ? { reste: lignes.length - n, note: 'Liste incomplète : affinez les critères ou demandez la suite avec une limite plus petite.' } : {}), lignes: compactes })
    if (texte.length <= LIMITES_CHAT.resultatOutil || n <= 1) return { statut: 'ok', texte: plafonnerResultat(texte) }
    n = Math.max(1, Math.floor(n / 2))
  }
}

/** Produits de la liste endoflife.date proches du texte cherché (service de recherche de produits) ; rien si la liste est indisponible. */
const produitsEndoflife = async (texte: string, lire: Lecteur): Promise<readonly string[] | undefined> => {
  const r = await lire(`/technologies/products?nom=${encodeURIComponent(texte)}&q=${encodeURIComponent(texte)}`)
  if (r.statut >= 400) return undefined
  try {
    const p = JSON.parse(r.corps) as { resultats?: unknown }
    return Array.isArray(p.resultats) ? p.resultats.filter((x): x is string => typeof x === 'string').slice(0, 10) : undefined
  } catch { return undefined }
}

const COLONNES_COUT = ['coutTotal', 'montantAccorde']

/**
 * Ajoute à chaque initiative `coutTotal` (demandé, accompagnement compris) et `montantAccorde` (nul tant que rien n'est arbitré), lus dans les totaux calculés par Cadre
 * (`/budget/initiatives/:id/totals`) : aucun calcul ici. Extension Budget absente ou totaux refusés : les colonnes restent absentes.
 */
const avecCouts = async (lignes: Ligne[], lire: Lecteur): Promise<Ligne[]> => {
  const resultat: Ligne[] = []
  for (let i = 0; i < lignes.length; i += 8) {
    resultat.push(...(await Promise.all(lignes.slice(i, i + 8).map(async (l) => {
      const r = await lire(`/budget/initiatives/${encodeURIComponent(l.id)}/totals`)
      if (r.statut >= 400) return l
      try {
        const t = JSON.parse(r.corps) as { demande?: { total?: unknown }; accorde?: unknown }
        const total = typeof t.demande?.total === 'number' ? t.demande.total : null
        const accorde = typeof t.accorde === 'number' ? t.accorde : null
        return { ...l, extrait: { ...l.extrait, coutTotal: total, montantAccorde: accorde } }
      } catch { return l }
    }))))
  }
  return resultat
}

/** Libellé (sans casse ni accents) → code, pour les portefeuilles du paramétrage. */
const libellesPortefeuilles = async (lire: Lecteur): Promise<Map<string, string>> => {
  const r = await lire('/portfolios')
  const m = new Map<string, string>()
  if (r.statut >= 400) return m
  try {
    for (const p of (JSON.parse(r.corps) as { portefeuilles?: { code: string; libelle: string }[] }).portefeuilles ?? []) m.set(norme(p.libelle), p.code)
  } catch { /* libellé non résolu : la valeur saisie est comparée telle quelle */ }
  return m
}
