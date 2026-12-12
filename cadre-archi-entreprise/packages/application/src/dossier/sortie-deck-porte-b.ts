import { err, ok, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { indexerFaitsPorteB, type FaitRef, type FaitsPorteB, type OrigineFait } from './faits-porte-b.ts'

// Sortie de l'agent du deck de la porte B (LLD docs/lld/deck-porte-b.md § 4). Schéma strict : une sortie hors schéma est refusée entière, jamais
// « réparée ». L'agent ne produit que du texte et des **références** à des faits que le code lui a transmis ; le code remplace chaque référence par
// la valeur et l'origine qu'il a lui-même posées. Une slide libre ne porte donc aucun chiffre de l'agent.

/** Nombre de slides libres au plus (décision du porteur, 10 déc. : 3). */
export const PLAFOND_SLIDES_LIBRES = 3
export const A_COMPLETER = 'À compléter.'

const Texte = z.string().trim().min(1).max(700)
const Ref = z.string().regex(/^[A-Za-z_]+(\.[A-Za-z0-9_-]+)*$/).max(80)
const Court = (max: number) => z.string().trim().min(1).max(max)

export const SLIDES_FIXES_PORTE_B = ['garde', 'enjeux', 'okr', 'budget', 'porteurs', 'trajectoire', 'decision'] as const
export const ISSUES_DECK = ['go', 'go_avec_reserves', 'ajourne', 'no_go'] as const

const RecitFixe = z.strictObject({
  garde: Texte.nullable(),
  enjeux: Texte,
  okr: Texte,
  budget: Texte,
  porteurs: Texte,
  trajectoire: z.strictObject({ dependances: Texte, alertes: Texte }),
  decision: z.strictObject({ issue: z.enum(ISSUES_DECK), titre: Court(140), conditions: z.array(Court(200)).max(5) }),
})

const Bloc = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('texte'), titre: Court(60).nullable(), contenu: Texte }),
  z.strictObject({ type: z.literal('puces'), titre: Court(60).nullable(), puces: z.array(Court(200)).min(1).max(6) }),
  z.strictObject({ type: z.literal('citation'), ref: Ref }),
  z.strictObject({ type: z.literal('faits'), titre: Court(60).nullable(), lignes: z.array(z.strictObject({ libelle: Court(80), ref: Ref })).min(1).max(8) }),
  z.strictObject({ type: z.literal('tableau'), refs: z.array(Ref).min(1).max(12) }),
  z.strictObject({ type: z.literal('graphique'), forme: z.enum(['barres', 'courbes', 'jauge']), refs: z.array(Ref).min(1).max(8) }),
])

const SlideLibre = z.strictObject({
  apres: z.enum(SLIDES_FIXES_PORTE_B),
  titre: Court(90),
  sousTitre: Court(140).nullable(),
  gauche: z.array(Bloc).min(1).max(3),
  droite: z.array(Bloc).max(3),
})

export const SortieDeckPorteB = z.strictObject({ recit: RecitFixe, libres: z.array(SlideLibre).max(PLAFOND_SLIDES_LIBRES) })
export type SortieDeckPorteB = z.infer<typeof SortieDeckPorteB>
export type RecitPorteB = SortieDeckPorteB['recit']

// --- Forme résolue, envoyée au rendu : aucune référence, que des valeurs posées par le code. ----------------------------------------------------

export type LigneFaitResolue = { readonly libelle: string; readonly valeur: string | number | null; readonly origine: OrigineFait }
export type BlocResolu =
  | { readonly type: 'texte'; readonly titre: string | null; readonly contenu: string }
  | { readonly type: 'puces'; readonly titre: string | null; readonly puces: readonly string[] }
  | { readonly type: 'citation'; readonly texte: string; readonly origine: OrigineFait }
  | { readonly type: 'faits'; readonly titre: string | null; readonly lignes: readonly LigneFaitResolue[] }
  | { readonly type: 'tableau'; readonly lignes: readonly LigneFaitResolue[] }
  | { readonly type: 'graphique'; readonly forme: 'barres' | 'courbes' | 'jauge'; readonly points: readonly { readonly libelle: string; readonly valeur: number; readonly origine: OrigineFait }[] }
export type SlideLibreResolue = { readonly apres: (typeof SLIDES_FIXES_PORTE_B)[number]; readonly titre: string; readonly sousTitre: string | null; readonly gauche: readonly BlocResolu[]; readonly droite: readonly BlocResolu[] }

export type DeckResolu = { readonly recit: RecitPorteB; readonly libres: readonly SlideLibreResolue[]; readonly textesRetires: readonly string[] }
export type RefusDeck = { readonly code: 'ref_inconnue' | 'ref_incompatible'; readonly ref: string }

