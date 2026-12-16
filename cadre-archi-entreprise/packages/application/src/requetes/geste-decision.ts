import type {
  InstanceId,
  DecisionId} from '@cadre/domaine';
import {
  CATEGORIES_POINT,
  revueTranchee,
  categoriePoint,
  compareDatesIso,
  deplacer,
  seanceConvient,
  dossierDecision,
  effetsOptions,
  err,
  estPersonneDesignee,
  indexDe,
  initiativesDeLaDecision,
  ok,
  seriesCharge,
  PersonneDesignee,
  type CalculCharge,
  type CalculsBudget,
  type Decision,
  type EffetsOption,
  type IniId,
  type Initiative,
  type InitiativeDuGeste,
  type Instance,
  type LigneHorizon,
  type OptionId,
  type Result,
  type Trimestre,
} from '@cadre/domaine'
import { z } from 'zod'
import { type ErreurCommande } from '../commandes/commun.ts'
import { budgetActif } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { PERMISSIONS } from '../securite/permissions.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { peutAgirSurRevues } from '../commandes/revues-commun.ts'
import { chargerRoadmap, type Chargee, type DepsRoadmap } from './roadmap-campagne.ts'
import { objetVisible as visibleDomaine } from '@cadre/domaine'
import { empreinteObjet } from '../commandes/empreinte.ts'
import { extensionsActives } from '../extensions.ts'
import { joursEntre, tous, tousVisibles } from './commun.ts'
import { dossierPorteDe, revueDeLaDecisionLue } from './dossier-decision-porte.ts'

// --- Sorties (UX-E29, LLD geste-decision-serveur § 3) : rien n'est écrit, tout est calculé par le code ---

const Valeurs = z.record(z.string(), z.union([z.string(), z.number(), z.null()]))
export const CelluleEffetVue = z.strictObject({ code: z.string(), ton: z.enum(['neutre', 'bien', 'mal']), valeurs: Valeurs, precision: z.strictObject({ code: z.string(), valeurs: Valeurs }).optional() })
const Barre = z.strictObject({ initiative: z.string(), debut: z.string().nullable(), fin: z.string().nullable(), abandonnee: z.boolean() })
/** Séance que le geste propose pour inscrire ou replanifier une décision (UX-E35 § 4.2) : à venir, planifiée ou à l'ordre du jour validé, du bon type d'instance. */
export const SeancePossibleVue = z.strictObject({ id: z.string(), typeInstance: z.string(), date: z.string(), statut: z.string(), jours: z.number().nullable() })
export type SeancePossibleVue = z.infer<typeof SeancePossibleVue>
/** Dossier présenté de la décision (UX-E35 § 2.3) : un lien, ou un fichier joint (son nom ; le chemin de stockage ne sort jamais) ; qui l'a posé et quand. */
export const DocumentGesteVue = z.discriminatedUnion('nature', [
  z.strictObject({ nature: z.literal('lien'), url: z.string(), libelle: z.string(), par: z.string(), le: z.string() }),
  z.strictObject({ nature: z.literal('fichier'), nom: z.string(), par: z.string(), le: z.string() }),
])
const Dossier = z.strictObject({ complet: z.boolean(), presents: z.number(), attendus: z.number(), manquants: z.array(z.string()) })

