import {
  AppId, CapId, CategorieInitiative, CodeParametre, DureeTrimestres, TypeDecision, TypeInstance, Criticite, DateIso, Echeance, EnjId, erreurParent, ForceRegle, FamilleRegle, GraviteNc, HebergementApplication, OrganeInstance,
  IniId, Lien, lienGerable, NatureApplication, NiveauCapacite, NiveauRegle, PrioriteGap, RegId, RequisAvant, SourceNc, TYPES_OBJET, typeDepuisId,
  VerificationRegle, err, objetVisible,
  type Objet, type ObjetPropose, type Result, type SyntheseObjet, type TypeObjet,
} from '@cadre/domaine'
import { z } from 'zod'
import type { ErreurCommande } from '../commandes/commun.ts'
import { validation } from '../commandes/commun.ts'
import type { creerRegle, creerEnjeu, creerCapacite, creerGap, creerApplication } from '../commandes/referentiel.ts'
import type { creerInitiative } from '../commandes/initiatives.ts'
import type { redigerBrouillonDecision } from '../commandes/decisions.ts'
import type { planifierRevue } from '../commandes/seances.ts'
import type { ouvrirNc } from '../commandes/non-conformites.ts'
import type { gererLien } from '../commandes/gerer-lien.ts'
import type { joindreDocument } from '../documents/pieces-jointes.ts'
import type { DepotObjets } from '../ports/depot-objets.ts'
import type { Index } from '../ports/index-objets.ts'
import type { Action } from '../securite/permissions.ts'
import { extensionsActives, type DepsExtensions } from '../extensions.ts'

/**
 * Création d'objets par conversation (L3-E01-F03) : pour chacun des neuf types, la liste blanche de champs (schéma zod strict
 * avec les énumérations du domaine), la commande de création existante appelée à la confirmation et le statut que le code pose.
 * Le modèle ne fournit que du texte et des références : ID, statuts, créateur et dates sont posés par le code.
 */

/** Use cases appelés à la confirmation (structurel : la composition les fournit). */
export type CasCreation = {
  creerRegle: ReturnType<typeof creerRegle>
  creerEnjeu: ReturnType<typeof creerEnjeu>
  creerCapacite: ReturnType<typeof creerCapacite>
  creerGap: ReturnType<typeof creerGap>
  creerApplication: ReturnType<typeof creerApplication>
  creerInitiative: ReturnType<typeof creerInitiative>
  redigerBrouillonDecision: ReturnType<typeof redigerBrouillonDecision>
  planifierRevue: ReturnType<typeof planifierRevue>
  ouvrirNc: ReturnType<typeof ouvrirNc>
  gererLien: ReturnType<typeof gererLien>
  joindreDocument: ReturnType<typeof joindreDocument>
}

