import {
  comparerIds, err, evaluerPaireInitiatives, IniId, ok, optionsDoublon, QualificationAdherence,
  type Decision, type Initiative, type Lien, type OptionDoublon, type Result, type SignalDetecte,
} from '@cadre/domaine'
import { z } from 'zod'
import type { Utilisateur } from '../ports/identite.ts'
import { chargerAdherences, vueAdherence, type AdherenceVue } from '../requetes/adherences.ts'
import type { DepsCompositions } from '../requetes/compositions.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { actif, appeler, ouvreDegrade, enErreurCommande, type DepsAssistant } from './appel-assistant.ts'
import { creerArbitrage } from './arbitrage.ts'
import { declarerDependance, type ResultatDependance } from './dependances.ts'
import { charger, ecrireObjet, enEcriture, preparer, validation, type ErreurCommande } from './commun.ts'
import { roleSurObjet } from './modifier-objet.ts'

export type DepsAdherences = DepsAssistant & Pick<DepsCompositions, 'portefeuilles' | 'compositions'>

type Paire = { readonly a: Initiative; readonly b: Initiative; readonly petite: Initiative; readonly grande: Initiative }

/**
 * Garde commune : action de la matrice, deux ID valides et distincts, deux initiatives lisibles, puis le rôle sur la paire : l'architecte,
 * ou le porteur de l'une des deux initiatives (défaut de la spec).
 */
const ouvrirPaire = async (deps: DepsAdherences, action: Action, entree: { a: string; b: string }): Promise<Result<{ utilisateur: Utilisateur; paire: Paire }, ErreurCommande>> => {
  const acces = autoriser(deps, action, entree.a)
  if (!acces.ok) return acces
  const a = IniId.safeParse(entree.a)
  const b = IniId.safeParse(entree.b)
  if (!a.success) return err(validation('a', 'id_invalide'))
  if (!b.success) return err(validation('b', 'id_invalide'))
  if (a.data === b.data) return err(validation('b', 'initiatives_identiques'))
  const premiere = await charger(deps.depot, a.data, 'initiative')
  if (!premiere.ok) return premiere
  const seconde = await charger(deps.depot, b.data, 'initiative')
  if (!seconde.ok) return seconde
  if (!roleSurObjet(premiere.valeur, acces.valeur) && !roleSurObjet(seconde.valeur, acces.valeur)) {
    deps.journal.refus({ utilisateur: acces.valeur.id, usecase: action, raison: 'role_insuffisant', objet: a.data })
    return err({ code: 'non_autorise', usecase: action })
  }
  const [petite, grande] = comparerIds(a.data, b.data) <= 0 ? [premiere.valeur, seconde.valeur] : [seconde.valeur, premiere.valeur]
  return ok({ utilisateur: acces.valeur, paire: { a: premiere.valeur, b: seconde.valeur, petite, grande } })
}

/** Signaux et score de la paire **calculés par le code**, quel que soit son état ; sans signal : liste vide et score nul (rien ne bloque). */
const evaluer = async (deps: DepsAdherences, p: Paire): Promise<Result<{ signaux: readonly SignalDetecte[]; score: number }, ErreurCommande>> => {
  const donnees = await chargerAdherences(deps, { parmi: p.petite.id })
  if (!donnees.ok) return donnees
  const e = evaluerPaireInitiatives(donnees.valeur.initiatives, p.petite.id, p.grande.id, donnees.valeur.contexte)
  return ok({ signaux: e?.signaux ?? [], score: e?.score ?? 0 })
}

export const SENS_DEPENDANCE = ['a_depend_de_b', 'b_depend_de_a'] as const
export type SensDependance = (typeof SENS_DEPENDANCE)[number]
const Sens = z.enum(SENS_DEPENDANCE)

export type EntreeQualifierAdherence = {
  a: string
  b: string
  qualification: string
  /** `dependance` : qui dépend de qui (`a` et `b` sont les initiatives dans l'ordre donné). */
  sens?: string | undefined
  nature?: string | undefined
  criticite?: string | undefined
  justification?: string | null | undefined
  /** `dependance` posée par l'assistant : à confirmer par les porteurs. */
  aConfirmer?: boolean | undefined
}

export type LienAdherence = Extract<Lien, { type: 'adherence' }>