export const OptionGesteVue = z.strictObject({
  id: z.string(), titre: z.string(), resume: z.string(), recommandee: z.boolean(), accepte: z.string(), origine: z.enum(['personne', 'assistant', 'calcul']),
  effet: z.strictObject({ code: z.string(), initiative: z.string().nullable(), jours: z.number().nullable(), trimestres: z.number().nullable() }).nullable(),
  lignes: z.record(z.string(), CelluleEffetVue), automatiques: z.array(z.string()), calendrier: z.array(Barre), signaux: z.array(z.string()), ignore: z.string().nullable(),
})
export const ComparableVue = z.strictObject({ decision: z.string(), titre: z.string(), optionRetenue: z.string().nullable(), titreOption: z.string().nullable(), raisons: z.array(z.string()) })
export const GesteDecisionVue = z.strictObject({
  id: z.string(), titre: z.string(), statut: z.string(), decideur: PersonneDesignee.nullable(), nature: z.string().nullable(), ecartJours: z.number().nullable(),
  optionRetenue: z.string().nullable(), options: z.array(OptionGesteVue), aujourdhui: z.array(Barre), dossier: Dossier,
  /** Séance où la décision est inscrite sans issue (le point à replanifier), et séances possibles pour l'inscrire ou la replanifier (UX-E35 § 4.2) ; la séance courante figure toujours. */
  seance: SeancePossibleVue.nullable(), seancesPossibles: z.array(SeancePossibleVue),
  /** Geste « Proposer » (UX-E35 § 4.3) : brouillon → soumise par `soumettreDecision` ; raisons `etat`, `role`, `decision_sans_texte`. */
  proposer: z.strictObject({ permis: z.boolean(), raison: z.enum(['etat', 'role', 'decision_sans_texte']).nullable() }),
  document: DocumentGesteVue.nullable(),
  aSavoir: z.strictObject({ initiatives: z.array(z.strictObject({ initiative: z.string(), titre: z.string(), debut: z.string().nullable(), montantAnnee: z.number().nullable() })), comparable: ComparableVue.nullable() }),
  peutRendre: z.strictObject({ permis: z.boolean(), raison: z.enum(['role', 'etat', 'porte']).nullable(), auNomDuDecideur: z.boolean() }),
  /** Gestes de la décision unique (UX-E36) : critères libres (architecte), réouverture, rattachement d'une porte à une revue ; le front n'en déduit rien. */
  gestes: z.strictObject({
    definirCriteres: z.strictObject({ permis: z.boolean(), raison: z.enum(['role', 'etat', 'type']).nullable(), max: z.number().int() }),
    rouvrir: z.strictObject({ permis: z.boolean(), raison: z.enum(['role', 'etat', 'type']).nullable() }),
    rattacher: z.strictObject({ permis: z.boolean(), raison: z.enum(['role', 'etat', 'type', 'deja', 'aucune_revue']).nullable(), revues: z.array(z.strictObject({ revue: z.string(), type: z.string(), initiative: z.string() })) }),
  }),
  /** Empreintes de la décision et des initiatives visibles qu'elle vise : renvoyées à `rendreDecision`, qui refuse (409) si l'une a changé depuis. */
  empreintes: z.record(z.string(), z.string()),
  application: z.strictObject({ le: z.string(), lignes: z.array(z.strictObject({ cle: z.string(), objet: z.string(), avant: z.string().nullable(), apres: z.string().nullable() })), retirees: z.array(z.string()) }).nullable(),
})
export type GesteDecisionVue = z.infer<typeof GesteDecisionVue>

export const PointSeanceVue = z.strictObject({
  decision: z.string(), titre: z.string(), statut: z.string(), categorie: z.enum(CATEGORIES_POINT), ordre: z.number(), dureeMin: z.number().nullable(), issue: z.string().nullable(), optionRetenue: z.string().nullable(),
  dossier: Dossier, options: z.array(z.strictObject({ id: z.string(), titre: z.string(), recommandee: z.boolean(), code: z.string().nullable() })),
  application: z.strictObject({ lignes: z.number(), retirees: z.number() }).nullable(),
})
export const SeanceGesteVue = z.strictObject({
  revue: z.string(), titre: z.string(), statut: z.string(), date: z.string(), demarreeLe: z.string().nullable(), dureeMin: z.number(), animateur: PersonneDesignee.nullable(),
  points: z.array(PointSeanceVue), avancement: z.strictObject({ rendus: z.number(), total: z.number() }), dureePoints: z.number(), depassement: z.number().nullable(),
  peutDemarrer: z.boolean(), peutRendre: z.boolean(),
  /** La date de la séance n'est pas arrivée : « Démarrer » est grisé, le serveur refuse (`seance_future`). */
  aVenir: z.boolean(),
})
export type SeanceGesteVue = z.infer<typeof SeanceGesteVue>

// --- Calculs du budget et de la charge, rejoués sur la campagne (RG-ROA) ---

const ANNEE = 4

const coutAnnee = (l: LigneHorizon): number => l.horizon.slice(0, ANNEE).reduce((s, h) => s + h.build + h.run, 0)