// --- Contrôle des chiffres (LLD § 4, Q3) : un nombre d'un texte rédigé doit exister dans les faits transmis. -----------------------------------

const JETON = /\d+(?:[.,]\d+)?/g
const normaliser = (jeton: string): string => String(Number(jeton.replace(',', '.')))

/** Tous les nombres que l'agent a le droit de citer : ceux des faits (valeurs, textes, dates, identifiants), leurs arrondis en k€ et les effectifs de listes. */
export const nombresAutorises = (faits: FaitsPorteB): ReadonlySet<string> => {
  const autorises = new Set<string>()
  const ajouter = (n: number): void => {
    if (!Number.isFinite(n)) return
    autorises.add(String(n))
    autorises.add(String(Math.round(n / 1000)))
    autorises.add(String(Math.round(n)))
  }
  const parcourir = (v: unknown): void => {
    if (typeof v === 'number') ajouter(v)
    else if (typeof v === 'string') for (const j of v.match(JETON) ?? []) autorises.add(normaliser(j))
    else if (Array.isArray(v)) {
      autorises.add(String(v.length))
      v.forEach(parcourir)
    } else if (v !== null && typeof v === 'object') Object.values(v).forEach(parcourir)
  }
  parcourir(faits)
  return autorises
}

/** Nombres d'un texte qui ne figurent pas dans les faits (vide : le texte est conforme). */
export const chiffresInconnus = (texte: string, autorises: ReadonlySet<string>): readonly string[] =>
  (texte.match(JETON) ?? []).map(normaliser).filter((n) => !autorises.has(n))

type BlocSortie = SortieDeckPorteB['libres'][number]['gauche'][number]
type SlideSortie = SortieDeckPorteB['libres'][number]

/** Outils de contrôle partagés par la résolution : test d'un texte, recherche d'un fait, ligne résolue. */
type ContexteDeck = {
  readonly sain: (chemin: string, texte: string) => boolean
  readonly fait: (ref: string) => Result<FaitRef, RefusDeck>
  readonly retires: string[]
}

const ligne = (f: FaitRef, libelle?: string): LigneFaitResolue => ({ libelle: libelle ?? f.libelle, valeur: f.valeur, origine: f.origine })

const creerContexte = (faits: FaitsPorteB): ContexteDeck => {
  const index = indexerFaitsPorteB(faits)
  const autorises = nombresAutorises(faits)
  const retires: string[] = []
  const sain = (chemin: string, texte: string): boolean => {
    if (chiffresInconnus(texte, autorises).length === 0) return true
    retires.push(chemin)
    return false
  }
  const fait = (ref: string): Result<FaitRef, RefusDeck> => {
    const f = index.get(ref)
    return f === undefined ? err({ code: 'ref_inconnue', ref }) : ok(f)
  }
  return { sain, fait, retires }
}

const resoudreRecit = (r: RecitPorteB, ctx: ContexteDeck): RecitPorteB => {
  const texte = (chemin: string, valeur: string): string => (ctx.sain(chemin, valeur) ? valeur : A_COMPLETER)
  return {
    garde: r.garde === null ? null : texte('recit.garde', r.garde),
    enjeux: texte('recit.enjeux', r.enjeux),
    okr: texte('recit.okr', r.okr),
    budget: texte('recit.budget', r.budget),
    porteurs: texte('recit.porteurs', r.porteurs),
    trajectoire: { dependances: texte('recit.trajectoire.dependances', r.trajectoire.dependances), alertes: texte('recit.trajectoire.alertes', r.trajectoire.alertes) },
    decision: {
      issue: r.decision.issue,
      titre: texte('recit.decision.titre', r.decision.titre),
      conditions: r.decision.conditions.filter((c, i) => ctx.sain(`recit.decision.conditions.${String(i)}`, c)),
    },
  }
}

/** Résout un bloc « faits » ; `null` si aucune ligne ne reste (libellés rejetés). */
const resoudreLignesFaits = (b: Extract<BlocSortie, { type: 'faits' }>, chemin: string, ctx: ContexteDeck): Result<BlocResolu | null, RefusDeck> => {
  const lignes: LigneFaitResolue[] = []
  for (const l of b.lignes) {
    const f = ctx.fait(l.ref)
    if (!f.ok) return f
    if (ctx.sain(`${chemin}.libelle`, l.libelle)) lignes.push(ligne(f.valeur, l.libelle))
  }
  return ok(lignes.length > 0 ? { type: 'faits', titre: b.titre, lignes } : null)
}

const resoudreTableau = (b: Extract<BlocSortie, { type: 'tableau' }>, ctx: ContexteDeck): Result<BlocResolu, RefusDeck> => {
  const lignes: LigneFaitResolue[] = []
  for (const ref of b.refs) {
    const f = ctx.fait(ref)
    if (!f.ok) return f
    lignes.push(ligne(f.valeur))
  }
  return ok({ type: 'tableau', lignes })
}

