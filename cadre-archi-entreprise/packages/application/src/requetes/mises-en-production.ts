import {
  bloqueePar, documentsManquants, err, etatRelease, ok, releaseDecidable, releaseInscriptible, TYPES_DOCUMENT_GOUVERNANCE, TYPES_DOCUMENT_MEP,
  type DateIso, type DecisionComite, type EtatRelease, type InstanceId, type IniId, type Initiative, type Instance, type Nc, type Passage, type Release, type Result, type TypeDocumentGouvernance,
  estPersonneDesignee,
} from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import { tous, type DepsRequete } from './commun.ts'

// Lecture des mises en production (UX-E16) : tout est calculé ici, par le code ; le front affiche tel quel (état, inscriptible, décidable, gestes).

export type DocumentVue = { readonly type: TypeDocumentGouvernance; readonly lien: { readonly url: string; readonly libelle: string; readonly par: string; readonly le: DateIso } | null }

export type ReleaseVue = {
  readonly id: string
  readonly initiative: IniId
  readonly titreInitiative: string
  readonly lot: string | null
  readonly titreLot: string | null
  readonly version: string
  readonly prevue: DateIso | null
  readonly reelle: DateIso | null
  readonly commentaire: string
  /** Séance, date et décision du passage montré (le dernier ; dans la vue d'une séance, celui de cette séance). */
  readonly seance: InstanceId | null
  readonly dateSeance: DateIso | null
  readonly decision: DecisionComite | null
  readonly documents: readonly { readonly type: TypeDocumentGouvernance; readonly fourni: boolean }[]
  /** Non-conformité née de la décision de ce passage. */
  readonly nc: string | null
  /** Calculés par le serveur (RG-MEP-023, 032, 034) : le front ne les déduit pas. */
  readonly etat: EtatRelease
  readonly inscriptible: boolean
  readonly decidable: boolean
  readonly retirable: boolean
  /** Nombre de passages au comité (reports compris). */
  readonly passages: number
}

export type NcMepVue = { readonly id: string; readonly initiative: IniId; readonly release: string | null; readonly intitule: string; readonly description: string; readonly bloquante: boolean; readonly levee: boolean }
export type SeanceMep = { readonly id: InstanceId; readonly date: DateIso; readonly statut: Instance['statut'] }

export type VueInitiativeMep = {
  readonly documents: readonly DocumentVue[]
  readonly releases: readonly ReleaseVue[]
  readonly ncs: readonly NcMepVue[]
  readonly lots: readonly { readonly id: string; readonly titre: string }[]
  /** Séances du comité auxquelles on peut encore inscrire (ni tenues ni closes). */
  readonly seances: readonly SeanceMep[]
  /** NC bloquante qui refuse toute inscription de l'initiative (RG-MEP-042). */
  readonly bloqueePar: string | null
  /** Alertes non bloquantes (Q4) : `documents_gouvernance_manquants` quand un des trois liens manque. */
  readonly alertes: readonly 'documents_gouvernance_manquants'[]
  readonly gestes: { readonly documents: boolean; readonly releases: boolean; readonly inscrire: boolean; readonly ncs: boolean }
}

export type VueSeanceMep = {
  readonly seance: SeanceMep
  readonly releases: readonly ReleaseVue[]
  readonly inscriptibles: readonly ReleaseVue[]
  readonly gestes: { readonly inscrire: boolean; readonly decider: boolean }
}

const aLeRole = (u: Utilisateur, action: keyof typeof PERMISSIONS): boolean => u.roles.some((r) => (PERMISSIONS[action] as readonly string[]).includes(r))
const droitInitiative = (i: Initiative, u: Utilisateur): boolean => u.roles.includes('architecte') || (u.roles.includes('porteur') && (estPersonneDesignee(i.porteur, u.id, u.idAnnuaire) || i.creePar === u.id))

const ncsComiteDe = (ncs: readonly Nc[], initiative: IniId): readonly Nc[] =>
  ncs.filter((n) => n.source === 'comite_mep' && n.liens.some((l) => l.type === 'concerne' && l.cible === initiative))

const vueNc = (n: Nc, initiative: IniId): NcMepVue => ({ id: n.id, initiative, release: n.release, intitule: n.titre, description: n.corps, bloquante: n.bloquante, levee: n.statut === 'levee' })

const seanceVue = (s: Instance): SeanceMep => ({ id: s.id, date: s.date, statut: s.statut })

/** Une séance du comité est ouverte à l'inscription tant qu'elle n'est ni tenue ni close. */
const ouverte = (s: Instance): boolean => s.statut !== 'tenue' && s.statut !== 'close'

