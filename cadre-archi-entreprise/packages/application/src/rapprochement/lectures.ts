import {
  doublonsInitiatives as calculerDoublonsInitiatives, EnjId as SchemaEnjId, enjeuxDeIdee, err, ideesProches, LIMITE_PROCHES_DEPOT, LIMITE_PROCHES_FICHE, ok,
  type DateIso, type IdeeCandidate, type RaisonDoublon, type Idee, type IdeId, type Proximite, type Result, type StatutIdee,
} from '@cadre/domaine'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import { gouvernePartout, personnesDe, portefeuillesDuPerimetre, type EnjeuIdee } from '../ideation/commun.ts'
import type { PersonneAffichee } from '../ports/noms-personnes.ts'
import { enjeuxDe, enjeuxParId, soutiensDe, voitArchivee } from '../requetes/ideation.ts'
import { tous } from '../requetes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { clesDecideesLues, idDeIdee, type DepsRapprochement } from './commun.ts'

// Rapprochement des idées (UX-E24, LLD § 3.2 et § 4.1) : lectures. Le calcul est celui du domaine ; ici, les droits de lecture (pot commun), les données et les noms.
// Jamais la liste des votants, jamais un budget : une idée proche ne montre que des champs d'idée.

export type IdeeProcheVue = {
  readonly id: IdeId
  readonly titre: string
  readonly statut: StatutIdee
  readonly votes: number
  readonly demandeur: string
  readonly enjeux: readonly EnjeuIdee[]
  readonly proximite: Proximite
  readonly motsCommuns: readonly string[]
  readonly enjeuxCommuns: readonly string[]
}

export type SortieIdeesProches = { readonly proches: readonly IdeeProcheVue[]; readonly personnes: Readonly<Record<string, PersonneAffichee>> }

/** Rend les idées proches avec leurs champs d'affichage, dans l'ordre du calcul. */
const vuesDe = async (
  deps: DepsRapprochement,
  proches: ReturnType<typeof ideesProches>,
  parId: ReadonlyMap<string, Idee>,
): Promise<SortieIdeesProches> => {
  const enjeux = await enjeuxParId(deps)
  const vues = proches.flatMap((p): IdeeProcheVue[] => {
    const idee = parId.get(p.id)
    return idee === undefined ? [] : [{
      id: idee.id, titre: idee.titre, statut: idee.statut, votes: p.votes, demandeur: idee.creePar, enjeux: enjeuxDe(idee, enjeux),
      proximite: p.proximite, motsCommuns: p.motsCommuns, enjeuxCommuns: p.enjeuxCommuns,
    }]
  })
  return { proches: vues, personnes: await personnesDe(deps, vues.map((v) => v.demandeur)) }
}

const candidatesDe = (idees: readonly Idee[], votes: (id: IdeId) => number): readonly IdeeCandidate[] =>
  idees.map((i) => ({ id: i.id, titre: i.titre, statut: i.statut, enjeux: enjeuxDeIdee(i), votes: votes(i.id) }))

export type EntreeIdeesProchesDuTexte = { titre: string; enjeux?: readonly string[] | undefined }

/**
 * Au dépôt : les idées à l'étude proches d'un titre et d'enjeux saisis (3 au plus). Ouvert à toute personne connectée, comme le dépôt. Rien n'est écrit ni stocké.
 * Le titre fait de 1 à 200 caractères, 5 enjeux au plus (ID valides).
 */
export const ideesProchesDuTexte =
  (deps: DepsRapprochement) =>
  async (entree: EntreeIdeesProchesDuTexte): Promise<Result<SortieIdeesProches, ErreurCommande>> => {
    const acces = autoriser(deps, 'ideesProchesDuTexte')
    if (!acces.ok) return acces
    const titre = typeof entree.titre === 'string' ? entree.titre.trim() : ''
    if (titre === '' || titre.length > 200) return err(validation('titre', titre === '' ? 'requis' : 'trop_long'))
    const enjeux = entree.enjeux ?? []
    if (enjeux.length > 5 || enjeux.some((e) => !SchemaEnjId.safeParse(e).success)) return err(validation('enjeux', 'enjeu_invalide'))
    const soutien = await soutiensDe(deps)
    if (!soutien.ok) return soutien
    const idees = await tous(deps.index, 'idee')
    const proches = ideesProches({ titre, enjeux }, candidatesDe(idees, (id) => soutien.valeur(id, acces.valeur.id).votes), new Set(), LIMITE_PROCHES_DEPOT)
    return ok(await vuesDe(deps, proches, new Map(idees.map((i) => [i.id, i]))))
  }

export type LieeVue = { readonly id: IdeId; readonly titre: string; readonly statut: StatutIdee; readonly par: string; readonly le: DateIso }
export type FusionneeVue = { readonly id: IdeId; readonly titre: string; readonly le: DateIso }
export type SortieRapprochementIdee = SortieIdeesProches & {
  readonly liees: readonly LieeVue[]
  readonly fusionnees: readonly FusionneeVue[]
  /** Les gestes annoncés : le front n'affiche que ce que le serveur annonce ; la commande revérifie le rôle, le périmètre et le statut. */
  readonly gestes: { readonly decider: boolean; readonly fusionner: boolean }
}

/**
 * Sur la fiche d'une idée : ses idées proches (4 au plus, paires décidées retirées ; aucune si elle n'est pas à l'étude), celles qui lui sont liées, celles qui ont été
 * fusionnées dedans, et les gestes permis à la personne.
 */
