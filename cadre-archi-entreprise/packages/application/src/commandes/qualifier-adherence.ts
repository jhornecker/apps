import {
  comparerIds, CriticiteDependance, err, evaluerPaireInitiatives, IniId, NatureDependance, ok, optionsDoublon, QualificationAdherence,
  type Decision, type Initiative, type Lien, type OptionDoublon, type Result, type SignalDetecte,
} from '@cadre/domaine'
import { z } from 'zod'
import type { Utilisateur } from '../ports/identite.ts'
import { chargerAdherences, vueAdherence, type AdherenceVue } from '../requetes/adherences.ts'
import type { DepsPortefeuilles } from '../requetes/portefeuilles.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { Action } from '../securite/permissions.ts'
import { actif, appeler, ouvreDegrade, enErreurCommande, type DepsAssistant } from './appel-assistant.ts'
import { creerArbitrage } from './arbitrage.ts'
import { declarerDependance, type ResultatDependance } from './dependances.ts'
import { charger, ecrireObjet, enEcriture, preparer, validation, type ErreurCommande } from './commun.ts'
import { roleSurObjet } from './modifier-objet.ts'

export type DepsAdherences = DepsAssistant & Pick<DepsPortefeuilles, 'portefeuilles'>

export type Paire = { readonly a: Initiative; readonly b: Initiative; readonly petite: Initiative; readonly grande: Initiative }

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
export const evaluerPaireAdherence = async (deps: DepsAdherences, p: Paire): Promise<Result<{ signaux: readonly SignalDetecte[]; score: number }, ErreurCommande>> => {
  const donnees = await chargerAdherences(deps, { parmi: p.petite.id })
  if (!donnees.ok) return donnees
  const e = evaluerPaireInitiatives(donnees.valeur.initiatives, p.petite.id, p.grande.id, donnees.valeur.contexte)
  return ok({ signaux: e?.signaux ?? [], score: e?.score ?? 0 })
}

export const SENS_DEPENDANCE = ['a_depend_de_b', 'b_depend_de_a'] as const
export type SensDependance = (typeof SENS_DEPENDANCE)[number]
const Sens = z.enum(SENS_DEPENDANCE)

export type LienAdherence = Extract<Lien, { type: 'adherence' }>

/**
 * Lien `adherence` de la paire, rangé dans l'initiative de plus petit ID : les signaux et le score viennent de `evaluerPaireAdherence` (calculés par le code), jamais de l'appelant.
 * Partagé par `qualifierAdherence` et par `lierInitiatives` (UX-E24).
 */
export const lienAdherencePose = (
  paire: Paire, qualification: QualificationAdherence, evaluation: { readonly signaux: readonly SignalDetecte[]; readonly score: number },
  auteur: string, jour: string, decision: Decision['id'] | null,
): LienAdherence => ({
  type: 'adherence', cible: paire.grande.id, qualification, signaux: [...new Set(evaluation.signaux.map((s) => s.code))], score: evaluation.score,
  qualifiePar: auteur, date: jour, decision,
})

/** L'initiative de plus petit ID avec ce lien (un lien d'adhérence vers la même cible est remplacé). */
export const avecLienAdherence = (initiative: Initiative, lien: LienAdherence): Initiative => ({
  ...initiative, liens: [...initiative.liens.filter((l) => !(l.type === 'adherence' && l.cible === lien.cible)), lien],
})

/**
 * Écrit le lien d'adhérence sur la version **actuelle** de l'initiative de plus petit ID (relue : une écriture précédente a pu la réécrire), validé avant l'écriture.
 * Sans verrou : l'appelant tient `enEcriture`.
 */
export const ecrireLienAdherence = async (deps: DepsAdherences, auteur: string, petite: Initiative['id'], lien: LienAdherence): Promise<Result<Initiative, ErreurCommande>> => {
  const frais = await charger(deps.depot, petite, 'initiative')
  if (!frais.ok) return frais
  const prepare = await preparer(deps, avecLienAdherence(frais.valeur, lien), auteur)
  if (!prepare.ok) return prepare
  const ecrit = await ecrireObjet(deps, prepare.valeur, auteur)
  return ecrit.ok ? ok(ecrit.valeur as Initiative) : ecrit
}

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

