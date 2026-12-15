import {
  CodeParametre, err, JoursValorises, NatureTjm, normaliserEquipe, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, resoudreTjm, SurchargeTjm, TjmGlobal, tjmDesNiveaux,
  TjmResolu, valoriser, Valorisation, type Result, type TjmDesNiveaux,
} from '@cadre/domaine'
import { z } from 'zod'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import type { DepsPortefeuilles } from './portefeuilles.ts'

// UX-E34 : lecture des TJM des trois niveaux avec leur origine, et valorisation d'une charge en jours (RG-TJM-06). Aucun calcul dans le front.

const Resolus = z.strictObject({ interne: TjmResolu, externe: TjmResolu.nullable() })
const LignePortefeuilleTjm = z.strictObject({ code: CodeParametre, libelle: z.string(), propre: SurchargeTjm, resolu: Resolus })
const LigneEquipeTjm = LignePortefeuilleTjm.extend({ portefeuille: CodeParametre.nullable(), active: z.boolean() })

export const LectureTjm = z.strictObject({
  global: TjmGlobal,
  /** Ce qu'un niveau sans valeur propre et sans portefeuille hérite : le global, avec son origine (le front ne réécrit pas la règle d'héritage). */
  globalResolu: Resolus,
  portefeuilles: z.array(LignePortefeuilleTjm),
  equipes: z.array(LigneEquipeTjm),
  /** Nombre de portefeuilles et d'équipes qui portent au moins une valeur propre. */
  surcharges: z.strictObject({ portefeuilles: z.number().int(), equipes: z.number().int() }),
  /** Le rôle de l'utilisateur permet de saisir les TJM (le serveur revalide chaque écriture). */
  modifiable: z.boolean(),
  erreur: z.string().nullable(),
  source: z.enum(['fichier', 'defaut']),
})
export type LectureTjm = z.infer<typeof LectureTjm>

const auMoinsUne = (s: SurchargeTjm): boolean => s.interne !== null || s.externe !== null

const resoudre = (niveaux: TjmDesNiveaux, cible: { portefeuille?: string; equipe?: string }): z.infer<typeof Resolus> => ({
  // L'interne est toujours résolu (le global interne est requis).
  interne: resoudreTjm(niveaux, cible, 'interne') ?? { valeur: niveaux.global.interne, origine: 'global' },
  externe: resoudreTjm(niveaux, cible, 'externe'),
})

/** Les TJM global, des portefeuilles et des équipes : valeur propre, valeur résolue et origine. Tous les rôles. */
export const lireTjm =
  (deps: DepsPortefeuilles) =>
  async (): Promise<Result<LectureTjm, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireTjm')
    if (!acces.ok) return acces
    const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, erreur: null, source: 'defaut' as const }))
    const p = etat.parametrage
    const niveaux = tjmDesNiveaux(p)
    const portefeuilles = p.portefeuilles.map((x) => ({ code: x.code, libelle: x.libelle, propre: { interne: x.tjmInterne, externe: x.tjmExterne }, resolu: resoudre(niveaux, { portefeuille: x.code }) }))
    const equipes = p.equipes.map((x) => ({
      code: x.code, libelle: x.libelle, portefeuille: x.portefeuille, active: x.active, propre: { interne: x.tjmInterne, externe: x.tjmExterne }, resolu: resoudre(niveaux, { equipe: x.code }),
    }))
    return ok({
      global: p.tjm, globalResolu: resoudre(niveaux, {}), portefeuilles, equipes,
      surcharges: { portefeuilles: portefeuilles.filter((x) => auMoinsUne(x.propre)).length, equipes: equipes.filter((x) => auMoinsUne(x.propre)).length },
      modifiable: acces.valeur.roles.some((r) => PERMISSIONS.definirTjmGlobal.includes(r)),
      erreur: etat.erreur, source: etat.source,
    })
  }

export const EntreeValoriserCharge = z.strictObject({
  jours: JoursValorises, nature: NatureTjm, portefeuille: z.string().trim().min(1).max(120).optional(), equipe: z.string().trim().min(1).max(120).optional(),
})
export type EntreeValoriserCharge = z.input<typeof EntreeValoriserCharge>

/** La valorisation et le libellé de l'entité (portefeuille ou équipe) dont vient le TJM ; nul pour le global. */
export const SortieValorisation = Valorisation.extend({ origineNom: z.string().nullable() })
export type SortieValorisation = z.infer<typeof SortieValorisation>

/** Code, ou libellé exact sans casse ni accents. */
const trouver = <T extends { readonly code: string; readonly libelle: string }>(liste: readonly T[], texte: string): T | undefined =>
  liste.find((x) => x.code === texte) ?? liste.find((x) => normaliserEquipe(x.libelle) === normaliserEquipe(texte))

/**
 * Valorise une charge en jours au TJM résolu (RG-TJM-06 : euros entiers). Le portefeuille de référence est celui dit, sinon celui de l'équipe (Q2).
 * `tjm_non_renseigne` : seul l'externe global peut manquer. Tous les rôles.
 */
export const valoriserCharge =
  (deps: DepsPortefeuilles) =>
  async (entree: EntreeValoriserCharge): Promise<Result<SortieValorisation, ErreurCommande>> => {
    const acces = autoriser(deps, 'valoriserCharge')
    if (!acces.ok) return acces
    const lu = EntreeValoriserCharge.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const p = (await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))).parametrage
    const portefeuille = lu.data.portefeuille === undefined ? undefined : trouver(p.portefeuilles, lu.data.portefeuille)
    if (lu.data.portefeuille !== undefined && portefeuille === undefined) return err(validation('portefeuille', 'portefeuille_inconnu'))
    const equipe = lu.data.equipe === undefined ? undefined : trouver(p.equipes, lu.data.equipe)
    if (lu.data.equipe !== undefined && equipe === undefined) return err(validation('equipe', 'equipe_inconnue'))
    const cible = { ...(portefeuille === undefined ? {} : { portefeuille: portefeuille.code }), ...(equipe === undefined ? {} : { equipe: equipe.code }) }
    const tjm = resoudreTjm(tjmDesNiveaux(p), cible, lu.data.nature)
    if (tjm === null) return err({ code: 'tjm_non_renseigne', nature: lu.data.nature })
    // Le portefeuille qui a fourni la valeur : celui dit, sinon celui de l'équipe.
    const codePortefeuille = portefeuille?.code ?? equipe?.portefeuille ?? null
    const origineNom = tjm.origine === 'equipe' ? (equipe?.libelle ?? null) : tjm.origine === 'portefeuille' ? (p.portefeuilles.find((x) => x.code === codePortefeuille)?.libelle ?? null) : null
    return ok({
      jours: lu.data.jours, nature: lu.data.nature, unite: 'EUR', tjm, portefeuille: portefeuille?.code ?? null, equipe: equipe?.code ?? null,
      montant: valoriser(lu.data.jours, tjm), origineNom,
    })
  }