export const rapprochementIdee =
  (deps: DepsRapprochement) =>
  async (entree: { id: string }): Promise<Result<SortieRapprochementIdee, ErreurCommande>> => {
    const id = idDeIdee(entree.id, 'id')
    if (!id.ok) return id
    const acces = autoriser(deps, 'rapprochementIdee', id.valeur)
    if (!acces.ok) return acces
    const u = acces.valeur
    const brut = await deps.index.lire(id.valeur)
    if (brut === undefined || brut.type !== 'idee' || (brut.statut === 'archivee' && !voitArchivee(u, brut))) return err({ code: 'objet_introuvable', id: id.valeur })
    const idee = brut
    const soutien = await soutiensDe(deps)
    if (!soutien.ok) return soutien
    const decidees = await clesDecideesLues(deps)
    if (!decidees.ok) return decidees
    const paires = deps.pairesRapprochement === undefined ? undefined : await deps.pairesRapprochement.lire()
    if (paires !== undefined && !paires.ok) return paires
    const idees = await tous(deps.index, 'idee')
    const parId = new Map(idees.map((i) => [i.id as string, i]))
    const aLEtude = idee.statut === 'a_l_etude'
    const proches = aLEtude
      ? ideesProches({ id: idee.id, titre: idee.titre, enjeux: enjeuxDeIdee(idee) }, candidatesDe(idees, (x) => soutien.valeur(x, u.id).votes), decidees.valeur, LIMITE_PROCHES_FICHE)
      : []
    const vues = await vuesDe(deps, proches, parId)
    const liees = Object.entries(paires?.valeur ?? {}).flatMap(([cle, p]): LieeVue[] => {
      if (p.decision !== 'liees') return []
      const autreId = cle.split('|').find((x) => x !== idee.id)
      const autre = autreId === undefined || !cle.split('|').includes(idee.id) ? undefined : parId.get(autreId)
      return autre === undefined || (autre.statut === 'archivee' && !voitArchivee(u, autre)) ? [] : [{ id: autre.id, titre: autre.titre, statut: autre.statut, par: p.par, le: p.le }]
    }).toSorted((x, y) => x.id.localeCompare(y.id))
    const fusionnees = idees.filter((i) => i.fusion?.dans === idee.id).map((i) => ({ id: i.id, titre: i.titre, le: i.fusion?.le ?? idee.creeLe })).toSorted((x, y) => x.id.localeCompare(y.id))
    const perimetre = await portefeuillesDuPerimetre(deps, u)
    const dansPerimetre = (i: Pick<Idee, 'portefeuille'>): boolean => i.portefeuille !== null && perimetre.includes(i.portefeuille)
    const procheDansPerimetre = vues.proches.some((p) => { const i = parId.get(p.id); return i !== undefined && dansPerimetre(i) })
    const porteur = u.roles.includes('porteur')
    const decider = aLEtude && (gouvernePartout(u) || (porteur && (dansPerimetre(idee) || procheDansPerimetre)))
    const fusionner = aLEtude && vues.proches.length > 0 && (gouvernePartout(u) || (porteur && dansPerimetre(idee) && procheDansPerimetre))
    // Les noms de ceux qui ont posé un lien s'ajoutent à ceux des déposants : l'écran ne montre jamais un identifiant brut quand l'annuaire connaît la personne.
    const personnes = liees.length === 0 ? vues.personnes : { ...vues.personnes, ...(await personnesDe(deps, liees.map((l) => l.par))) }
    return ok({ ...vues, personnes, liees, fusionnees, gestes: { decider, fusionner } })
  }

export type CoupleDoublonVue = {
  readonly a: string
  readonly b: string
  readonly proximite: Proximite
  readonly score: number
  readonly raisons: readonly RaisonDoublon[]
}
export type SortieDoublonsInitiatives = {
  readonly couples: readonly CoupleDoublonVue[]
  /** Titre de chaque initiative, application, enjeu et gap cité par un couple (ID vers titre) ; portefeuille et sponsor restent tels quels dans `raisons`. */
  readonly libelles: Readonly<Record<string, string>>
}

/**
 * Les couples d'initiatives qui semblent être la même (LLD § 3.3 et § 4.1) : paires décidées et paires déjà reliées par une adhérence qualifiée autre que `doublon` écartées
 * par le calcul du domaine. Architecte et gouvernance seulement. Rien n'est écrit.
 */
export const doublonsInitiatives =
  (deps: DepsRapprochement) =>
  async (): Promise<Result<SortieDoublonsInitiatives, ErreurCommande>> => {
    const acces = autoriser(deps, 'doublonsInitiatives')
    if (!acces.ok) return acces
    const decidees = await clesDecideesLues(deps)
    if (!decidees.ok) return decidees
    const initiatives = await tous(deps.index, 'initiative')
    const couples = calculerDoublonsInitiatives(initiatives, decidees.valeur)
    const citees = new Set(couples.flatMap((c) => [c.a, c.b]))
    const titres = new Map<string, string>()
    for (const type of ['initiative', 'application', 'enjeu', 'gap'] as const) {
      for (const o of await tous(deps.index, type)) titres.set(o.id, o.titre)
    }
    const libelles: Record<string, string> = {}
    for (const id of [...citees, ...couples.flatMap((c) => c.raisons.filter((r) => r.code !== 'meme_portefeuille' && r.code !== 'meme_sponsor' && r.code !== 'mots_proches').flatMap((r) => r.elements))]) {
      const titre = titres.get(id)
      if (titre !== undefined) libelles[id] = titre
    }
    return ok({
      couples: couples.map((c) => ({ a: c.a, b: c.b, proximite: c.proximite, score: c.score, raisons: c.raisons })),
      libelles,
    })
  }