type PaireOuverte = Extract<Awaited<ReturnType<typeof ouvrirPaire>>, { ok: true }>['valeur']['paire']

/** Sens de la dépendance : requis, et lu, seulement pour la qualification `dependance`. */
const lireSens = (qualification: string, brut: EntreeQualifierAdherence['sens']): Result<SensDependance | null, ErreurCommande> => {
  if (qualification !== 'dependance') return ok(null)
  const s = Sens.safeParse(brut)
  return s.success ? ok(s.data) : err(validation('sens', 'requis'))
}

/** Effets de la qualification : déclaration de la dépendance (qui peut être refusée) et brouillon d'arbitrage d'un conflit. */
const produireEffets = async (
  deps: DepsAdherences, entree: EntreeQualifierAdherence, qualification: string, paire: PaireOuverte, auteur: string, sens: SensDependance | null,
): Promise<Result<{ dependance: ResultatDependance | null; decision: Decision | null; source: PaireOuverte['a']['id']; cible: PaireOuverte['a']['id'] }, ErreurCommande>> => {
  let dependance: ResultatDependance | null = null
  let decision: Decision | null = null
  const source = sens === 'a_depend_de_b' ? paire.a.id : paire.b.id
  const cible = sens === 'a_depend_de_b' ? paire.b.id : paire.a.id
  if (sens !== null) {
    const r = await declarerDependance(deps)({ source, cible, nature: entree.nature, criticite: entree.criticite, justification: entree.justification, aConfirmer: entree.aConfirmer })
    if (!r.ok) return r
    dependance = r.valeur
  }
  if (qualification === 'conflit') {
    const portefeuille = paire.a.portefeuille !== null && paire.a.portefeuille === paire.b.portefeuille ? paire.a.portefeuille : null
    const r = await creerArbitrage(deps, auteur, { nature: 'adherence_conflit', initiatives: [paire.petite.id, paire.grande.id], portefeuille }, { inscrire: true })
    if (!r.ok) return r
    decision = r.valeur.decision
  }
  return ok({ dependance, decision, source, cible })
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
    const sensLu = lireSens(qualification.data, entree.sens)
    if (!sensLu.ok) return sensLu
    const sens = sensLu.valeur
    const evaluation = await evaluerPaireAdherence(deps, paire)
    if (!evaluation.ok) return evaluation
    const lienPour = (decision: Decision['id'] | null): LienAdherence => lienAdherencePose(paire, qualification.data, evaluation.valeur, utilisateur.id, deps.horloge.aujourdhui(), decision)
    // Lien validé (schéma, sens, cohérence) avant toute écriture, sur la version actuelle de l'initiative qui le porte.
    const essai = await preparer(deps, avecLienAdherence(paire.petite, lienPour(null)), utilisateur.id)
    if (!essai.ok) return essai

    // L'effet qui peut être refusé (la dépendance : rôle sur la source, cible) passe avant tout le reste.
    const effets = await produireEffets(deps, entree, qualification.data, paire, utilisateur.id, sens)
    if (!effets.ok) return effets
    const { dependance, decision, source, cible } = effets.valeur

    // Relue : la déclaration d'une dépendance a pu réécrire ce même fichier.
    const ecrit = await enEcriture(() => ecrireLienAdherence(deps, utilisateur.id, paire.petite.id, lienPour(decision?.id ?? null)))
    if (!ecrit.ok) return ecrit
    const initiative = ecrit.valeur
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

const Justification = z.string().trim().min(1).max(1500)

/**
 * Sens vu par l'assistant : « première » et « seconde » sont les deux initiatives dans l'ordre du bloc `initiatives` (la plus petite ID
 * d'abord). L'assistant n'écrit aucun ID : le code traduit ce sens en `sens` relatif à l'entrée et pose `source` et `cible`.
 */
export const SENS_ASSISTANT = ['premiere_depend_de_seconde', 'seconde_depend_de_premiere'] as const

/** Natures que l'assistant peut proposer : `livrable` exige un livrable attendu, texte que le code ne sait pas vérifier (LLD UX-E05-F03). */
const NatureProposable = NatureDependance.exclude(['livrable'])

/** Sortie de l'assistant, dérivée du domaine : une dépendance porte sens, nature et criticité ; les autres qualifications n'en portent pas. */
export const SortieQualificationAdherence = z.discriminatedUnion('qualification', [
  z.strictObject({ qualification: z.literal('dependance'), justification: Justification, sens: z.enum(SENS_ASSISTANT), nature: NatureProposable, criticite: CriticiteDependance }),
  z.strictObject({ qualification: QualificationAdherence.exclude(['dependance']), justification: Justification }),
])
type SortieAssistantAdherence = z.infer<typeof SortieQualificationAdherence>

/**
 * Proposition déjà vue, à exclure d'« Autre suggestion ». Deux propositions sont les mêmes si elles ont la même qualification et, pour une
 * dépendance, le même sens (`sens` relatif à l'entrée ; absent : les deux sens). Nature et criticité ne font pas une autre suggestion.
 */
export const PropositionExclue = z.strictObject({ qualification: QualificationAdherence, sens: Sens.optional() })
export type PropositionExclue = z.infer<typeof PropositionExclue>
/** Cinq propositions distinctes au plus : trois qualifications sans sens, une dépendance dans chaque sens. */
export const MAX_EXCLUSIONS = 5
const Exclusions = z.array(PropositionExclue).max(MAX_EXCLUSIONS)

export type PropositionQualificationAdherence = {
  readonly qualification: QualificationAdherence
  readonly justification: string
  /** Rempli pour `dependance` seulement. `sens` est relatif à l'entrée (`a`, `b`) : à renvoyer tel quel à `qualifierAdherence`. */
  readonly dependance: {
    readonly sens: SensDependance
    readonly source: IniId
    readonly cible: IniId
    readonly nature: NatureDependance
    readonly criticite: CriticiteDependance
  } | null
}

export type ResultatPropositionAdherence = {
  /** `null` : sans assistant, indisponible, ou plus aucune autre proposition possible (la qualification manuelle reste entière). */
  proposition: PropositionQualificationAdherence | null
  raison: 'assistant_inactif' | 'indisponible' | 'aucune_autre' | null
}

export type EntreeProposerQualificationAdherence = {
  a: string
  b: string
  /** « Autre suggestion » : propositions déjà vues, que l'assistant ne doit pas reproposer (validées ici par `PropositionExclue`). */
  exclure?: readonly { readonly qualification: string; readonly sens?: string | undefined }[] | undefined
}

const CANDIDATES: readonly string[] = ['voisinage', 'conflit', 'doublon', 'dependance:a_depend_de_b', 'dependance:b_depend_de_a']
const cle = (qualification: QualificationAdherence, sens: SensDependance | null): string => (qualification === 'dependance' && sens !== null ? `dependance:${sens}` : qualification)
const clesExclues = (exclusions: readonly PropositionExclue[]): ReadonlySet<string> =>
  new Set(exclusions.flatMap((e) => (e.qualification === 'dependance' && e.sens === undefined ? ['dependance:a_depend_de_b', 'dependance:b_depend_de_a'] : [cle(e.qualification, e.sens ?? null)])))

/** Sens de l'assistant (positionnel, la plus petite ID en premier) vers le sens relatif à l'entrée (`a`, `b`). */
const versSens = (p: Paire, s: (typeof SENS_ASSISTANT)[number]): SensDependance =>
  (s === 'premiere_depend_de_seconde') === (p.a.id === p.petite.id) ? 'a_depend_de_b' : 'b_depend_de_a'
/** Sens relatif à l'entrée vers le sens positionnel de l'assistant. */
const versSensAssistant = (p: Paire, s: SensDependance): (typeof SENS_ASSISTANT)[number] =>
  (s === 'a_depend_de_b') === (p.a.id === p.petite.id) ? 'premiere_depend_de_seconde' : 'seconde_depend_de_premiere'

const enProposition = (p: Paire, s: SortieAssistantAdherence): PropositionQualificationAdherence => {
  if (s.qualification !== 'dependance') return { qualification: s.qualification, justification: s.justification, dependance: null }
  const sens = versSens(p, s.sens)
  const [source, cible] = sens === 'a_depend_de_b' ? [p.a.id, p.b.id] : [p.b.id, p.a.id]
  return { qualification: 'dependance', justification: s.justification, dependance: { sens, source, cible, nature: s.nature, criticite: s.criticite } }
}

/** Bloc `exclusions` : écrit par le code, dans les termes de la sortie de l'assistant (qualification, sens positionnel). */
const texteExclusions = (p: Paire, exclues: ReadonlySet<string>): string =>
  CANDIDATES.filter((c) => exclues.has(c))
    .map((c) => {
      if (!c.startsWith('dependance:')) return `- ${c}`
      const sens = c.slice('dependance:'.length) as SensDependance
      const [source, cible] = sens === 'a_depend_de_b' ? [p.a.id, p.b.id] : [p.b.id, p.a.id]
      return `- dependance, sens ${versSensAssistant(p, sens)} (${source} dépend de ${cible})`
    })
    .join('\n')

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
 * Proposition de qualification par l'assistant (L4-E03-F02, UX-E05-F03) : lit les deux fiches (titres, lots, livrables, applications
 * touchées) et les signaux **calculés par le code**, rend une qualification, une justification de deux ou trois phrases et, pour une
 * dépendance, le sens, la nature et la criticité (les ID `source` et `cible` sont posés par le code). « Autre suggestion » : `exclure`
 * liste les propositions déjà vues ; une sortie qui en reprend une est rejetée comme invalide ; tout exclu : `aucune_autre`, sans appel.
 * **Ne crée rien** et ne stocke rien : l'architecte accepte, modifie ou rejette ; l'appel est tracé. Sans assistant ou indisponible :
 * `proposition: null`. Une sortie invalide est rejetée, jamais « réparée ». Les fiches sont des données délimitées, jamais des instructions.
 */
