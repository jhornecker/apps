import { Tjm, comparerCodes, capaciteEquipesPortefeuille, coutFacialTrimestriel, CoutAnnuelEquipe, err, type Result, GROUPES_CHOIX_EQUIPE, normaliserEquipe, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, resoudreEquipe, type Equipe, type EquipeResolue } from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tousVisibles } from './commun.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

// Référentiel des équipes en lecture : équipes déclarées regroupées par portefeuille puis transverses, capacité de chaque portefeuille (la somme de
// ses équipes, calculée ici et jamais saisie), usage de chaque équipe, anciens textes libres non reconnus. Aucun calcul dans le front.

export const EquipeVue = z.object({
  code: z.string(), libelle: z.string(), portefeuille: z.string().nullable(), personnes: z.number().int().min(0), active: z.boolean(),
  /** Enveloppe de coût renseignée (nulle sinon) : internes et externes avec leur coût annuel global, en euros. */
  internes: z.number().int().min(0).nullable(), coutInternes: z.number().int().min(0).nullable(),
  externes: z.number().int().min(0).nullable(), coutExternes: z.number().int().min(0).nullable(),
  /** Coût facial sur un trimestre, calculé ici (le quart de l'enveloppe annuelle) ; nul tant qu'aucun coût n'est renseigné. Affichage seul : le Budget n'en tient pas compte. */
  coutTrimestriel: z.number().int().min(0).nullable(),
  /** TJM propres de l'équipe (UX-E34), nuls = hérite du portefeuille puis du global ; la valeur résolue est servie par `lireTjm`. */
  tjmInterne: Tjm.nullable(), tjmExterne: Tjm.nullable(),
  /** Période d'activité (trimestres « AAAA-Tn »), nulle si l'équipe compte sur tous les trimestres. */
  debut: z.string().nullable(), fin: z.string().nullable(),
  /** Initiatives auxquelles l'équipe est affectée, et lots (non abandonnés) qu'elle porte, la sienne ou héritée. */
  initiatives: z.number().int().min(0), lots: z.number().int().min(0),
})
export type EquipeVue = z.infer<typeof EquipeVue>

export const SortieEquipes = z.object({
  /** Un groupe par portefeuille du paramétrage (même vide), puis un groupe `portefeuille: null` : les équipes transverses. */
  groupes: z.array(z.object({
    portefeuille: z.string().nullable(), libelle: z.string().nullable(),
    /** Capacité du groupe en ETP : la somme des personnes de ses équipes actives. */
    capacite: z.number().int().min(0),
    equipes: z.array(EquipeVue),
  })),
  /** Anciens textes libres de lots qui ne désignent aucune équipe déclarée : à rattacher (`rattacherEquipe`). */
  nonReconnues: z.array(z.object({ texte: z.string(), lots: z.number().int().min(1), initiatives: z.number().int().min(1) })),
  /** Ce que l'utilisateur peut faire, annoncé par le serveur. */
  droits: z.object({ declarer: z.boolean(), rattacher: z.boolean() }),
  erreur: z.string().nullable(), source: z.enum(['fichier', 'defaut']),
})
export type SortieEquipes = z.infer<typeof SortieEquipes>

/** Ce que dit une valeur d'équipe stockée : une équipe déclarée (avec son libellé), ou un ancien texte libre non reconnu. */
export const EquipeLue = z.discriminatedUnion('genre', [
  z.object({ genre: z.literal('declaree'), code: z.string(), libelle: z.string(), portefeuille: z.string().nullable(), active: z.boolean() }),
  z.object({ genre: z.literal('non_reconnue'), texte: z.string() }),
])
export type EquipeLue = z.infer<typeof EquipeLue>

export const versEquipeLue = (r: EquipeResolue | null): EquipeLue | null =>
  r === null ? null : r.genre === 'non_reconnue' ? r : { genre: 'declaree', code: r.equipe.code, libelle: r.equipe.libelle, portefeuille: r.equipe.portefeuille, active: r.equipe.active }

/** Équipe proposée à la saisie : le serveur dit dans quel groupe elle tombe (celles du portefeuille, transverses, autres). */
export const ChoixEquipeVue = z.object({ code: z.string(), libelle: z.string(), portefeuille: z.string().nullable(), groupe: z.enum(GROUPES_CHOIX_EQUIPE) })
export type ChoixEquipeVue = z.infer<typeof ChoixEquipeVue>

const tri = (a: Equipe, b: Equipe): number => a.libelle.localeCompare(b.libelle, 'fr')