const varier = (l: LigneHorizon, v: { decalage: number; abandon: boolean }): LigneHorizon => {
  if (v.decalage === 0 || l.montants.debutEffectif === null) return l
  return deplacer(l, ((): Trimestre => {
    const n = indexDe(l.montants.debutEffectif) + v.decalage
    const an = Math.floor(n / 4)
    return `${String(an)}-T${String((n % 4) + 1)}` as Trimestre
  })())
}

/** Budget (année de l'initiative, reste du portefeuille) et charge, avec une variante : décalage de n trimestres ou abandon. */
export const calculsDeLaCampagne = (charge: Chargee): { budget: CalculsBudget; charge: CalculCharge } => {
  const lignes = charge.lignesHorizon
  const avec = (ini: IniId, v: { decalage: number; abandon: boolean }): LigneHorizon[] =>
    lignes.flatMap((l) => (l.initiative !== ini ? [l] : v.abandon ? [] : [varier(l, v)]))
  const budget: CalculsBudget = {
    anneeDe: (ini, v) => {
      const l = lignes.find((x) => x.initiative === ini)
      return l === undefined ? null : v.abandon ? 0 : Math.round(coutAnnee(varier(l, v)))
    },
    reste: (portefeuille, ini, v) => {
      const enveloppe = charge.exercice.portefeuilles.find((p) => p.portefeuille === portefeuille)?.enveloppe ?? null
      if (enveloppe === null) return null
      return Math.round(enveloppe - avec(ini, v).filter((l) => l.portefeuille === portefeuille).reduce((s, l) => s + coutAnnee(l), 0))
    },
  }
  const surcharge: CalculCharge = (portefeuille, ini, v) => {
    const { series } = seriesCharge(avec(ini, v), charge.exercice, charge.codes, charge.horizon as Trimestre[], false, (code, q) => charge.capacites(code, q))
    const serie = series.find((s) => s.portefeuille === portefeuille)
    const depasse = serie?.trimestres.find((q) => q.depasse === true)
    return depasse === undefined ? null : { trimestre: depasse.trimestre, etp: Math.max(0, depasse.excedent ?? 0) }
  }
  return { budget, charge: surcharge }
}

// --- Contexte ---

const versGeste = (i: Initiative): InitiativeDuGeste => ({
  id: i.id, titre: i.titre, statut: i.statut, portefeuille: i.portefeuille, debut: i.demarrage, duree: i.dureeTrimestres ?? 1, lots: i.lots.map((l) => ({ id: l.id, statut: l.statut })),
})

const exerciceCourant = async (deps: DepsRoadmap): Promise<string | null> => {
  const exercices = [...(await tous(deps.index, 'exercice'))].filter((e) => e.statut !== 'clos').sort((a, b) => b.annee - a.annee)
  return exercices[0]?.id ?? null
}

/** Initiatives visibles de l'utilisateur et, avec l'extension Budget, les calculs de l'exercice courant. */
const contexteDeCalcul = async (deps: DepsRoadmap) => {
  const budgetOk = budgetActif(deps)
  const id = budgetOk ? await exerciceCourant(deps) : null
  const charge = id === null ? null : await chargerRoadmap(deps, id)
  if (charge !== null && charge.ok) {
    const c = calculsDeLaCampagne(charge.valeur)
    return { initiatives: new Map([...charge.valeur.initiatives].map(([k, v]) => [k as IniId, versGeste(v)] as const)), budget: c.budget, charge: c.charge, source: charge.valeur }
  }
  const visibles = await tous(deps.index, 'initiative')
  return { initiatives: new Map<IniId, InitiativeDuGeste>(visibles.map((i) => [i.id, versGeste(i)] as const)), budget: null, charge: null, source: null }
}

type Dependances = Pick<DepsRoadmap, 'identite'>
const peutRendre = (decision: Decision, seance: Instance | null, deps: Dependances, estDecideur: boolean): GesteDecisionVue['peutRendre'] => {
  // Une porte se rend comme les autres décisions (même règle : le décideur, ou l'animateur au nom du décideur en séance) ; seule la commande diffère (`rendreDecisionRevue`).
  if (decision.statut !== 'soumise') return { permis: false, raison: 'etat', auNomDuDecideur: false }
  if (estDecideur) return { permis: true, raison: null, auNomDuDecideur: false }
  const u = deps.identite.utilisateur()
  const animateur = seance === null || u === undefined || !u.roles.includes('architecte') ? false : estPersonneDesignee(seance.animateur ?? seance.creePar, u.id, u.idAnnuaire) && (seance.statut === 'ordre_du_jour_valide' || seance.statut === 'tenue')
  return animateur ? { permis: true, raison: null, auNomDuDecideur: true } : { permis: false, raison: 'role', auNomDuDecideur: false }
}