export const proposerQualificationAdherence =
  (deps: DepsAdherences) =>
  async (entree: EntreeProposerQualificationAdherence): Promise<Result<ResultatPropositionAdherence, ErreurCommande>> => {
    const ouverte = await ouvrirPaire(deps, 'proposerQualificationAdherence', entree)
    if (!ouverte.ok) return ouverte
    const { utilisateur, paire } = ouverte.valeur
    const exclusions = Exclusions.safeParse(entree.exclure ?? [])
    if (!exclusions.success) return err(validation(['exclure', ...exclusions.error.issues[0]?.path ?? []].join('.'), 'valeur_invalide'))
    if (!actif(deps)) return ok({ proposition: null, raison: 'assistant_inactif' })
    const exclues = clesExclues(exclusions.data)
    if (CANDIDATES.every((c) => exclues.has(c))) return ok({ proposition: null, raison: 'aucune_autre' })
    const evaluation = await evaluerPaireAdherence(deps, paire)
    if (!evaluation.ok) return evaluation
    const signaux = evaluation.valeur.signaux.map((s) => `  ${s.code} (poids ${String(s.poids)}) : ${s.elements.join(', ')}`).join('\n')
    const faits = [`Score : ${String(evaluation.valeur.score)}`, 'Signaux calculés :', signaux === '' ? '  aucun' : signaux].join('\n')
    const donnees = [
      { nom: 'faits', contenu: faits },
      { nom: 'initiatives', contenu: `${resume(paire.petite)}\n\n${resume(paire.grande)}` },
      ...(exclues.size === 0 ? [] : [{ nom: 'exclusions', contenu: texteExclusions(paire, exclues) }]),
    ]
    // Une proposition déjà vue n'est pas une autre suggestion : rejetée comme sortie invalide (tracée), jamais remplacée par le code.
    const schema = SortieQualificationAdherence.refine((s) => !exclues.has(cle(s.qualification, s.qualification === 'dependance' ? versSens(paire, s.sens) : null)))
    const r = await appeler(deps, utilisateur.id, { usage: 'qualifier_adherence', objet: `${paire.petite.id}+${paire.grande.id}`, donnees }, schema)
    if (r.ok) return ok({ proposition: enProposition(paire, r.valeur.sortie), raison: null })
    if (ouvreDegrade(r.erreur)) return ok({ proposition: null, raison: 'indisponible' })
    return err(enErreurCommande(r.erreur))
  }