export const lireEquipes =
  (deps: DepsPortefeuilles) =>
  async () => {
    const acces = autoriser(deps, 'lireEquipes')
    if (!acces.ok) return acces
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, erreur: null, source: 'defaut' as const }))
    const { equipes, portefeuilles } = etat.parametrage
    const initiatives = await tousVisibles(deps, 'initiative')
    const usage = new Map<string, { initiatives: number; lots: number }>()
    const inconnus = new Map<string, { texte: string; lots: number; initiatives: Set<string> }>()
    const compte = (code: string): { initiatives: number; lots: number } => {
      const c = usage.get(code) ?? { initiatives: 0, lots: 0 }
      usage.set(code, c)
      return c
    }
    for (const i of initiatives) {
      const deIni = resoudreEquipe(i.equipe, equipes)
      if (deIni?.genre === 'declaree') compte(deIni.equipe.code).initiatives += 1
      for (const l of i.lots) {
        const propre = resoudreEquipe(l.equipe, equipes)
        if (propre?.genre === 'non_reconnue') {
          const cle = normaliserEquipe(propre.texte)
          const e = inconnus.get(cle) ?? { texte: propre.texte, lots: 0, initiatives: new Set<string>() }
          e.lots += 1
          e.initiatives.add(i.id)
          inconnus.set(cle, e)
          continue
        }
        const effective = propre ?? deIni
        if (l.statut !== 'abandonne' && effective?.genre === 'declaree') compte(effective.equipe.code).lots += 1
      }
    }
    const vue = (e: Equipe): EquipeVue => ({
      ...e, internes: e.internes ?? null, coutInternes: e.coutInternes ?? null, externes: e.externes ?? null, coutExternes: e.coutExternes ?? null,
      coutTrimestriel: coutFacialTrimestriel(e), tjmInterne: e.tjmInterne, tjmExterne: e.tjmExterne, debut: e.debut ?? null, fin: e.fin ?? null, initiatives: usage.get(e.code)?.initiatives ?? 0, lots: usage.get(e.code)?.lots ?? 0,
    })
    const codes = [...portefeuilles.map((p) => ({ code: p.code, libelle: p.libelle })), ...[...new Set(equipes.flatMap((e) => (e.portefeuille !== null && !portefeuilles.some((p) => p.code === e.portefeuille) ? [e.portefeuille] : [])))].toSorted(comparerCodes).map((code) => ({ code, libelle: code }))]
    const groupes = [
      ...codes.map((p) => ({ portefeuille: p.code as string | null, libelle: p.libelle as string | null, capacite: capaciteEquipesPortefeuille(equipes, p.code), equipes: equipes.filter((e) => e.portefeuille === p.code).toSorted(tri).map(vue) })),
      { portefeuille: null, libelle: null, capacite: capaciteEquipesPortefeuille(equipes, null), equipes: equipes.filter((e) => e.portefeuille === null).toSorted(tri).map(vue) },
    ]
    const roles = acces.valeur.roles
    const permis = (action: 'creerEquipe' | 'rattacherEquipe'): boolean => roles.some((r) => (PERMISSIONS[action] as readonly string[]).includes(r))
    return ok({
      groupes,
      nonReconnues: [...inconnus.values()].map((e) => ({ texte: e.texte, lots: e.lots, initiatives: e.initiatives.size })).toSorted((a, b) => a.texte.localeCompare(b.texte, 'fr')),
      droits: { declarer: permis('creerEquipe'), rattacher: permis('rattacherEquipe') },
      erreur: etat.erreur, source: etat.source,
    })
  }

// --- Aperçu du coût facial de la fenêtre d'équipe (LLD exercice-budgetaire § 2.3) : la même fonction que l'enregistrement, rien n'est stocké. ---

export const EntreeApercuCoutEquipe = z.strictObject({ coutInternes: CoutAnnuelEquipe.optional(), coutExternes: CoutAnnuelEquipe.optional() })
export type EntreeApercuCoutEquipe = z.input<typeof EntreeApercuCoutEquipe>
export const SortieApercuCoutEquipe = z.object({ coutTrimestriel: z.number().int().min(0).nullable() })
export type SortieApercuCoutEquipe = z.infer<typeof SortieApercuCoutEquipe>

export const apercuCoutEquipe =
  (deps: DepsPortefeuilles) =>
  async (entree: EntreeApercuCoutEquipe): Promise<Result<SortieApercuCoutEquipe, ErreurCommande>> => {
    const acces = autoriser(deps, 'apercuCoutEquipe')
    if (!acces.ok) return acces
    const lu = EntreeApercuCoutEquipe.safeParse(entree)
    if (!lu.success) return err(validation(String(lu.error.issues[0]?.path[0] ?? ''), 'valeur_invalide'))
    return ok({ coutTrimestriel: coutFacialTrimestriel(lu.data) })
  }