const resoudreGraphique = (b: Extract<BlocSortie, { type: 'graphique' }>, ctx: ContexteDeck): Result<BlocResolu, RefusDeck> => {
  const points: { libelle: string; valeur: number; origine: OrigineFait }[] = []
  for (const ref of b.refs) {
    const f = ctx.fait(ref)
    if (!f.ok) return f
    if (typeof f.valeur.valeur !== 'number') return err({ code: 'ref_incompatible', ref })
    points.push({ libelle: f.valeur.libelle, valeur: f.valeur.valeur, origine: f.valeur.origine })
  }
  return ok({ type: 'graphique', forme: b.forme, points })
}

const resoudreCitation = (b: Extract<BlocSortie, { type: 'citation' }>, ctx: ContexteDeck): Result<BlocResolu, RefusDeck> => {
  const f = ctx.fait(b.ref)
  if (!f.ok) return f
  if (typeof f.valeur.valeur !== 'string') return err({ code: 'ref_incompatible', ref: b.ref })
  return ok({ type: 'citation', texte: f.valeur.valeur, origine: f.valeur.origine })
}

/** Résout un bloc ; `null` = bloc écarté (texte rejeté ou liste vide). */
const resoudreBloc = (b: BlocSortie, chemin: string, ctx: ContexteDeck): Result<BlocResolu | null, RefusDeck> => {
  switch (b.type) {
    case 'texte':
      return ok(ctx.sain(chemin, b.contenu) ? { type: 'texte', titre: b.titre, contenu: b.contenu } : null)
    case 'puces': {
      const puces = b.puces.filter((p, k) => ctx.sain(`${chemin}.${String(k)}`, p))
      return ok(puces.length > 0 ? { type: 'puces', titre: b.titre, puces } : null)
    }
    case 'citation':
      return resoudreCitation(b, ctx)
    case 'faits':
      return resoudreLignesFaits(b, chemin, ctx)
    case 'tableau':
      return resoudreTableau(b, ctx)
    case 'graphique':
      return resoudreGraphique(b, ctx)
  }
}

/** Résout les blocs d'une colonne ; s'arrête au premier refus de référence. */
const resoudreColonne = (blocs: readonly BlocSortie[], base: string, cote: string, ctx: ContexteDeck): Result<BlocResolu[], RefusDeck> => {
  const colonne: BlocResolu[] = []
  for (const [j, b] of blocs.entries()) {
    const r = resoudreBloc(b, `${base}.${cote}.${String(j)}`, ctx)
    if (!r.ok) return r
    if (r.valeur !== null) colonne.push(r.valeur)
  }
  return ok(colonne)
}

/** Résout une slide libre ; `null` = slide retirée (titre douteux ou colonne de gauche vide, consigné dans `retires`). */
const resoudreSlideLibre = (s: SlideSortie, i: number, ctx: ContexteDeck): Result<SlideLibreResolue | null, RefusDeck> => {
  const base = `libres.${String(i)}`
  // Un titre qui cite un nombre inconnu retire la slide : sans titre sûr, elle n'a plus de sens.
  if (!ctx.sain(`${base}.titre`, s.titre) || (s.sousTitre !== null && !ctx.sain(`${base}.sousTitre`, s.sousTitre))) return ok(null)
  const gauche = resoudreColonne(s.gauche, base, 'gauche', ctx)
  if (!gauche.ok) return gauche
  const droite = resoudreColonne(s.droite, base, 'droite', ctx)
  if (!droite.ok) return droite
  if (gauche.valeur.length === 0) {
    ctx.retires.push(`${base}.vide`)
    return ok(null)
  }
  return ok({ apres: s.apres, titre: s.titre, sousTitre: s.sousTitre, gauche: gauche.valeur, droite: droite.valeur })
}

/**
 * Vérifie la sortie contre les faits : toute référence doit exister et convenir à son bloc (sinon le deck entier est refusé), puis chaque texte
 * rédigé est contrôlé (un nombre inconnu remplace **ce texte seul** par « À compléter », listé dans `textesRetires`). Pure.
 */
export const resoudreDeckPorteB = (sortie: SortieDeckPorteB, faits: FaitsPorteB): Result<DeckResolu, RefusDeck> => {
  const ctx = creerContexte(faits)
  const recit = resoudreRecit(sortie.recit, ctx)
  const libres: SlideLibreResolue[] = []
  for (const [i, s] of sortie.libres.entries()) {
    const r = resoudreSlideLibre(s, i, ctx)
    if (!r.ok) return r
    if (r.valeur !== null) libres.push(r.valeur)
  }
  return ok({ recit, libres, textesRetires: ctx.retires })
}