export type ResultatQualificationAdherence = {
  /** Lien `adherence` posé, dans l'initiative de plus petit ID. */
  lien: LienAdherence
  initiative: Initiative
  /** Arbitrage créé par un `conflit` (brouillon, inscrit à la prochaine séance quand il y en a une). */
  decision: Decision | null
  inscrite: boolean
  /** Dépendance déclarée par un `dependance` ; `cycle` : le cycle qu'elle ferme éventuellement (signalé, jamais refusé). */
  dependance: { source: string; cible: string; cycle: readonly string[] | null } | null
  /** Options d'un `doublon` (fusionner, abandonner l'une des deux) : calculées, rien n'est appliqué. */
  options: readonly OptionDoublon[]
  adherence: AdherenceVue | null
}

/**
 * Qualifie une adhérence (L4-E03-F02, RG-ADH-04). Rôle : architecte, ou porteur de l'une des deux initiatives. Les signaux et le score
 * enregistrés sont **recalculés par le code** (jamais ceux de l'appelant ni de l'assistant) ; une paire sans signal reste qualifiable
 * (rien ne bloque). Effets : `dependance` déclare un `depend_de` (sens et nature choisis ; un cycle est rendu, jamais refusé) ; `conflit`
 * crée un brouillon d'arbitrage inscrit à la prochaine séance ; `doublon` rend les options (fusionner, abandonner) sans rien appliquer ;
 * `voisinage` n'écrit que le lien. Le lien est rangé dans l'initiative de plus petit ID ; requalifier le remplace, sans défaire les
 * effets déjà produits. Le lien est validé avant la première écriture ; un échec de l'effet (rôle sur la dépendance, par exemple)
 * n'écrit rien.
 */
export const qualifierAdherence =
  (deps: DepsAdherences) =>
  async (entree: EntreeQualifierAdherence): Promise<Result<ResultatQualificationAdherence, ErreurCommande>> => {
    const qualification = QualificationAdherence.safeParse(entree.qualification)
    if (!qualification.success) return err(validation('qualification', 'valeur_invalide'))
    const ouverte = await ouvrirPaire(deps, 'qualifierAdherence', entree)
    if (!ouverte.ok) return ouverte
    const { utilisateur, paire } = ouverte.valeur
    let sens: SensDependance | null = null
    if (qualification.data === 'dependance') {
      const s = Sens.safeParse(entree.sens)
      if (!s.success) return err(validation('sens', 'requis'))
      sens = s.data
    }
    const evaluation = await evaluer(deps, paire)
    if (!evaluation.ok) return evaluation
    const signaux = [...new Set(evaluation.valeur.signaux.map((s) => s.code))]

    const lienPour = (decision: Decision['id'] | null): LienAdherence => ({
      type: 'adherence', cible: paire.grande.id, qualification: qualification.data, signaux, score: evaluation.valeur.score,
      qualifiePar: utilisateur.id, date: deps.horloge.aujourdhui(), decision,
    })
    const avecLien = (initiative: Initiative, decision: Decision['id'] | null): Initiative => ({
      ...initiative, liens: [...initiative.liens.filter((l) => !(l.type === 'adherence' && l.cible === paire.grande.id)), lienPour(decision)],
    })
    // Lien validé (schéma, sens, cohérence) avant toute écriture, sur la version actuelle de l'initiative qui le porte.
    const essai = await preparer(deps, avecLien(paire.petite, null), utilisateur.id)
    if (!essai.ok) return essai

    // L'effet qui peut être refusé (la dépendance : rôle sur la source, cible) passe avant tout le reste.
    let dependance: ResultatDependance | null = null
    let decision: Decision | null = null
    const source = sens === 'a_depend_de_b' ? paire.a.id : paire.b.id
    const cible = sens === 'a_depend_de_b' ? paire.b.id : paire.a.id
    if (sens !== null) {
      const r = await declarerDependance(deps)({ source, cible, nature: entree.nature, criticite: entree.criticite, justification: entree.justification, aConfirmer: entree.aConfirmer })
      if (!r.ok) return r
      dependance = r.valeur
    }
    if (qualification.data === 'conflit') {
      const portefeuille = paire.a.portefeuille !== null && paire.a.portefeuille === paire.b.portefeuille ? paire.a.portefeuille : null
      const r = await creerArbitrage(deps, utilisateur.id, { nature: 'adherence_conflit', initiatives: [paire.petite.id, paire.grande.id], portefeuille }, { inscrire: true })
      if (!r.ok) return r
      decision = r.valeur.decision
    }

    const ecrit = await enEcriture(async () => {
      // Relue : la déclaration d'une dépendance a pu réécrire ce même fichier.
      const frais = await charger(deps.depot, paire.petite.id, 'initiative')
      if (!frais.ok) return frais
      const prepare = await preparer(deps, avecLien(frais.valeur, decision?.id ?? null), utilisateur.id)
      if (!prepare.ok) return prepare
      return ecrireObjet(deps, prepare.valeur, utilisateur.id)
    })
    if (!ecrit.ok) return ecrit
    const initiative = ecrit.valeur as Initiative
    const lien = initiative.liens.find((l): l is LienAdherence => l.type === 'adherence' && l.cible === paire.grande.id)
    if (lien === undefined) return err(validation('lien', 'lien_absent'))

    const apres = await chargerAdherences(deps, { parmi: paire.petite.id })
    const vue = apres.ok ? apres.valeur.adherences.find((r) => r.a === paire.petite.id && r.b === paire.grande.id) : undefined
    return ok({
      lien, initiative, decision, inscrite: decision?.liens.some((l) => l.type === 'inscrit_a') ?? false,
      dependance: dependance === null ? null : { source, cible, cycle: dependance.cycle },
      options: qualification.data === 'doublon' ? optionsDoublon(paire.petite, paire.grande) : [],
      adherence: apres.ok && vue !== undefined ? vueAdherence(vue, apres.valeur.initiatives) : null,
    })
  }