const optionVue = (d: Decision, e: EffetsOption): GesteDecisionVue['options'][number] => {
  const o = d.options.find((x) => x.id === e.id)
  if (o === undefined) throw new Error('option_introuvable')
  return {
    id: o.id, titre: o.titre, resume: o.resume, recommandee: o.recommandee, accepte: o.accepte, origine: o.origine,
    effet: o.effet === null ? null : { code: o.effet.code, initiative: o.effet.initiative, jours: o.effet.jours, trimestres: o.effet.trimestres },
    lignes: Object.fromEntries(Object.entries(e.lignes).filter((x): x is [string, NonNullable<(typeof x)[1]>] => x[1] !== undefined)),
    automatiques: [...e.automatiques], calendrier: e.calendrier.map((b) => ({ ...b })), signaux: [...e.signaux], ignore: e.ignore,
  }
}

const dossierDe = async (deps: DepsRoadmap, d: Decision, effets: { options: readonly EffetsOption[] }) => {
  // Une décision de revue (porte) a sa propre règle : celle de sa revue (UX-E35 § 2.2), la même sur la porte, dans le dossier et dans la séance.
  const attendusPorte = await dossierPorteDe(deps, d)
  const r = dossierDecision(d, { attendusPorte, sansEffetCalculable: new Set<OptionId>(effets.options.filter((e) => e.ignore !== null).map((e) => e.id)) })
  return { ...r, manquants: [...r.manquants] }
}

/** Décision comparable d'un arbitrage : une autre décision rendue, de même nature, sur les mêmes initiatives ou le même portefeuille ; score minimal exigé. */
const comparable = (d: Decision, autres: readonly Decision[]): GesteDecisionVue['aSavoir']['comparable'] => {
  const miennes = new Set(initiativesDeLaDecision(d))
  let meilleur: { score: number; decision: Decision; raisons: string[] } | null = null
  for (const a of autres) {
    if (a.id === d.id || a.optionRetenue === null || a.typeDecision !== d.typeDecision) continue
    const raisons: string[] = []
    if (initiativesDeLaDecision(a).some((i) => miennes.has(i))) raisons.push('memes_initiatives')
    if (d.arbitrage !== null && a.arbitrage?.nature === d.arbitrage.nature) raisons.push('meme_nature')
    if (d.portefeuille !== null && a.portefeuille === d.portefeuille) raisons.push('meme_portefeuille')
    const score = (raisons.includes('memes_initiatives') ? 3 : 0) + (raisons.includes('meme_nature') ? 2 : 0) + (raisons.includes('meme_portefeuille') ? 1 : 0)
    if (score >= 2 && (meilleur === null || score > meilleur.score)) meilleur = { score, decision: a, raisons }
  }
  if (meilleur === null) return null
  const retenue = meilleur.decision.options.find((o) => o.id === meilleur.decision.optionRetenue)
  return { decision: meilleur.decision.id, titre: meilleur.decision.titre, optionRetenue: meilleur.decision.optionRetenue, titreOption: retenue?.titre ?? null, raisons: meilleur.raisons }
}

/** Le geste d'une décision : options avec leurs effets calculés, dossier, « à savoir », comparable, droit de rendre. */
/** Empreintes (contenu) de la décision et de ses initiatives visibles. */
const empreintesDe = async (deps: DepsRoadmap, d: Decision, liees: readonly string[]): Promise<Record<string, string>> => {
  const sortie: Record<string, string> = { [d.id]: empreinteObjet(d) }
  for (const id of liees) {
    const o = await deps.index.lire(id as never)
    if (o?.type === 'initiative') sortie[id] = empreinteObjet(o)
  }
  return sortie
}

