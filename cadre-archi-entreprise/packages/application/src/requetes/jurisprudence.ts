import {
  err, MAX_REGLES_JURISPRUDENCE, ok, typeDepuisId,
  type Decision, type Initiative, type Jurisprudence, type ObjetId, type Regle, type Result,
} from '@cadre/domaine'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { comparablesPour, decisionsDeRegle, plafonner, reglesEnEcart } from '../jurisprudence/calcul.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'

type Groupes = Jurisprudence['regles']

/**
 * Requête : jurisprudence d'une règle, d'un ADR ou d'une initiative, lue dans l'index. Règle : les décisions rendues sur elle.
 * ADR : celles des règles où il agit, hors lui. Initiative : celles des règles où elle est en écart, hors ses propres ADR, et
 * les décisions comparables classées par score.
 */
export const lireJurisprudence =
  (deps: DepsRequete) =>
  async (entree: { id: ObjetId }): Promise<Result<Jurisprudence, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireJurisprudence', entree.id)
    if (!acces.ok) return acces
    const type = typeDepuisId(entree.id)
    if (type !== 'regle' && type !== 'decision' && type !== 'initiative') return err(validation('id', 'type_non_pris_en_charge'))
    const cible = await deps.index.lire(entree.id)
    if (cible?.type !== type) return err({ code: 'objet_introuvable', id: entree.id })
    const [adrs, initiatives, regles] = await Promise.all([tous(deps.index, 'decision'), tous(deps.index, 'initiative'), tous(deps.index, 'regle')])
    const parIni = new Map<string, Initiative>(initiatives.map((i) => [i.id as string, i]))
    const titres = new Map<string, Regle>(regles.map((r) => [r.id as string, r]))
    const groupe = (regle: string, exclure: ReadonlySet<string>): Groupes[number] => {
      const { decisions, total } = plafonner(decisionsDeRegle(regle, adrs, parIni, exclure))
      return { regle: regle as Groupes[number]['regle'], titre: titres.get(regle)?.titre ?? '', decisions, total }
    }
    const resultat = (groupes: string[], exclure: ReadonlySet<string>, comparables: Jurisprudence['comparables'] = []): Result<Jurisprudence, ErreurCommande> =>
      ok({ cible: { type, id: entree.id }, regles: groupes.slice(0, MAX_REGLES_JURISPRUDENCE).map((r) => groupe(r, exclure)), comparables })

    if (cible.type === 'regle') return resultat([cible.id], new Set())
    if (cible.type === 'decision') {
      return resultat([...new Set(cible.liens.filter((l) => l.type === 'agit_sur').map((l) => l.cible as string))], new Set([cible.id]))
    }
    const ini = cible as Initiative
    const propres = new Set(adrs.filter((a: Decision) => a.liens.some((l) => l.type === 'decide_pour' && l.cible === ini.id)).map((a) => a.id as string))
    return resultat(reglesEnEcart(ini), propres, comparablesPour(ini, adrs, parIni))
  }