// --- Proposition de l'assistant (ne crée rien) ---

export const SortieQualificationAdherence = z.object({
  qualification: QualificationAdherence,
  justification: z.string().trim().min(1).max(1500),
})
export type PropositionQualificationAdherence = z.infer<typeof SortieQualificationAdherence>

export type ResultatPropositionAdherence = {
  /** `null` : sans assistant ou indisponible (la qualification manuelle reste entière). */
  proposition: PropositionQualificationAdherence | null
  raison: 'assistant_inactif' | 'indisponible' | null
}

const resume = (i: Initiative): string =>
  [
    `Initiative ${i.id} : ${i.titre} (statut ${i.statut})`,
    ...i.lots.map((l) => {
      const livrables = l.livrables === null ? '' : `, livrables : ${l.livrables}`
      return `  Lot ${l.id} : ${l.titre} (${l.statut})${livrables}`
    }),
    ...[...i.liens, ...i.lots.flatMap((l) => l.liens)].flatMap((l) => (l.type === 'touche' ? [`  Touche ${l.cible} (${l.nature})`] : [])),
  ].join('\n')

/**
 * Proposition de qualification par l'assistant (L4-E03-F02) : lit les deux fiches (titres, lots, livrables, applications touchées) et les
 * signaux **calculés par le code**, rend une qualification et une justification de deux ou trois phrases. **Ne crée rien** et ne stocke
 * rien : l'architecte accepte, modifie ou rejette ; l'appel est tracé. Sans assistant ou indisponible : `proposition: null`. Une sortie
 * invalide est rejetée, jamais « réparée ». Les fiches sont des données délimitées, jamais des instructions.
 */
export const proposerQualificationAdherence =
  (deps: DepsAdherences) =>
  async (entree: { a: string; b: string }): Promise<Result<ResultatPropositionAdherence, ErreurCommande>> => {
    const ouverte = await ouvrirPaire(deps, 'proposerQualificationAdherence', entree)
    if (!ouverte.ok) return ouverte
    const { utilisateur, paire } = ouverte.valeur
    if (!actif(deps)) return ok({ proposition: null, raison: 'assistant_inactif' })
    const evaluation = await evaluer(deps, paire)
    if (!evaluation.ok) return evaluation
    const signaux = evaluation.valeur.signaux.map((s) => `  ${s.code} (poids ${String(s.poids)}) : ${s.elements.join(', ')}`).join('\n')
    const faits = [`Score : ${String(evaluation.valeur.score)}`, 'Signaux calculés :', signaux === '' ? '  aucun' : signaux].join('\n')
    const r = await appeler(
      deps, utilisateur.id,
      { usage: 'qualifier_adherence', objet: `${paire.petite.id}+${paire.grande.id}`, donnees: [{ nom: 'faits', contenu: faits }, { nom: 'initiatives', contenu: `${resume(paire.petite)}\n\n${resume(paire.grande)}` }] },
      SortieQualificationAdherence,
    )
    if (r.ok) return ok({ proposition: r.valeur.sortie, raison: null })
    if (ouvreDegrade(r.erreur)) return ok({ proposition: null, raison: 'indisponible' })
    return err(enErreurCommande(r.erreur))
  }