/** Visible selon les extensions actives (une décision ADR ou une séance de revue n'existe pas sans l'extension Architecture). */
const objetVisible = (o: object, deps: DepsRoadmap): boolean => visibleDomaine(o as { type: string; typeDecision?: string; typeInstance?: string }, extensionsActives(deps))

/** Initiative dont la décision franchit une revue (porte), lue telle quelle pour le contrôle du porteur ; `null` sinon. */
const initiativeDeLaPorte = async (deps: DepsRoadmap, d: Decision): Promise<Initiative | null> => {
  const franchit = d.liens.find((l): l is Extract<Decision['liens'][number], { type: 'franchit' }> => l.type === 'franchit' && l.revue !== undefined)
  const ini = franchit === undefined ? undefined : await deps.index.lire(franchit.cible)
  return ini?.type === 'initiative' ? ini : null
}

const proposerDe = (d: Decision, u: Utilisateur, porte: Initiative | null): GesteDecisionVue['proposer'] => {
  if (d.statut !== 'brouillon') return { permis: false, raison: 'etat' }
  if (!u.roles.some((r) => (PERMISSIONS.soumettreDecision as readonly string[]).includes(r))) return { permis: false, raison: 'role' }
  // Même règle que `soumettreDecision` : hors architecte, seulement la décision de porte d'une initiative que l'on porte.
  if (!u.roles.includes('architecte')) {
    if (d.typeDecision !== 'porte' || porte === null || !peutAgirSurRevues(porte, u)) return { permis: false, raison: 'role' }
  }
  return d.corps.trim() === '' ? { permis: false, raison: 'decision_sans_texte' } : { permis: true, raison: null }
}

const documentVue = (d: Decision): GesteDecisionVue['document'] => {
  const doc = d.document
  if (doc === null) return null
  if (doc.nature === 'lien') return { nature: 'lien', url: doc.url, libelle: doc.libelle, par: doc.par, le: doc.le }
  return { nature: 'fichier', nom: d.piecesJointes.find((p) => p.chemin === doc.chemin)?.nom ?? (doc.chemin.split('/').pop() ?? doc.chemin), par: doc.par, le: doc.le }
}

const seanceVue = (s: Instance, aujourdhui: string): SeancePossibleVue => ({
  id: s.id, typeInstance: s.typeInstance, date: s.date, statut: s.statut, jours: compareDatesIso(s.date, aujourdhui) >= 0 ? joursEntre(aujourdhui, s.date) : null,
})

/**
 * Séances où la décision peut être inscrite ou replanifiée (UX-E35 § 4.2), pour toute décision : à venir, planifiées ou à l'ordre du jour validé, qui conviennent à son type d'instance ;
 * celle où elle est inscrite figure toujours. Triées par date puis par ID. Une décision rendue n'en a aucune.
 */
const seancesPossibles = async (deps: DepsRoadmap, d: Decision, courante: Instance | null): Promise<SeancePossibleVue[]> => {
  const aujourdhui = deps.horloge.aujourdhui()
  const revue = await revueDeLaDecisionLue(deps, d)
  const modele = revue === undefined ? d : { ...d, typeInstance: revue.revue.instance ?? d.typeInstance }
  const convient = (await tousVisibles(deps, 'instance'))
    .filter((s) => (d.statut === 'brouillon' || d.statut === 'soumise') && ((SEANCES_OUVERTES.includes(s.statut) && compareDatesIso(s.date, aujourdhui) >= 0) || s.id === courante?.id))
    .filter((s) => s.id === courante?.id || seanceConvient(modele, s))
  return convient.toSorted((a, b) => compareDatesIso(a.date, b.date) || a.id.localeCompare(b.id)).map((s) => seanceVue(s, aujourdhui))
}

const SEANCES_OUVERTES: readonly string[] = ['planifiee', 'ordre_du_jour_valide']