const vueRelease = (i: Initiative, r: Release, ctx: { readonly seances: ReadonlyMap<string, Instance>; readonly bloquee: boolean; readonly passage?: Passage | undefined }): ReleaseVue => {
  const passage = ctx.passage ?? r.passages.at(-1)
  const dernier = r.passages.at(-1)
  const lot = r.lot === null ? null : (i.lots.find((l) => l.id === r.lot) ?? null)
  const montre = passage === undefined ? [] : [passage]
  return {
    id: r.id, initiative: i.id, titreInitiative: i.titre, lot: r.lot, titreLot: lot?.titre ?? (r.lot === null ? null : r.lot), version: r.version, prevue: r.prevue, reelle: r.reelle, commentaire: r.commentaire,
    seance: passage?.seance ?? null, dateSeance: passage === undefined ? null : (ctx.seances.get(passage.seance)?.date ?? null), decision: passage?.decision ?? null,
    documents: TYPES_DOCUMENT_MEP.map((type) => ({ type, fourni: i.documentsGouvernance[type] !== null })),
    nc: passage?.nc ?? null,
    // Dans la vue d'une séance passée, l'état est celui de ce passage ; sinon celui de la release.
    etat: ctx.passage === undefined || ctx.passage === dernier ? etatRelease(r) : etatRelease({ passages: montre }),
    inscriptible: releaseInscriptible(r, ctx.bloquee),
    decidable: ctx.passage === undefined || ctx.passage === dernier ? releaseDecidable(r) : false,
    retirable: r.passages.length === 0,
    passages: r.passages.length,
  }
}

const seancesComite = async (deps: DepsRequete): Promise<ReadonlyMap<string, Instance>> => new Map((await tous(deps.index, 'instance')).filter((s) => s.typeInstance === 'comite_mep').map((s) => [s.id, s]))

/** Onglet « Mises en production » d'une initiative : documents, releases (état calculé), NC du comité, séances à venir, blocage et gestes permis. */
export const lireMisesEnProduction =
  (deps: DepsRequete) =>
  async (entree: { initiative: IniId }): Promise<Result<VueInitiativeMep, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireMisesEnProduction', entree.initiative)
    if (!acces.ok) return acces
    const i = await deps.index.lire(entree.initiative)
    if (i?.type !== 'initiative') return err({ code: 'objet_introuvable', id: entree.initiative })
    const ncs = ncsComiteDe(await tous(deps.index, 'nc'), i.id)
    const blocage = bloqueePar(ncs)
    const seances = await seancesComite(deps)
    const final = i.statut === 'cloturee' || i.statut === 'abandonnee'
    const u = acces.valeur
    return ok({
      documents: TYPES_DOCUMENT_GOUVERNANCE.map((type) => ({ type, lien: i.documentsGouvernance[type] })),
      releases: i.releases.map((r) => vueRelease(i, r, { seances, bloquee: blocage !== null })),
      ncs: ncs.map((n) => vueNc(n, i.id)),
      lots: i.lots.map((l) => ({ id: l.id, titre: l.titre })),
      seances: [...seances.values()].filter(ouverte).sort((a, b) => a.date.localeCompare(b.date)).map(seanceVue),
      bloqueePar: blocage,
      alertes: documentsManquants(i.documentsGouvernance).length > 0 ? ['documents_gouvernance_manquants'] : [],
      gestes: { documents: !final && droitInitiative(i, u), releases: !final && droitInitiative(i, u), inscrire: !final && aLeRole(u, 'inscrireRelease'), ncs: aLeRole(u, 'requalifierNc') },
    })
  }

/** Une séance du comité : ordre du jour (les releases passées devant elle), releases inscriptibles et gestes (RG-MEP-031). */
export const lireComiteMep =
  (deps: DepsRequete) =>
  async (entree: { seance: InstanceId }): Promise<Result<VueSeanceMep, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireComiteMep', entree.seance)
    if (!acces.ok) return acces
    const seances = await seancesComite(deps)
    const s = seances.get(entree.seance)
    if (s === undefined) return err({ code: 'objet_introuvable', id: entree.seance })
    const initiatives = (await tous(deps.index, 'initiative')).filter((i) => i.releases.length > 0)
    const ncs = await tous(deps.index, 'nc')
    const releases: ReleaseVue[] = []
    const inscriptibles: ReleaseVue[] = []
    for (const i of initiatives) {
      const bloquee = bloqueePar(ncsComiteDe(ncs, i.id)) !== null
      const final = i.statut === 'cloturee' || i.statut === 'abandonnee'
      for (const r of i.releases) {
        const passage = r.passages.find((p) => p.seance === s.id)
        if (passage !== undefined) releases.push(vueRelease(i, r, { seances, bloquee, passage }))
        else if (!final && releaseInscriptible(r, false)) inscriptibles.push(vueRelease(i, r, { seances, bloquee }))
      }
    }
    const u = acces.valeur
    return ok({
      seance: seanceVue(s),
      releases,
      inscriptibles,
      gestes: { inscrire: ouverte(s) && aLeRole(u, 'inscrireRelease'), decider: s.statut !== 'close' && aLeRole(u, 'deciderRelease') },
    })
  }
