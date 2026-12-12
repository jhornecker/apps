import {
  CodeParametre, codeDepuisLibelle, CoutAnnuelEquipe, EffectifEquipe, Equipe, TrimestreEquipe, err, IniId, normaliserEquipe, ok, PersonnesEquipe, reconnaitreEquipe, resoudreEquipe,
  type Initiative, type Objet, type Result,
} from '@cadre/domaine'
import { z } from 'zod'
import type { EcrivainEquipes, LecteurParametragePortefeuilles } from '../ports/parametrage-portefeuilles.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous } from '../requetes/commun.ts'
import { charger, ecrireObjet, enEcriture, preparer, refuserSiFinal, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { contenuStable } from './empreinte.ts'
import { roleSurObjet } from './modifier-objet.ts'

// Référentiel des équipes (maquette Équipes) : déclaration (architecte, comme les portefeuilles), affectation à une initiative (architecte et
// porteur, comme les lots) et reprise des anciens textes libres des lots. Les règles (reconnaissance, capacité) sont celles du domaine.

export type DepsEquipes = DepsEcriture & { ecrivainEquipes?: EcrivainEquipes | undefined; portefeuilles?: LecteurParametragePortefeuilles | undefined }

const libelle = z.string().trim().min(1).max(120)

export const EntreeCreerEquipe = z.strictObject({
  /** Facultatif : sinon le code est dérivé du libellé (`codeDepuisLibelle`). */
  code: CodeParametre.optional(),
  libelle,
  /** Nul ou absent : équipe transverse. */
  portefeuille: CodeParametre.nullable().optional(),
  personnes: PersonnesEquipe.optional(),
  internes: EffectifEquipe.optional(),
  coutInternes: CoutAnnuelEquipe.optional(),
  externes: EffectifEquipe.optional(),
  coutExternes: CoutAnnuelEquipe.optional(),
  debut: TrimestreEquipe.optional(),
  fin: TrimestreEquipe.optional(),
})
export type EntreeCreerEquipe = z.input<typeof EntreeCreerEquipe>

export const EntreeModifierEquipe = z.strictObject({
  code: CodeParametre,
  libelle: libelle.optional(),
  portefeuille: CodeParametre.nullable().optional(),
  personnes: PersonnesEquipe.optional(),
  /** `null` efface la valeur (enveloppe non renseignée) ; absent : inchangée. */
  internes: EffectifEquipe.nullable().optional(),
  coutInternes: CoutAnnuelEquipe.nullable().optional(),
  externes: EffectifEquipe.nullable().optional(),
  coutExternes: CoutAnnuelEquipe.nullable().optional(),
  debut: TrimestreEquipe.nullable().optional(),
  fin: TrimestreEquipe.nullable().optional(),
  active: z.boolean().optional(),
})
export type EntreeModifierEquipe = z.input<typeof EntreeModifierEquipe>

export const EntreeAffecterEquipeInitiative = z.strictObject({ initiative: IniId, equipe: CodeParametre.nullable() })
export type EntreeAffecterEquipeInitiative = z.input<typeof EntreeAffecterEquipeInitiative>

export const EntreeRattacherEquipe = z.strictObject({ texte: z.string().trim().min(1).max(60), equipe: CodeParametre })
export type EntreeRattacherEquipe = z.input<typeof EntreeRattacherEquipe>

const refus = (e: z.ZodError): ErreurCommande => validation(e.issues[0]?.path.join('.') ?? '', 'valeur_invalide')

const equipesDeclarees = async (deps: DepsEquipes): Promise<readonly Equipe[]> => (await deps.portefeuilles?.lire())?.parametrage.equipes ?? []
const portefeuilleExiste = async (deps: DepsEquipes, code: string): Promise<boolean> =>
  ((await deps.portefeuilles?.lire())?.parametrage.portefeuilles ?? []).some((p) => p.code === code)

/** Une équipe affectable : déclarée **et active**. `equipe_inconnue` sinon (le texte libre n'est plus accepté à l'écriture). */
export const verifierEquipeDeclaree = async (deps: { portefeuilles?: LecteurParametragePortefeuilles | undefined }, code: string): Promise<Result<null, ErreurCommande>> => {
  const equipes = (await deps.portefeuilles?.lire())?.parametrage.equipes ?? []
  return equipes.some((e) => e.code === code && e.active) ? ok(null) : err(validation('equipe', 'equipe_inconnue'))
}

/** Champs d'une équipe sans les valeurs absentes (`undefined`), pour que `Equipe.parse` ne voie que ce qui est posé. */
const champsDefinis = (champs: Record<string, unknown>): Record<string, unknown> => Object.fromEntries(Object.entries(champs).filter(([, v]) => v !== undefined))

/** Contrôle une création (portefeuille, code, libellé, période) et construit l'équipe. */
const preparerEquipe = async (deps: DepsEquipes, d: EntreeCreerEquipe): Promise<Result<Equipe, ErreurCommande>> => {
  const existantes = await equipesDeclarees(deps)
  const portefeuille = d.portefeuille ?? null
  if (portefeuille !== null && !(await portefeuilleExiste(deps, portefeuille))) return err(validation('portefeuille', 'portefeuille_inconnu'))
  const code = d.code ?? codeDepuisLibelle(d.libelle, new Set(existantes.map((e) => e.code)))
  if (code === null) return err(validation('libelle', 'valeur_invalide'))
  if (existantes.some((e) => e.code === code)) return err(validation('code', 'code_en_double'))
  if (existantes.some((e) => normaliserEquipe(e.libelle) === normaliserEquipe(d.libelle))) return err(validation('libelle', 'libelle_en_double'))
  if (d.debut !== undefined && d.fin !== undefined && d.debut > d.fin) return err(validation('fin', 'fin_avant_debut'))
  return ok(Equipe.parse({
    code, libelle: d.libelle, portefeuille, personnes: d.personnes ?? 0, active: true,
    ...champsDefinis({ internes: d.internes, coutInternes: d.coutInternes, externes: d.externes, coutExternes: d.coutExternes, debut: d.debut, fin: d.fin }),
  }))
}

const CLES_COUTS = ['internes', 'coutInternes', 'externes', 'coutExternes', 'debut', 'fin'] as const
type CoutsEquipe = { -readonly [K in (typeof CLES_COUTS)[number]]: number | string | undefined }

/** `null` efface une valeur de l'enveloppe de coût, absent la laisse telle quelle. */
const fusionnerCouts = (courante: Equipe, champs: Readonly<Partial<Record<(typeof CLES_COUTS)[number], number | string | null | undefined>>>): { couts: CoutsEquipe; sansCouts: Omit<Equipe, (typeof CLES_COUTS)[number]> } => {
  const { internes, coutInternes, externes, coutExternes, debut, fin, ...sansCouts } = courante
  const couts: CoutsEquipe = { internes, coutInternes, externes, coutExternes, debut, fin }
  for (const k of CLES_COUTS) {
    const v = champs[k]
    if (v === null) couts[k] = undefined
    else if (v !== undefined) couts[k] = v
  }
  return { couts, sansCouts }
}

/** Déclare une équipe. Architecte seulement. Code et libellé uniques (casse et accents ignorés) ; un portefeuille cité existe. */
export const creerEquipe =
  (deps: DepsEquipes) =>
  async (entree: EntreeCreerEquipe): Promise<Result<Equipe, ErreurCommande>> => {
    const acces = autoriser(deps, 'creerEquipe')
    if (!acces.ok) return acces
    if (deps.ecrivainEquipes === undefined) return err(validation('', 'parametrage_non_modifiable'))
    const lu = EntreeCreerEquipe.safeParse(entree)
    if (!lu.success) return err(refus(lu.error))
    const nouvelle = await preparerEquipe(deps, lu.data)
    if (!nouvelle.ok) return nouvelle
    const equipe = nouvelle.valeur
    if (!(await deps.ecrivainEquipes.ajouterEquipe(equipe))) return err(validation('code', 'code_en_double'))
    return ok(equipe)
  }

/** Refus d'une modification : portefeuille cité inexistant, libellé déjà pris par une autre équipe ; `null` si elle est permise. */
const controlerModification = async (
  deps: DepsEquipes, code: string, champs: { portefeuille?: string | null | undefined; libelle?: string | undefined }, existantes: readonly Equipe[],
): Promise<ErreurCommande | null> => {
  if (champs.portefeuille !== undefined && champs.portefeuille !== null && !(await portefeuilleExiste(deps, champs.portefeuille))) return validation('portefeuille', 'portefeuille_inconnu')
  const libelle = champs.libelle
  if (libelle !== undefined && existantes.some((e) => e.code !== code && normaliserEquipe(e.libelle) === normaliserEquipe(libelle))) return validation('libelle', 'libelle_en_double')
  return null
}

/** Modifie une équipe (champs absents inchangés) ou la désactive (`active: false`). Architecte seulement ; le code ne change jamais. */
export const modifierEquipe =
  (deps: DepsEquipes) =>
  async (entree: EntreeModifierEquipe): Promise<Result<Equipe, ErreurCommande>> => {
    const acces = autoriser(deps, 'modifierEquipe')
    if (!acces.ok) return acces
    if (deps.ecrivainEquipes === undefined) return err(validation('', 'parametrage_non_modifiable'))
    const lu = EntreeModifierEquipe.safeParse(entree)
    if (!lu.success) return err(refus(lu.error))
    const { code, ...champs } = lu.data
    if (Object.values(champs).every((v) => v === undefined)) return err(validation('', 'aucun_champ'))
    const existantes = await equipesDeclarees(deps)
    const courante = existantes.find((e) => e.code === code)
    if (courante === undefined) return err({ code: 'objet_introuvable', id: code })
    const interdit = await controlerModification(deps, code, champs, existantes)
    if (interdit !== null) return err(interdit)
    const { couts, sansCouts } = fusionnerCouts(courante, champs)
    if (typeof couts.debut === 'string' && typeof couts.fin === 'string' && couts.debut > couts.fin) return err(validation('fin', 'fin_avant_debut'))
    const modifiee = Equipe.parse({
      ...sansCouts,
      ...Object.fromEntries(Object.entries(couts).filter(([, v]) => v !== undefined)),
      ...(champs.libelle === undefined ? {} : { libelle: champs.libelle }),
      ...(champs.portefeuille === undefined ? {} : { portefeuille: champs.portefeuille }),
      ...(champs.personnes === undefined ? {} : { personnes: champs.personnes }),
      ...(champs.active === undefined ? {} : { active: champs.active }),
    })
    if (!(await deps.ecrivainEquipes.remplacerEquipe(modifiee))) return err({ code: 'objet_introuvable', id: code })
    return ok(modifiee)
  }

const FINALS: readonly Initiative['statut'][] = ['cloturee', 'abandonnee']

/**
 * Affecte une équipe (ou aucune : `null`) à une initiative ; ses lots en héritent, sauf ceux qui en ont une propre. L'architecte affecte toute
 * initiative, un porteur les siennes tant qu'elles sont modifiables ; l'équipe est déclarée et active.
 */
export const affecterEquipeInitiative =
  (deps: DepsEquipes) =>
  async (entree: EntreeAffecterEquipeInitiative): Promise<Result<Initiative, ErreurCommande>> => {
    const acces = autoriser(deps, 'affecterEquipeInitiative', entree.initiative)
    if (!acces.ok) return acces
    const lu = EntreeAffecterEquipeInitiative.safeParse(entree)
    if (!lu.success) return err(refus(lu.error))
    const utilisateur = acces.valeur
    if (lu.data.equipe !== null) {
      const declaree = await verifierEquipeDeclaree(deps, lu.data.equipe)
      if (!declaree.ok) return declaree
    }
    return enEcriture(async () => {
      const chargee = await charger(deps.depot, lu.data.initiative, 'initiative')
      if (!chargee.ok) return chargee
      const initiative = chargee.valeur
      if (!roleSurObjet(initiative, utilisateur)) {
        deps.journal.refus({ utilisateur: utilisateur.id, usecase: 'affecterEquipeInitiative', raison: 'role_insuffisant', objet: initiative.id })
        return err({ code: 'non_autorise', usecase: 'affecterEquipeInitiative' })
      }
      const final = refuserSiFinal(initiative, FINALS)
      if (!final.ok) return final
      const prepare = await preparer(deps, { ...initiative, equipe: lu.data.equipe }, utilisateur.id)
      if (!prepare.ok) return prepare
      if (contenuStable(prepare.valeur) === contenuStable(initiative)) return ok(initiative)
      const ecrit = await ecrireObjet(deps, prepare.valeur, utilisateur.id)
      return ecrit.ok ? ok(ecrit.valeur as Initiative) : ecrit
    })
  }

export type ResultatRattachementEquipe = { readonly lots: number; readonly initiatives: number }

/**
 * Reprise d'un ancien texte libre : tous les lots dont l'équipe est ce texte (graphie normalisée, texte non reconnu) passent à l'équipe
 * choisie, y compris ceux d'initiatives closes (nettoyage de données). Architecte seulement ; un texte qui ne désigne aucun lot est refusé.
 */
export const rattacherEquipe =
  (deps: DepsEquipes) =>
  async (entree: EntreeRattacherEquipe): Promise<Result<ResultatRattachementEquipe, ErreurCommande>> => {
    const acces = autoriser(deps, 'rattacherEquipe')
    if (!acces.ok) return acces
    const lu = EntreeRattacherEquipe.safeParse(entree)
    if (!lu.success) return err(refus(lu.error))
    const declaree = await verifierEquipeDeclaree(deps, lu.data.equipe)
    if (!declaree.ok) return declaree
    const equipes = await equipesDeclarees(deps)
    if (reconnaitreEquipe(lu.data.texte, equipes) !== undefined) return err(validation('texte', 'texte_deja_reconnu'))
    const graphie = normaliserEquipe(lu.data.texte)
    const designe = (valeur: string | null): boolean => {
      const r = resoudreEquipe(valeur, equipes)
      return r?.genre === 'non_reconnue' && normaliserEquipe(r.texte) === graphie
    }
    return enEcriture(async () => {
      let lots = 0
      let initiatives = 0
      const aEcrire: Initiative[] = []
      for (const i of await tous(deps.index, 'initiative')) {
        const touches = i.lots.filter((l) => designe(l.equipe)).length
        if (touches === 0) continue
        lots += touches
        aEcrire.push({ ...i, lots: i.lots.map((l) => (designe(l.equipe) ? { ...l, equipe: lu.data.equipe } : l)) })
      }
      if (lots === 0) return err(validation('texte', 'texte_inconnu'))
      // Tout se prépare d'abord : une préparation en échec n'écrit rien.
      const prepares: Objet[] = []
      for (const candidat of aEcrire) {
        const prepare = await preparer(deps, candidat, acces.valeur.id)
        if (!prepare.ok) return prepare
        prepares.push(prepare.valeur)
      }
      for (const objet of prepares) {
        const ecrit = await ecrireObjet(deps, objet, acces.valeur.id)
        if (!ecrit.ok) return ecrit
        initiatives += 1
      }
      return ok({ lots, initiatives })
    })
  }