const A_CRITERES = ['adr', 'arbitrage']
const gestesDe = (d: Decision, u: Utilisateur, autres: readonly Decision[], initiatives: readonly Initiative[]): GesteDecisionVue['gestes'] => {
  const avecCriteres = A_CRITERES.includes(d.typeDecision) && d.rallonge === null
  const ouverte = d.statut === 'brouillon' || d.statut === 'soumise'
  const criteres: GesteDecisionVue['gestes']['definirCriteres'] = { permis: false, raison: null, max: 12 }
  if (!A_CRITERES.includes(d.typeDecision) || d.rallonge !== null) criteres.raison = 'type'
  else if (!u.roles.includes('architecte')) criteres.raison = 'role'
  else if (!ouverte) criteres.raison = 'etat'
  else criteres.permis = true
  const rouvrir: GesteDecisionVue['gestes']['rouvrir'] = { permis: false, raison: null }
  if (!avecCriteres) rouvrir.raison = 'type'
  else if (!u.roles.some((r) => (PERMISSIONS.rouvrirDecision as readonly string[]).includes(r))) rouvrir.raison = 'role'
  else if (d.statut !== 'acceptee') rouvrir.raison = 'etat'
  else rouvrir.permis = true
  const rattacher: GesteDecisionVue['gestes']['rattacher'] = { permis: false, raison: null, revues: [] }
  if (d.typeDecision !== 'porte') rattacher.raison = 'type'
  else if (!ouverte) rattacher.raison = 'etat'
  else if (d.liens.some((l) => l.type === 'franchit' && l.revue !== undefined)) rattacher.raison = 'deja'
  else if (!u.roles.some((r) => (PERMISSIONS.rattacherDecisionRevue as readonly string[]).includes(r))) rattacher.raison = 'role'
  else {
    const cibles = new Set(d.liens.filter((l) => l.type === 'franchit' || l.type === 'decide_pour').map((l) => l.cible))
    const architecte = u.roles.includes('architecte')
    for (const i of initiatives) {
      // Même règle que la commande : un porteur ne rattache que la porte qui vise déjà son initiative.
      if (!architecte && (!cibles.has(i.id) || !peutAgirSurRevues(i, u))) continue
      if (architecte && cibles.size > 0 && !cibles.has(i.id)) continue
      for (const r of i.revues) {
        const ouverteDeLaRevue = autres.some((x) => (x.statut === 'brouillon' || x.statut === 'soumise') && x.liens.some((l) => l.type === 'franchit' && l.revue === r.id))
        if (!revueTranchee(r) && !ouverteDeLaRevue) rattacher.revues.push({ revue: r.id, type: r.type, initiative: i.id })
      }
    }
    if (rattacher.revues.length === 0) rattacher.raison = 'aucune_revue'
    else rattacher.permis = true
  }
  return { definirCriteres: criteres, rouvrir, rattacher }
}

export const lireGesteDecision =
  (deps: DepsRoadmap) =>
  async (entree: { id: DecisionId }): Promise<Result<GesteDecisionVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireGesteDecision', entree.id)
    if (!acces.ok) return acces
    const d = await deps.index.lire(entree.id)
    if (d?.type !== 'decision' || !objetVisible(d, deps)) return err({ code: 'objet_introuvable', id: entree.id })
    const ctx = await contexteDeCalcul(deps)
    const effets = effetsOptions(d, { initiatives: ctx.initiatives, budget: ctx.budget, charge: ctx.charge })
    const seanceId = d.liens.find((l): l is Extract<Decision['liens'][number], { type: 'inscrit_a' }> => l.type === 'inscrit_a' && l.issue === null)?.cible
    const seanceLue = seanceId === undefined ? null : await deps.index.lire(seanceId)
    const seance = seanceLue?.type === 'instance' && objetVisible(seanceLue, deps) ? seanceLue : null
    const autres = await tousVisibles(deps, 'decision')
    const liees = initiativesDeLaDecision(d)
    const possibles = await seancesPossibles(deps, d, seance)
    return ok({
      id: d.id, titre: d.titre, statut: d.statut, decideur: d.decideur, nature: d.arbitrage?.nature ?? null, ecartJours: d.arbitrage?.ecartJours ?? null, optionRetenue: d.optionRetenue,
      options: effets.options.map((e) => optionVue(d, e)), aujourdhui: effets.aujourdhui.map((b) => ({ ...b })), dossier: await dossierDe(deps, d, effets),
      seance: seance === null ? null : seanceVue(seance, deps.horloge.aujourdhui()), seancesPossibles: possibles,
      proposer: proposerDe(d, acces.valeur, await initiativeDeLaPorte(deps, d)), document: documentVue(d),
      aSavoir: {
        initiatives: liees.flatMap((i) => {
          const g = ctx.initiatives.get(i)
          return g === undefined ? [] : [{ initiative: i, titre: g.titre, debut: g.debut, montantAnnee: ctx.budget?.anneeDe(i, { decalage: 0, abandon: false }) ?? null }]
        }),
        comparable: comparable(d, autres),
      },
      peutRendre: peutRendre(d, seance, deps, deps.identite.utilisateur()?.roles.includes('decideur') === true),
      gestes: gestesDe(d, acces.valeur, autres, d.typeDecision === 'porte' ? (await tousVisibles(deps, 'initiative')).filter((i) => i.statut !== 'abandonnee' && i.statut !== 'cloturee') : []),
      empreintes: await empreintesDe(deps, d, liees),
      application: d.application === null ? null : { le: d.application.le, lignes: d.application.lignes.map((l) => ({ ...l })), retirees: [...d.application.retirees] },
    })
  }