/** Référence interne à un autre objet de la proposition : `#o2`. */
const Ref = z.string().regex(/^#o\d{1,2}$/)
export const estRef = (v: unknown): v is string => typeof v === 'string' && Ref.safeParse(v).success

const o = z.strictObject
const texte = z.string().min(1).max(20_000)
const court = z.string().min(1).max(500)

const SCHEMAS = {
  regle: o({
    famille: FamilleRegle, titre: court, niveau: NiveauRegle, force: ForceRegle, verification: VerificationRegle, critere: texte,
    applicabilite: z.array(z.string().regex(/^[a-z][a-z0-9_]*$/)).max(20).optional(), source: z.string().max(500).nullable().optional(), corps: texte.optional(),
  }),
  enjeu: o({ titre: court, origine: z.literal('initiative').optional(), porteur: court.optional(), horizon: z.number().int().optional(), corps: texte.optional() }),
  capacite: o({
    titre: court, niveau: NiveauCapacite, parent: z.union([CapId, Ref]).optional(), responsableMetier: court.optional(),
    maturiteActuelle: z.number().int().optional(), maturiteCible: z.number().int().optional(), criticite: Criticite.optional(), corps: texte.optional(),
  }),
  gap: o({
    titre: court, priorite: PrioriteGap, etatActuel: texte, etatCible: texte, enjeu: z.union([EnjId, Ref]).optional(), applications: z.array(z.union([AppId, Ref])).max(20).optional(), corps: texte.optional(),
  }),
  initiative: o({
    titre: court, categorie: CategorieInitiative, sponsor: court.optional(), porteur: court.optional(), echeance: Echeance.optional(), dureeTrimestres: DureeTrimestres.optional(),
    portefeuille: CodeParametre.optional(), origine: CodeParametre.optional(), corps: texte.optional(),
  }),
  application: o({
    titre: court, nature: NatureApplication, hebergement: HebergementApplication, criticite: Criticite, statut: z.enum(['actuelle', 'cible']).optional(),
    domaine: court.optional(), responsableMetier: court.optional(), responsableIt: court.optional(), editeur: court.optional(), version: court.optional(),
    stack: z.array(z.string().max(80)).max(30).optional(), finSupport: z.number().int().optional(), corps: texte.optional(),
  }),
  decision: o({
    typeDecision: TypeDecision.optional(), typeInstance: TypeInstance.optional(), portefeuille: CodeParametre.optional(),
    titre: court, decideur: court, corps: texte.optional(), initiative: z.union([IniId, Ref]).optional(), bloquant: z.boolean().optional(), requisAvant: RequisAvant.optional(),
    regles: z.array(o({ regle: RegId, action: z.enum(['cree', 'modifie']) })).max(20).optional(),
  }),
  instance: o({ typeInstance: TypeInstance, organe: OrganeInstance.optional(), portefeuille: CodeParametre.optional(), date: DateIso, dureeMin: z.number().int().min(1).max(1440), membres: z.array(z.string().max(200)).max(50).optional(), titre: court.optional() }),
  // L'exercice (extension Budget) ne se crée pas par le chat : refusé en tête de `verifierProposition`.
  exercice: o({}),
  // La technologie (UX-E10-F04) se crée par `creerTechnologie`, pas par le chat (refusée comme l'exercice).
  technologie: o({}),
  // L'idée (UX-E17) se dépose par `deposerIdee` (ouverte à tout connecté), pas par le chat.
  idee: o({}),
  // La donnée maître (UX-E23) se crée par `creerDonneeMaitre` (architecte), pas par le chat.
  donnee_maitre: o({}),
  nc: o({
    titre: court, regle: z.union([RegId, Ref]), concerne: z.union([IniId, AppId, Ref]), gravite: GraviteNc, source: SourceNc,
    responsable: court.optional(), echeance: DateIso.optional(), corps: texte.optional(),
  }),
} as const satisfies Record<TypeObjet, z.ZodType>

/** Champs qui portent un lien vers un autre objet : leur type de cible. Un `#oN` y est accepté et résolu à la création. */
export const REFERENCES: Record<TypeObjet, Readonly<Record<string, readonly TypeObjet[]>>> = {
  regle: {}, enjeu: {}, application: {}, initiative: {}, instance: {}, exercice: {}, technologie: {}, idee: {}, donnee_maitre: {},
  capacite: { parent: ['capacite'] },
  gap: { enjeu: ['enjeu'], applications: ['application'] },
  decision: { initiative: ['initiative'] },
  nc: { regle: ['regle'], concerne: ['initiative', 'application'] },
}

/** Rôles requis : l'action de la commande de création (la matrice reste la source). */
/** `null` : type que le chat ne crée pas (l'exercice budgétaire). */
export const ACTION_CREATION: Record<TypeObjet, Action | null> = {
  regle: 'creerRegle', enjeu: 'creerEnjeu', capacite: 'creerCapacite', gap: 'creerGap', application: 'creerApplication',
  initiative: 'creerInitiative', decision: 'redigerBrouillonDecision', instance: 'planifierRevue', nc: 'ouvrirNc', exercice: null, technologie: null, idee: null, donnee_maitre: null,
}

/** Statut que le code pose à la création (brouillon ou proposé quand le type en a un). */
export const STATUT_POSE: Record<TypeObjet, string> = {
  regle: 'brouillon', enjeu: 'propose', capacite: 'active', gap: 'ouvert', application: 'actuelle', initiative: 'brouillon', decision: 'brouillon', instance: 'planifiee', nc: 'ouverte', exercice: 'ouvert', technologie: 'active', idee: 'a_l_etude', donnee_maitre: 'active',
}

type Valeurs = Record<string, unknown>

const lancer = <S extends z.ZodType>(schema: S, creer: (c: z.infer<S>) => Promise<Result<Objet, ErreurCommande>>) =>
  (brut: Valeurs): Promise<Result<Objet, ErreurCommande>> => {
    const lu = schema.safeParse(brut)
    return lu.success ? creer(lu.data) : Promise.resolve(err(validation(String(lu.error.issues[0]?.path.join('.') ?? ''), 'valeur_invalide')))
  }

/** Valide les champs d'une création contre la liste blanche du type, sans rien écrire (simulation d'un lot). Premier chemin en erreur, ou `undefined`. */
export const verifierChampsCreation = (type: TypeObjet, champs: Valeurs): { chemin: string } | undefined => {
  const lu = SCHEMAS[type].safeParse(champs)
  return lu.success ? undefined : { chemin: String(lu.error.issues[0]?.path.join('.') ?? '') }
}

/** Appelle la commande de création du type avec des champs **résolus** (plus de `#oN`), revalidés ici. */
export const creerObjet = (cas: CasCreation, type: TypeObjet, champs: Valeurs): Promise<Result<Objet, ErreurCommande>> => {
  switch (type) {
    case 'regle': return lancer(SCHEMAS.regle, (c) => cas.creerRegle({ ...c, statut: 'brouillon' }))(champs)
    case 'enjeu': return lancer(SCHEMAS.enjeu, (c) => cas.creerEnjeu({ ...c, origine: 'initiative' }))(champs)
    case 'capacite': return lancer(SCHEMAS.capacite, (c) => cas.creerCapacite({ ...c, parent: typeof c.parent === 'string' && CapId.safeParse(c.parent).success ? CapId.parse(c.parent) : undefined }))(champs)
    case 'gap': return lancer(SCHEMAS.gap, (c) => cas.creerGap({ ...c, enjeu: c.enjeu === undefined ? undefined : EnjId.parse(c.enjeu), applications: c.applications?.map((a) => AppId.parse(a)) }))(champs)
    case 'initiative': return lancer(SCHEMAS.initiative, (c) => cas.creerInitiative(c))(champs)
    case 'application': return lancer(SCHEMAS.application, (c) => cas.creerApplication(c))(champs)
    case 'decision': return lancer(SCHEMAS.decision, ({ initiative, bloquant, requisAvant, ...c }) => cas.redigerBrouillonDecision({ ...c, ...(initiative === undefined ? {} : { initiative: { id: IniId.parse(initiative), bloquant: bloquant ?? false, requisAvant } }) }))(champs)
    case 'instance': return lancer(SCHEMAS.instance, (c) => cas.planifierRevue(c))(champs)
    case 'exercice':
    case 'technologie':
    case 'idee':
    case 'donnee_maitre': return Promise.resolve(err(validation('type', 'type_non_creable')))
    case 'nc': return lancer(SCHEMAS.nc, (c) => cas.ouvrirNc({ ...c, regle: RegId.parse(c.regle), concerne: typeof c.concerne === 'string' && c.concerne.startsWith('INI') ? IniId.parse(c.concerne) : AppId.parse(c.concerne) }))(champs)
  }
}

// --- Description des champs (pour le modèle et pour la carte) ---------------------------------------------------

export type ChampDecrit = { nom: string; genre: SyntheseObjet['champs'][number]['genre']; obligatoire: boolean; choix?: string[] }
export const LONGS = new Set(['corps', 'critere', 'etatActuel', 'etatCible'])

export const decrireType = (type: TypeObjet): ChampDecrit[] => {
  const json = z.toJSONSchema(SCHEMAS[type], { io: 'input', unrepresentable: 'any' }) as { properties?: Record<string, Record<string, unknown>>; required?: string[] }
  return Object.entries(json.properties ?? {}).map(([nom, p]) => {
    const choix = (p['enum'] as string[] | undefined) ?? ((p['anyOf'] as Record<string, unknown>[] | undefined)?.find((x) => Array.isArray(x['enum']))?.['enum'] as string[] | undefined) ?? (p['const'] === undefined ? undefined : [String(p['const'])])
    let genre: ChampDecrit['genre']
    if (choix !== undefined) genre = 'choix'
    else if (p['type'] === 'integer' || p['type'] === 'number') genre = 'nombre'
    else if (p['type'] === 'array') genre = 'liste'
    else if (LONGS.has(nom)) genre = 'texte_long'
    else genre = 'texte'
    return { nom, genre, obligatoire: json.required?.includes(nom) === true, ...(choix === undefined ? {} : { choix }) }
  })
}

const champEnTexte = (c: ChampDecrit): string => {
  const choix = c.choix === undefined ? '' : `(${c.choix.join('|')})`
  return `${c.nom}${c.obligatoire ? '*' : ''}${choix}`
}

/** Résumé compact des champs de chaque type, donné au modèle dans le bloc de contexte (texte écrit par le code). */
export const resumeTypesCreables = (): string =>
  [
    'Types créables par proposer_creation (champ* = obligatoire) ; ne jamais fournir id, statut, créateur ni dates (posés par le système) :',
    ...TYPES_OBJET.map((t) => `- ${t} : ${decrireType(t).map(champEnTexte).join(', ')}`),
    'Références : un champ qui désigne un objet existant prend son identifiant ; pour désigner un objet créé dans la même proposition, écrire #o1, #o2… (la clé « cle » de cet objet). Liens supplémentaires : liens=[{type, cible, attributs}].',
  ].join('\n')

// --- Vérification d'un objet proposé -------------------------------------------------------------------------------

export type ErreurProposition = { code: string; chemin?: string; detail?: string; cle?: string }
type DepsLecture = DepsExtensions & { depot: DepotObjets; index: Index }

/** Objet lu **seulement s'il est visible** : un objet d'extension inactive n'existe pas pour l'utilisateur (aucun écho, aucun lien, aucun doublon). */
export const lireVisible = async (deps: DepsExtensions & { depot: DepotObjets }, id: string): Promise<Objet | undefined> => {
  const r = await deps.depot.lire(id as never)
  return r.ok && objetVisible(r.valeur as { type: string; typeDecision?: string; typeInstance?: string }, extensionsActives(deps)) ? r.valeur : undefined
}

const PLACEHOLDER: Record<TypeObjet, string> = { regle: 'REG-XXX-99', enjeu: 'ENJ-99', capacite: 'CAP-99', gap: 'G-99', application: 'APP-999', initiative: 'INI-999', decision: 'DEC-999', instance: 'INS-99', nc: 'NC-999', exercice: 'EXE-9999', technologie: 'TEC-999', idee: 'IDE-999', donnee_maitre: 'DM-99' }
const NIVEAUX = NiveauCapacite.options

const valeurs = (v: unknown): string[] => {
  if (Array.isArray(v)) return v.filter((x): x is string => typeof x === 'string')
  if (typeof v === 'string') return [v]
  return []
}

/** Parcourt les références d'un objet : champs puis liens, avec le type de cible attendu. */
const referencesDe = (obj: ObjetPropose): { chemin: string; valeur: string; types: readonly TypeObjet[] }[] => {
  const sortie: { chemin: string; valeur: string; types: readonly TypeObjet[] }[] = []
  for (const [champ, types] of Object.entries(REFERENCES[obj.type])) for (const v of valeurs(obj.champs[champ])) sortie.push({ chemin: champ, valeur: v, types })
  obj.liens.forEach((l, i) => sortie.push({ chemin: `liens.${String(i)}`, valeur: l.cible, types: TYPES_OBJET }))
  return sortie
}

export type Verification = { ok: true; avertissements: Map<string, { code: string; detail?: string }[]>; titres: Map<string, string> } | { ok: false; erreur: ErreurProposition }

type Avertissement = { code: string; detail?: string }
type ParCle = ReadonlyMap<string, ObjetPropose>

/** Champs en liste blanche et conformes au schéma du type ; sinon le premier chemin en erreur. */
const erreurDeSchema = (obj: ObjetPropose): ErreurProposition | null => {
  const lu = SCHEMAS[obj.type].safeParse(obj.champs)
  if (lu.success) return null
  const [p] = lu.error.issues
  const inconnu = p?.code === 'unrecognized_keys' ? (p as { keys?: string[] }).keys?.[0] : undefined
  if (inconnu !== undefined) return { code: 'champ_inconnu', chemin: inconnu, cle: obj.cle }
  const manquant = p?.path.length === 1 && !(String(p.path[0]) in obj.champs)
  return { code: manquant ? 'champ_obligatoire_manquant' : 'valeur_invalide', chemin: (p?.path ?? []).join('.'), cle: obj.cle }
}

/** Références des champs et des liens : internes (`#oN`, du bon type, jamais à soi-même) ou existantes, visibles et du bon type. */
const erreurDeReferences = async (obj: ObjetPropose, parCle: ParCle, deps: DepsLecture): Promise<ErreurProposition | null> => {
  for (const r of referencesDe(obj)) {
    if (estRef(r.valeur)) {
      const cible = parCle.get(r.valeur.slice(1))
      if (cible === undefined || !r.types.includes(cible.type) || cible.cle === obj.cle) return { code: 'reference_invalide', chemin: r.chemin, cle: obj.cle }
      continue
    }
    const type = typeDepuisId(r.valeur)
    if (type === null || !r.types.includes(type)) return { code: 'cible_type_invalide', chemin: r.chemin, cle: obj.cle }
    if ((await lireVisible(deps, r.valeur)) === undefined) return { code: 'cible_inconnue', chemin: r.chemin, cle: obj.cle, detail: r.valeur }
  }
  return null
}

/** Liens supplémentaires : cible résolue, couple autorisé par le domaine, cible visible, attributs valides. */
const erreurDeLiens = async (obj: ObjetPropose, parCle: ParCle, deps: DepsLecture): Promise<ErreurProposition | null> => {
  for (const [i, l] of obj.liens.entries()) {
    const chemin = `liens.${String(i)}`
    const typeCible = estRef(l.cible) ? parCle.get(l.cible.slice(1))?.type : typeDepuisId(l.cible) ?? undefined
    if (typeCible === undefined) return { code: estRef(l.cible) ? 'reference_invalide' : 'cible_inconnue', chemin, cle: obj.cle }
    if (!lienGerable(obj.type, l.type, typeCible)) return { code: 'lien_couple_interdit', chemin, cle: obj.cle, detail: `${obj.type} ${l.type} ${typeCible}` }
    if (!estRef(l.cible) && (await lireVisible(deps, l.cible)) === undefined) return { code: 'cible_inconnue', chemin, cle: obj.cle, detail: l.cible }
    if (!Lien.safeParse({ type: l.type, cible: PLACEHOLDER[typeCible], ...l.attributs }).success) return { code: 'lien_attributs_invalides', chemin, cle: obj.cle }
  }
  return null
}

const niveauDuParent = async (obj: ObjetPropose, parCle: ParCle, deps: DepsLecture): Promise<string | undefined> => {
  const parent = obj.champs['parent']
  if (typeof parent !== 'string') return undefined
  if (estRef(parent)) return String(parCle.get(parent.slice(1))?.champs['niveau'])
  const r = await deps.depot.lire(parent)
  return r.ok && r.valeur.type === 'capacite' ? r.valeur.niveau : undefined
}

/** Arborescence des capacités : le niveau du parent doit convenir au niveau de la capacité. */
const erreurDeParent = async (obj: ObjetPropose, parCle: ParCle, deps: DepsLecture): Promise<ErreurProposition | null> => {
  if (obj.type !== 'capacite') return null
  const niveauParent = await niveauDuParent(obj, parCle, deps)
  const nv = NIVEAUX.find((n) => n === niveauParent)
  const e = erreurParent(NiveauCapacite.parse(obj.champs['niveau']), nv === undefined ? null : { id: CapId.parse('CAP-99'), niveau: nv, statut: 'active' })
  return e === null ? null : { code: 'parent_niveau', chemin: 'parent', cle: obj.cle }
}

/** Doublon probable parmi les objets **visibles** seulement : le titre d'un objet masqué ne se devine pas (RG-CRE-05). */
const doublonVisible = async (obj: ObjetPropose, deps: DepsLecture): Promise<string | undefined> => {
  const titre = typeof obj.champs['titre'] === 'string' ? obj.champs['titre'].trim().toLowerCase() : ''
  if (titre === '') return undefined
  for (const r of (await deps.index.rechercher(titre)).filter((x) => x.type === obj.type && x.titre.trim().toLowerCase() === titre)) {
    if ((await lireVisible(deps, r.id)) !== undefined) return r.id
  }
  return undefined
}

const avertissementsDe = async (obj: ObjetPropose, deps: DepsLecture): Promise<Avertissement[]> => {
  const doublon = await doublonVisible(obj, deps)
  return [...(doublon === undefined ? [] : [{ code: 'titre_existant', detail: doublon }]), ...(obj.type === 'enjeu' ? [{ code: 'objet_a_valider' }] : [])]
}

/** Premier refus d'un objet proposé, dans l'ordre : type créable, schéma, références, liens, parent. */
const erreurDeObjet = async (obj: ObjetPropose, parCle: ParCle, deps: DepsLecture): Promise<ErreurProposition | null> => {
  if (ACTION_CREATION[obj.type] === null) return { code: 'type_non_creable', cle: obj.cle, detail: obj.type }
  return erreurDeSchema(obj) ?? (await erreurDeReferences(obj, parCle, deps)) ?? (await erreurDeLiens(obj, parCle, deps)) ?? (await erreurDeParent(obj, parCle, deps))
}

/**
 * Valide une proposition **sans rien écrire** : champs en liste blanche et conformes au schéma, références existantes ou internes,
 * couples de liens du domaine, arborescence des capacités, absence de cycle. Une erreur est rendue au modèle, pas « réparée ».
 */
export const verifierProposition = async (objets: readonly ObjetPropose[], deps: DepsLecture): Promise<Verification> => {
  const parCle = new Map(objets.map((x) => [x.cle, x]))
  if (parCle.size !== objets.length) return { ok: false, erreur: { code: 'cle_en_double' } }
  const avertissements = new Map<string, Avertissement[]>()
  const titres = new Map<string, string>()
  for (const obj of objets) {
    const erreur = await erreurDeObjet(obj, parCle, deps)
    if (erreur !== null) return { ok: false, erreur }
    titres.set(obj.cle, typeof obj.champs['titre'] === 'string' ? obj.champs['titre'] : `${obj.type} ${obj.cle}`)
    const poses = await avertissementsDe(obj, deps)
    if (poses.length > 0) avertissements.set(obj.cle, poses)
  }
  // Cycle de références internes entre champs : refusé.
  if (ordreExecution(objets) === undefined) return { ok: false, erreur: { code: 'reference_circulaire' } }
  return { ok: true, avertissements, titres }
}

/** Ordre de création : tri topologique des références internes des champs (cible avant source), stable ; `undefined` si cycle. */
export const ordreExecution = (objets: readonly ObjetPropose[]): ObjetPropose[] | undefined => {
  const fait = new Set<string>()
  const ordre: ObjetPropose[] = []
  const dependances = (obj: ObjetPropose): string[] =>
    Object.keys(REFERENCES[obj.type]).flatMap((c) => valeurs(obj.champs[c]).filter(estRef).map((r) => r.slice(1)))
  let restant = [...objets]
  while (restant.length > 0) {
    const pret = restant.filter((x) => dependances(x).every((d) => fait.has(d)))
    if (pret.length === 0) return undefined
    for (const x of pret) {
      ordre.push(x)
      fait.add(x.cle)
    }
    restant = restant.filter((x) => !fait.has(x.cle))
  }
  return ordre
}

/** Remplace les références internes d'un objet par les ID créés. */
export const resoudre = (obj: ObjetPropose, ids: ReadonlyMap<string, string>): Valeurs => {
  const champs: Valeurs = { ...obj.champs }
  for (const champ of Object.keys(REFERENCES[obj.type])) {
    const v = champs[champ]
    if (Array.isArray(v)) champs[champ] = v.map((x) => (estRef(x) ? (ids.get(x.slice(1)) ?? x) : x))
    else if (estRef(v)) champs[champ] = ids.get(v.slice(1)) ?? v
  }
  return champs
}

/** Carte de synthèse : tout ce que le code montre à l'humain avant confirmation (jamais un texte du modèle hors des champs eux-mêmes). */
const texteDeChamp = (brut: ObjetPropose['champs'][string] | undefined): string => {
  if (Array.isArray(brut)) return brut.map((x) => (typeof x === 'string' ? x : `${x.regle} (${x.action})`)).join(', ')
  if (brut === null || brut === undefined) return ''
  return String(brut)
}

export const synthetiser = async (
  objets: readonly ObjetPropose[], v: Extract<Verification, { ok: true }>, entrees: { depot: DepotObjets; extensions?: DepsExtensions['extensions']; utilisateur: string; fondee: boolean; fichiersConnus: ReadonlySet<string> },
): Promise<SyntheseObjet[]> =>
  Promise.all(objets.map(async (obj) => {
    const decrit = decrireType(obj.type)
    const champs = decrit.filter((c) => obj.champs[c.nom] !== undefined || c.obligatoire).map((c) => {
      const brut = obj.champs[c.nom]
      return { nom: c.nom, valeur: texteDeChamp(brut), genre: c.genre, ...(c.choix === undefined ? {} : { choix: c.choix }), obligatoire: c.obligatoire }
    })
    const liensChamps = Object.keys(REFERENCES[obj.type]).flatMap((c) => valeurs(obj.champs[c]).map((cible) => ({ type: c, cible })))
    const tous = [...liensChamps, ...obj.liens.map((l) => ({ type: l.type, cible: l.cible }))]
    const liens = await Promise.all(tous.map(async (l) => {
      const titre = estRef(l.cible) ? (v.titres.get(l.cible.slice(1)) ?? null) : await deps_titre({ depot: entrees.depot, extensions: entrees.extensions }, l.cible)
      return { type: l.type, cible: l.cible, titre }
    }))
    const avertissements = [...(v.avertissements.get(obj.cle) ?? [])]
    if (entrees.fondee) avertissements.push({ code: 'fondee_sur_donnees' })
    for (const f of obj.fichiers) if (!entrees.fichiersConnus.has(f)) avertissements.push({ code: 'fichier_indisponible', detail: f })
    const defauts = [
      { nom: 'statut', valeur: obj.type === 'application' && obj.champs['statut'] === 'cible' ? 'cible' : STATUT_POSE[obj.type] },
      { nom: 'createur', valeur: entrees.utilisateur },
      { nom: 'identifiant', valeur: 'alloué à la création' },
      ...(obj.fichiers.length > 0 ? [{ nom: 'pieces_jointes', valeur: obj.fichiers.join(', ') }] : []),
    ]
    return { cle: obj.cle, type: obj.type, titre: v.titres.get(obj.cle) ?? obj.cle, champs, liens, defauts, avertissements }
  }))

const deps_titre = async (deps: DepsExtensions & { depot: DepotObjets }, id: string): Promise<string | null> => (await lireVisible(deps, id))?.titre ?? null
