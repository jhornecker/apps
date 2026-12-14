import {
  EffetOption, lireAction, err, nomPersonneDesignee, ok, optionsArbitrage, referencePersonneDesignee, DecisionId, TRIMESTRES_EFFET_MAX, initiativesDeLaDecision,
  type Decision, type IniId, type PersonneDesignee, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { actif, appeler, ouvreDegrade, type DepsAssistant } from './appel-assistant.ts'
import { titreOptionCalculee } from './arbitrage.ts'
import { charger, validation, type ErreurCommande } from './commun.ts'

// Assistant du geste de décision (UX-E29, LLD § 5) : trois lectures qui n'écrivent RIEN. Le code décide de tout ce qui compte (effet valide, initiative liée, bornes,
// responsable connu) ; l'assistant ne rédige que des phrases et ne lit que des faits délimités. Sans assistant ou en cas d'échec : texte seul, titres posés par le code.

const PHRASE_MAX = 600
const TEXTE = z.string().trim().max(300)

export type EffetPropose = { readonly code: string; readonly initiative: IniId | null; readonly jours: number | null; readonly trimestres: number | null }

const SortieComprendre = z.strictObject({
  effet: z.strictObject({ code: z.enum(['decaler', 'avancer', 'decouper', 'abandonner', 'assumer', 'libre']), initiative: z.string().nullable(), jours: z.number().int().nullable(), trimestres: z.number().int().nullable() }).nullable(),
  accepte: TEXTE,
})
const SortieOptions = z.strictObject({ options: z.array(z.strictObject({ rang: z.number().int().min(1).max(20), resume: z.string().trim().max(120), accepte: TEXTE })).max(20) })
const SortieSuites = z.strictObject({ actions: z.array(z.strictObject({ libelle: z.string().trim().min(1).max(200), responsable: z.string().trim().max(200).nullable(), delaiJours: z.number().int().min(1).max(365).nullable() })).max(10) })

/** Un effet lu par le modèle n'est gardé que s'il est cohérent : initiative liée à la décision, bornes respectées, sinon l'option reste en texte seul. */
const effetValide = (brut: z.infer<typeof SortieComprendre>['effet'], liees: ReadonlySet<string>): EffetOption | null => {
  if (brut === null) return null
  const sansInitiative = brut.code === 'assumer' || brut.code === 'libre'
  const candidat = { code: brut.code, initiative: sansInitiative ? null : brut.initiative, jours: brut.jours, trimestres: brut.trimestres }
  if (!sansInitiative && (candidat.initiative === null || !liees.has(candidat.initiative))) return null
  if (candidat.trimestres !== null && (candidat.trimestres < 1 || candidat.trimestres > TRIMESTRES_EFFET_MAX)) return null
  const lu = EffetOption.safeParse(candidat)
  return lu.success ? lu.data : null
}

const faitsDecision = (d: Decision): string =>
  JSON.stringify({ id: d.id, titre: d.titre, nature: d.arbitrage?.nature ?? null, ecartJours: d.arbitrage?.ecartJours ?? null, initiatives: initiativesDeLaDecision(d), options: d.options.map((o) => ({ id: o.id, titre: o.titre })) })

const chargerDecision = async (deps: DepsAssistant, action: 'comprendreOptionDecision' | 'proposerOptionsDecision' | 'proposerSuitesDecision' | 'lireActionDecision', id: unknown) => {
  const lu = DecisionId.safeParse(id)
  if (!lu.success) return err(validation('id', 'id_invalide'))
  const acces = autoriser(deps, action, lu.data)
  if (!acces.ok) return acces
  const d = await charger(deps.depot, lu.data, 'decision')
  if (!d.ok) return d
  return ok({ decision: d.valeur, utilisateur: acces.valeur.id })
}

export type ResultatComprendre = { readonly titre: string; readonly effet: EffetOption | null; readonly accepte: string; readonly origine: 'assistant' | 'personne'; readonly degrade: boolean }

/** Lit la phrase d'une option : titre, effet structuré (revalidé par le code), « ce qu'on accepte ». N'écrit rien. */
export const comprendreOptionDecision =
  (deps: DepsAssistant) =>
  async (entree: { id: string; phrase: string }): Promise<Result<ResultatComprendre, ErreurCommande>> => {
    const base = await chargerDecision(deps, 'comprendreOptionDecision', entree.id)
    if (!base.ok) return base
    const phrase = entree.phrase.trim()
    if (phrase === '' || phrase.length > PHRASE_MAX) return err(validation('phrase', phrase === '' ? 'requis' : 'trop_long'))
    const titre = phrase.length > 80 ? `${phrase.slice(0, 79)}…` : phrase
    const degrade: ResultatComprendre = { titre, effet: null, accepte: '', origine: 'personne', degrade: true }
    if (!actif(deps)) return ok(degrade)
    const r = await appeler(deps, base.valeur.utilisateur, { usage: 'geste_comprendre', objet: base.valeur.decision.id, donnees: [{ nom: 'decision', contenu: faitsDecision(base.valeur.decision) }, { nom: 'phrase', contenu: phrase }] }, SortieComprendre)
    if (!r.ok) return ouvreDegrade(r.erreur) ? ok(degrade) : err(validation('assistant', 'sortie_assistant_invalide'))
    const effet = effetValide(r.valeur.sortie.effet, new Set(initiativesDeLaDecision(base.valeur.decision)))
    return ok({ titre, effet, accepte: r.valeur.sortie.accepte, origine: 'assistant', degrade: false })
  }

export type OptionProposee = { readonly titre: string; readonly resume: string; readonly accepte: string; readonly effet: EffetOption; readonly origine: 'assistant' | 'calcul' }

/** Options calculées par le code (nature, écart, initiatives) ; l'assistant ne rédige que le résumé et « ce qu'on accepte ». N'écrit rien. */
export const proposerOptionsDecision =
  (deps: DepsAssistant) =>
  async (entree: { id: string }): Promise<Result<{ options: readonly OptionProposee[]; degrade: boolean }, ErreurCommande>> => {
    const base = await chargerDecision(deps, 'proposerOptionsDecision', entree.id)
    if (!base.ok) return base
    const d = base.valeur.decision
    const liees = initiativesDeLaDecision(d)
    const [a, b] = liees
    if (d.arbitrage === null || a === undefined || b === undefined) return err(validation('id', 'options_non_calculables'))
    const lues = []
    for (const i of [a, b]) {
      const ini = await charger(deps.depot, i, 'initiative')
      if (!ini.ok) return ini
      lues.push({ id: ini.valeur.id, statut: ini.valeur.statut, nombreLots: ini.valeur.lots.length })
    }
    const [x, y] = lues
    if (x === undefined || y === undefined) return err(validation('id', 'options_non_calculables'))
    const calculees = optionsArbitrage(d.arbitrage.nature, [x, y], d.arbitrage.ecartJours)
    const options: OptionProposee[] = calculees.map((o) => ({
      titre: titreOptionCalculee(o.code, o.initiative), resume: o.jours === null ? '' : `${String(o.jours)} jours à absorber`, accepte: '',
      effet: { code: o.code, initiative: o.initiative, jours: o.jours, trimestres: null }, origine: 'calcul',
    }))
    if (!actif(deps)) return ok({ options, degrade: true })
    const faits = JSON.stringify({ decision: JSON.parse(faitsDecision(d)) as unknown, options: options.map((o, k) => ({ rang: k + 1, titre: o.titre, code: o.effet.code })) })
    const r = await appeler(deps, base.valeur.utilisateur, { usage: 'geste_options', objet: d.id, donnees: [{ nom: 'options', contenu: faits }] }, SortieOptions)
    if (!r.ok) return ouvreDegrade(r.erreur) ? ok({ options, degrade: true }) : err(validation('assistant', 'sortie_assistant_invalide'))
    const redigees = new Map(r.valeur.sortie.options.map((o) => [o.rang, o] as const))
    return ok({ options: options.map((o, k) => { const p = redigees.get(k + 1); return p === undefined ? o : { ...o, resume: p.resume === '' ? o.resume : p.resume, accepte: p.accepte, origine: 'assistant' as const } }), degrade: false })
  }

export type ActionLue = { readonly libelle: string; readonly responsable: PersonneDesignee | null; readonly echeance: string | null }

/** Lit une phrase d'action écrite à la main (« avant le 15/01 », « sous 2 semaines », un nom) : qui et pour quand. Déterministe, sans assistant ; les personnes sont le décideur et les membres de la séance. N'écrit rien. */
export const lireActionDecision =
  (deps: DepsAssistant) =>
  async (entree: { id: string; phrase: string }): Promise<Result<ActionLue, ErreurCommande>> => {
    const base = await chargerDecision(deps, 'lireActionDecision', entree.id)
    if (!base.ok) return base
    const phrase = entree.phrase.trim()
    if (phrase === '' || phrase.length > 300) return err(validation('phrase', phrase === '' ? 'requis' : 'trop_long'))
    const personnes = new Map<string, PersonneDesignee>()
    const noter = (p: PersonneDesignee | null | undefined): void => { const ref = referencePersonneDesignee(p); if (p !== null && p !== undefined && ref !== null) personnes.set(ref, p) }
    noter(base.valeur.decision.decideur)
    const inscrit = base.valeur.decision.liens.find((l) => l.type === 'inscrit_a')
    if (inscrit !== undefined) {
      const s = await charger(deps.depot, inscrit.cible, 'instance')
      if (s.ok) { noter(s.valeur.animateur); for (const m of s.valeur.membres) noter(m) }
    }
    const lue = lireAction(phrase, deps.horloge.aujourdhui(), [...personnes].map(([id, p]) => ({ id, nom: nomPersonneDesignee(p) ?? id })))
    return ok({ libelle: lue.libelle, responsable: lue.responsable === null ? null : (personnes.get(lue.responsable) ?? null), echeance: lue.echeance })
  }

export type SuiteProposee = { readonly libelle: string; readonly responsable: string | null; readonly delaiJours: number | null }

/** Suites possibles de l'option retenue : 0 à 5 actions. Un responsable qui n'est ni le décideur ni un membre de la séance est retiré. N'écrit rien. */
export const proposerSuitesDecision =
  (deps: DepsAssistant) =>
  async (entree: { id: string; option: string }): Promise<Result<{ actions: readonly SuiteProposee[]; degrade: boolean }, ErreurCommande>> => {
    const base = await chargerDecision(deps, 'proposerSuitesDecision', entree.id)
    if (!base.ok) return base
    const d = base.valeur.decision
    const option = d.options.find((o) => o.id === entree.option)
    if (option === undefined) return err(validation('option', 'option_inconnue'))
    if (!actif(deps)) return ok({ actions: [], degrade: true })
    const connus = new Map<string, string>()
    const noter = (p: Decision['decideur']): void => { const ref = referencePersonneDesignee(p); if (ref !== null) connus.set((nomPersonneDesignee(p) ?? ref).toLowerCase(), ref) }
    noter(d.decideur)
    const inscrit = d.liens.find((l) => l.type === 'inscrit_a')
    if (inscrit !== undefined) {
      const s = await charger(deps.depot, inscrit.cible, 'instance')
      if (s.ok) for (const m of s.valeur.membres) noter(m)
    }
    const faits = JSON.stringify({ decision: JSON.parse(faitsDecision(d)) as unknown, option: { id: option.id, titre: option.titre, effet: option.effet, accepte: option.accepte }, responsablesPossibles: [...connus.keys()] })
    const r = await appeler(deps, base.valeur.utilisateur, { usage: 'geste_suites', objet: d.id, donnees: [{ nom: 'option', contenu: faits }] }, SortieSuites)
    if (!r.ok) return ouvreDegrade(r.erreur) ? ok({ actions: [], degrade: true }) : err(validation('assistant', 'sortie_assistant_invalide'))
    const actions = r.valeur.sortie.actions.slice(0, 5).map((a) => ({ libelle: a.libelle, responsable: a.responsable === null ? null : (connus.has(a.responsable.toLowerCase()) ? a.responsable : null), delaiJours: a.delaiJours }))
    return ok({ actions, degrade: false })
  }