/** Les points d'une séance dans l'ordre, avec durée, dossier, options, issue ; avancement et dépassement de la durée prévue. */
export const lireSeanceGeste =
  (deps: DepsRoadmap) =>
  async (entree: { id: InstanceId }): Promise<Result<SeanceGesteVue, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireSeanceGeste', entree.id)
    if (!acces.ok) return acces
    const s = await deps.index.lire(entree.id)
    if (s?.type !== 'instance' || !objetVisible(s, deps)) return err({ code: 'objet_introuvable', id: entree.id })
    const ctx = await contexteDeCalcul(deps)
    const decisions = (await tousVisibles(deps, 'decision')).filter((d) => d.liens.some((l) => l.type === 'inscrit_a' && l.cible === s.id))
    const lien = (d: Decision) => d.liens.find((l): l is Extract<Decision['liens'][number], { type: 'inscrit_a' }> => l.type === 'inscrit_a' && l.cible === s.id)
    const tries = [...decisions].sort((a, b) => (lien(a)?.ordre ?? 9999) - (lien(b)?.ordre ?? 9999) || a.id.localeCompare(b.id))
    const points = await Promise.all(tries.map(async (d, k) => {
      const effets = effetsOptions(d, { initiatives: ctx.initiatives, budget: null, charge: null })
      const revue = await revueDeLaDecisionLue(deps, d)
      return {
        decision: d.id, titre: d.titre, statut: d.statut, categorie: categoriePoint(d, revue?.revue ?? null), ordre: lien(d)?.ordre ?? k + 1, dureeMin: lien(d)?.dureeMin ?? null, issue: lien(d)?.issue ?? null, optionRetenue: d.optionRetenue,
        dossier: await dossierDe(deps, d, effets), options: d.options.map((o) => ({ id: o.id, titre: o.titre, recommandee: o.recommandee, code: o.effet?.code ?? null })),
        application: d.application === null ? null : { lignes: d.application.lignes.length, retirees: d.application.retirees.length },
      }
    }))
    const dureePoints = points.reduce((n, p) => n + (p.dureeMin ?? 0), 0)
    const u = deps.identite.utilisateur()
    const animateur = s.animateur ?? s.creePar
    const estAnim = u !== undefined && u.roles.includes('architecte') && estPersonneDesignee(animateur, u.id, u.idAnnuaire)
    return ok({
      revue: s.id, titre: s.titre, statut: s.statut, date: s.date, demarreeLe: s.demarreeLe, dureeMin: s.dureeMin, animateur: s.animateur,
      points, avancement: { rendus: points.filter((p) => p.issue !== null).length, total: points.length }, dureePoints, depassement: dureePoints > s.dureeMin ? dureePoints - s.dureeMin : null,
      peutDemarrer: (s.statut === 'planifiee' || s.statut === 'ordre_du_jour_valide') && u?.roles.includes('architecte') === true,
      peutRendre: (s.statut === 'ordre_du_jour_valide' || s.statut === 'tenue') && (u?.roles.includes('decideur') === true || estAnim),
      aVenir: compareDatesIso(s.date, deps.horloge.aujourdhui()) > 0,
    })
  }

