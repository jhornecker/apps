import { randomUUID } from 'node:crypto'
import { lstat, mkdir, readdir, readFile, rename, rmdir, writeFile } from 'node:fs/promises'
import { parse } from 'yaml'
import type { Horloge } from '@cadre/application'
import { Initiative, LotInitiative, statutLotImplicite, Decision, DecisionId, CORRESPONDANCE_ECHELLE_WSJF, MAX_RESULTATS_CLES, resultatsActifs, TypeInstance, Enjeu, dependancesDeclarees, erreursDependances, IniId, InstanceId, resoudreCible, tjmDesNiveaux, tjmInterne, validationDepuisStatut, type TjmDesNiveaux, type Nc, type Objet } from '@cadre/domaine'
import { cheminObjet, DOSSIER_PAR_TYPE, sousRacine } from './chemins.ts'
import { versCamelCase } from './casse.ts'
import { convertirCalendrierAncien } from './calendrier-ancien.ts'
import { DepotFichiers } from './depot-fichiers.ts'
import { analyser } from './format.ts'
import { ParametragePortefeuillesFichiers } from './parametrage-portefeuilles.ts'

/** Ce que la migration a fait d'un objet : codes neutres, jamais de contenu. */
export const ACTIONS_JOURNAL = ['modifie', 'renomme', 'ignore', 'erreur', 'a_saisir'] as const
export type ActionJournal = (typeof ACTIONS_JOURNAL)[number]
export type EntreeJournal = { readonly etape: string; readonly id: string; readonly action: ActionJournal; readonly detail: string }

export type ContexteMigration = { readonly racine: string; readonly depot: DepotFichiers; readonly aBlanc: boolean; readonly auteur: string; readonly horloge: Horloge }

/** Une étape de migration : idempotente, journalise chaque objet qu'elle regarde, n'écrit rien à blanc. */
export type EtapeMigration = { readonly code: string; readonly appliquer: (contexte: ContexteMigration) => Promise<readonly EntreeJournal[]> }

export type RapportMigration = {
  readonly version: 1
  readonly date: string
  readonly aBlanc: boolean
  readonly entrees: readonly EntreeJournal[]
  readonly resume: Readonly<Record<ActionJournal, number>>
  /** Chemin du journal écrit (nul à blanc). */
  readonly fichierJournal: string | null
}

const NOM_INITIATIVE = /^(INI-\d{3,})\.md$/
/** Clés ajoutées à l'initiative par le lot 4 : un fichier qui en manque une est réécrit une fois (valeurs par défaut). */
const CLES_LOT_4 = ['portefeuille', 'origine', 'date_souhaitee', 'lots', 'compteur_lots'] as const

const entete = (texte: string): Record<string, unknown> | null => {
  const normalise = texte.replaceAll('\r\n', '\n')
  if (!normalise.startsWith('---\n')) return null
  const fin = normalise.indexOf('\n---\n', 3)
  if (fin === -1) return null
  try {
    const brut: unknown = parse(normalise.slice(4, fin + 1), { schema: 'core' })
    return brut !== null && typeof brut === 'object' && !Array.isArray(brut) ? (brut as Record<string, unknown>) : null
  } catch {
    return null
  }
}

type Fichier = { readonly texte: string; readonly brut: Record<string, unknown> }
type Traitement = (id: string, fichier: Fichier, entrees: EntreeJournal[]) => Promise<void>

const erreur = (etape: string, id: string, detail: string): EntreeJournal => ({ etape, id, action: 'erreur', detail })

const dossierOuRefus = (racine: string, nom: string): string => {
  const dossier = sousRacine(racine, nom)
  if (dossier === null) throw new Error('chemin_refuse')
  return dossier
}

/** Lit le fichier d'un objet : son texte et son en-tête brut, ou le code d'erreur à journaliser (lien symbolique, en-tête illisible). */
const lireFichier = async (racine: string, dossier: string, nom: string): Promise<Fichier | string> => {
  const chemin = sousRacine(racine, dossier, nom)
  if (chemin === null || !(await lstat(chemin)).isFile()) return 'lien_symbolique'
  const texte = await readFile(chemin, 'utf8')
  const brut = entete(texte)
  return brut === null ? 'en_tete_illisible' : { texte, brut }
}

/** Passe en revue les fichiers `noms` d'un dossier : ceux dont `idDe` donne un ID sont lus puis confiés à `traiter` (les illisibles sont journalisés en erreur). */
const parcourir = async (
  etape: string,
  racine: string,
  dossier: string,
  noms: readonly string[],
  idDe: (nom: string) => string | undefined,
  traiter: Traitement,
): Promise<EntreeJournal[]> => {
  const entrees: EntreeJournal[] = []
  for (const nom of noms) {
    const id = idDe(nom)
    if (id === undefined) continue
    const fichier = await lireFichier(racine, dossier, nom)
    if (typeof fichier === 'string') entrees.push(erreur(etape, id, fichier))
    else await traiter(id, fichier, entrees)
  }
  return entrees
}

/** Réécrit l'objet par le dépôt (sauf à blanc) ; retourne le code d'erreur de l'écriture, `null` si tout va bien. */
const reecrire = async ({ depot, aBlanc, auteur }: ContexteMigration, objet: Objet): Promise<string | null> => {
  if (aBlanc) return null
  const ecrit = await depot.ecrire(objet, auteur)
  return ecrit.ok ? null : ecrit.erreur.code
}

const idInitiative = (nom: string): string | undefined => {
  const id = IniId.safeParse(NOM_INITIATIVE.exec(nom)?.[1])
  return id.success ? id.data : undefined
}

const detailInitiative = (objet: Objet, brut: Record<string, unknown>, manquantes: readonly string[]): string =>
  [
    ...('roadmaps' in brut ? [objet.type === 'initiative' && objet.origine !== null && !('origine' in brut) ? `roadmaps_vers_origine:${objet.origine}` : 'roadmaps_retire'] : []),
    ...(manquantes.length > 0 ? [`cles_ajoutees:${manquantes.join(',')}`] : []),
  ].join(' ')

const traiterInitiative = (ctx: ContexteMigration): Traitement => async (id, { texte, brut }, entrees) => {
  const etape = 'initiatives'
  const manquantes = CLES_LOT_4.filter((c) => !(c in brut))
  const lu = analyser(texte)
  if (!lu.ok) {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  if (lu.valeur.type === 'initiative' && lu.valeur.portefeuille === null) entrees.push({ etape, id, action: 'a_saisir', detail: 'portefeuille' })
  if (manquantes.length === 0 && !('roadmaps' in brut)) {
    entrees.push({ etape, id, action: 'ignore', detail: 'deja_migree' })
    return
  }
  const echec = await reecrire(ctx, lu.valeur)
  if (echec !== null) entrees.push(erreur(etape, id, echec))
  else entrees.push({ etape, id, action: 'modifie', detail: detailInitiative(lu.valeur, brut, manquantes) })
}

/**
 * L4-E01 : `roadmaps` → `origine`, et ajout des clés `portefeuille`, `date_souhaitee`, `lots`, `compteur_lots` aux initiatives.
 * Le portefeuille n'est jamais deviné : il est « à saisir ». La réécriture passe par le dépôt (atomique, historique, auteur `migration`).
 */
export const etapeInitiatives: EtapeMigration = {
  code: 'initiatives',
  appliquer: async (ctx) => {
    const dossier = dossierOuRefus(ctx.racine, 'initiatives')
    return parcourir('initiatives', ctx.racine, 'initiatives', await noms(dossier), idInitiative, traiterInitiative(ctx))
  },
}

const traiterCalendrier = (ctx: ContexteMigration): Traitement => async (id, { texte, brut }, entrees) => {
  const etape = 'calendrier_initiative'
  const conversion = convertirCalendrierAncien(versCamelCase(brut) as Record<string, unknown>)
  if (!conversion.aConvertir) {
    entrees.push({ etape, id, action: 'ignore', detail: 'deja_migree' })
    return
  }
  const lu = analyser(texte, true)
  if (!lu.ok || lu.valeur.type !== 'initiative') {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const echec = await reecrire(ctx, lu.valeur)
  if (echec !== null) entrees.push(erreur(etape, id, echec))
  else entrees.push(...conversion.notes.map((n) => ({ etape, id, action: n.action, detail: n.detail })))
}

/**
 * UX-E20-F06 et F07 (LLD fiche-initiative-serveur § 3) : `echeance` n'existe plus (la fin est calculée depuis le début et la durée), le coût de `valeur.cout` rejoint le
 * budget (sous-enveloppe par défaut, run), `taille`, `charge_jh` et `accompagnement_pct` de l'initiative sont retirés (calculés). Sur l'**en-tête brut** : la conversion est celle de la lecture
 * tolérante (`calendrier-ancien.ts`), l'écriture passe par le dépôt (atomique, historique, auteur `migration`). Journal : `modifie` (`echeance_vers_duree:N`, `echeance_vers_debut`,
 * `cout_vers_sous_enveloppe`, `cout_vers_run`, `echeance_retiree`, `cout_retire`), `ignore` (`echeance_redondante`, `cout_valeur_different`, `champ_calcule:…`), `a_saisir` (`calendrier`, `devise`).
 * Première étape de la liste : les autres réécrivent par la lecture tolérante, qui convertit déjà, mais c'est ici que le journal le dit. Idempotente : un fichier sans clé retirée est ignoré. À blanc, rien n'est écrit.
 */
export const etapeCalendrierInitiative: EtapeMigration = {
  code: 'calendrier_initiative',
  appliquer: async (ctx) => {
    const dossier = dossierOuRefus(ctx.racine, 'initiatives')
    return parcourir('calendrier_initiative', ctx.racine, 'initiatives', await noms(dossier), idInitiative, traiterCalendrier(ctx))
  },
}

const existe = (chemin: string): Promise<boolean> => lstat(chemin).then(() => true, () => false)

type DossierAMigrer = {
  readonly ancien: string
  readonly nouveau: string
  readonly type: 'decision' | 'instance'
  readonly typeAncien: 'adr' | 'revue'
  readonly id: (nom: string) => string | null
  readonly detail: string
}

const DOSSIERS_DECISIONS_ET_INSTANCES: readonly DossierAMigrer[] = [
  { ancien: 'adr', nouveau: DOSSIER_PAR_TYPE.decision, type: 'decision', typeAncien: 'adr', id: (n) => (DecisionId.safeParse(n.replace(/\.md$/, '')).success ? n.replace(/\.md$/, '') : null), detail: 'adr_vers_decision' },
  { ancien: 'revues', nouveau: DOSSIER_PAR_TYPE.instance, type: 'instance', typeAncien: 'revue', id: (n) => (InstanceId.safeParse(n.replace(/\.md$/, '')).success ? n.replace(/\.md$/, '') : null), detail: 'revue_vers_instance' },
]

const noms = async (dossier: string): Promise<string[]> =>
  (await readdir(dossier, { withFileTypes: true }).catch(() => [])).filter((e) => e.isFile() || e.isSymbolicLink()).map((e) => e.name).filter((n) => n.endsWith('.md')).sort((x, y) => Number(x > y) - Number(x < y))

/** Ce que la réécriture change dans l'en-tête d'un fichier du MVP, en codes neutres (jamais de contenu). */
const detailReecriture = (brut: Record<string, unknown>): string => {
  const parties = [`type:${String(brut['type'])}>${brut['type'] === 'adr' ? 'decision' : 'instance'}`]
  if (brut['type'] === 'adr' && typeof brut['statut'] === 'string') parties.push(`statut:${brut['statut']}`)
  if (brut['type'] === 'revue') parties.push('instance>organe')
  return parties.join(' ')
}

/** 1. Déplacement d'un fichier de l'ancien dossier vers le nouveau (à blanc : rien n'est déplacé, le journal dit ce que la réécriture ferait). */
const deplacerFichier = async (ctx: ContexteMigration, d: DossierAMigrer, nom: string, nouveau: string, entrees: EntreeJournal[]): Promise<void> => {
  const etape = 'decisions_et_instances'
  const id = d.id(nom)
  if (id === null) return
  const source = sousRacine(ctx.racine, d.ancien, nom)
  const cible = cheminObjet(ctx.racine, id)
  if (source === null || cible === null) {
    entrees.push(erreur(etape, id, 'chemin_refuse'))
    return
  }
  if (!(await lstat(source)).isFile()) {
    entrees.push(erreur(etape, id, 'lien_symbolique'))
    return
  }
  const texte = await readFile(source, 'utf8')
  const brut = entete(texte)
  const lu = analyser(texte)
  if (brut === null || !lu.ok || lu.valeur.type !== d.type) {
    entrees.push(erreur(etape, id, brut === null ? 'en_tete_illisible' : 'schema_invalide'))
    return
  }
  if (await existe(cible)) {
    entrees.push(erreur(etape, id, 'cible_existante'))
    return
  }
  if (!ctx.aBlanc) {
    await mkdir(nouveau, { recursive: true })
    await rename(source, cible)
  }
  entrees.push({ etape, id, action: 'renomme', detail: d.detail })
  // À blanc, le fichier n'est pas déplacé : on dit tout de suite ce que la réécriture ferait.
  if (ctx.aBlanc) entrees.push({ etape, id, action: 'modifie', detail: detailReecriture(brut) }, ...entreesAgitDeroge(etape, id, brutLiens(brut), await ncsDuDepot(ctx.depot)))
}

/** 2. Réécriture au nouveau format d'un fichier du nouveau dossier encore au format du MVP. */
const reecrireFichierMigre = async (ctx: ContexteMigration, d: DossierAMigrer, nom: string, entrees: EntreeJournal[]): Promise<void> => {
  const etape = 'decisions_et_instances'
  const id = d.id(nom)
  const chemin = sousRacine(ctx.racine, d.nouveau, nom)
  if (id === null || chemin === null || !(await lstat(chemin)).isFile()) return
  const texte = await readFile(chemin, 'utf8')
  const brut = entete(texte)
  if (brut?.['type'] !== d.typeAncien) return
  const lu = analyser(texte)
  if (!lu.ok) {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const echec = await reecrire(ctx, lu.valeur)
  if (echec !== null) {
    entrees.push(erreur(etape, id, echec))
    return
  }
  entrees.push({ etape, id, action: 'modifie', detail: detailReecriture(brut) }, ...entreesAgitDeroge(etape, id, brutLiens(brut), await ncsDuDepot(ctx.depot)))
}

/** 4. Corbeille : le dossier de l'ancien type rejoint celui du nouveau (contenu laissé tel quel, jamais écrasé). */
const migrerCorbeille = async (ctx: ContexteMigration, d: DossierAMigrer, entrees: EntreeJournal[]): Promise<void> => {
  const corbeilleAncienne = sousRacine(ctx.racine, '_corbeille', d.ancien)
  const corbeilleNouvelle = sousRacine(ctx.racine, '_corbeille', d.nouveau)
  if (corbeilleAncienne === null || corbeilleNouvelle === null || !(await existe(corbeilleAncienne))) return
  const libre = !(await existe(corbeilleNouvelle))
  if (libre && !ctx.aBlanc) await rename(corbeilleAncienne, corbeilleNouvelle)
  entrees.push({ etape: 'decisions_et_instances', id: `_corbeille/${d.ancien}`, action: libre ? 'renomme' : 'ignore', detail: libre ? 'dossier_corbeille' : 'cible_existante' })
}

const migrerDossier = async (ctx: ContexteMigration, d: DossierAMigrer, entrees: EntreeJournal[]): Promise<void> => {
  const ancien = sousRacine(ctx.racine, d.ancien)
  const nouveau = sousRacine(ctx.racine, d.nouveau)
  if (ancien === null || nouveau === null) throw new Error('chemin_refuse')
  for (const nom of await noms(ancien)) await deplacerFichier(ctx, d, nom, nouveau, entrees)
  for (const nom of await noms(nouveau)) await reecrireFichierMigre(ctx, d, nom, entrees)
  // 3. L'ancien dossier, devenu vide, disparaît (jamais s'il reste quelque chose).
  if (!ctx.aBlanc) await rmdir(ancien).catch(() => undefined)
  await migrerCorbeille(ctx, d, entrees)
}

/**
 * L4-E07 : `adr/` → `decisions/` et `revues/` → `instances/`. Les ID sont conservés (`ADR-NNN`, `REV-AAAA-NN`) ; chaque fichier est
 * **d'abord déplacé** (renommage atomique, rien n'est réécrit), puis **réécrit** au nouveau format par le dépôt (historique, auteur
 * `migration` : l'état d'avant reste dans l'historique). Un plantage entre les deux est repris au passage suivant : les fichiers du
 * nouveau dossier encore au format du MVP sont réécrits. Aucun fichier existant n'est écrasé ; l'ancien dossier vide est retiré.
 */
export const etapeDecisionsEtInstances: EtapeMigration = {
  code: 'decisions_et_instances',
  appliquer: async (ctx) => {
    const entrees: EntreeJournal[] = []
    for (const d of DOSSIERS_DECISIONS_ET_INSTANCES) await migrerDossier(ctx, d, entrees)
    return entrees
  },
}

/**
 * Dossiers d'avant le registre des décisions (`adr/`, `revues/`) qui contiennent encore des fichiers : ils ne sont plus lus, la
 * migration est requise. Sert à avertir au démarrage (jamais à bloquer).
 */
export const dossiersAMigrer = async (racine: string): Promise<readonly string[]> => {
  const restants: string[] = []
  for (const d of DOSSIERS_DECISIONS_ET_INSTANCES) {
    const dossier = sousRacine(racine, d.ancien)
    if (dossier !== null && (await noms(dossier)).length > 0) restants.push(d.ancien)
  }
  return restants
}

const idDecision = (nom: string): string | undefined => {
  const id = DecisionId.safeParse(nom.replace(/\.md$/, ''))
  return id.success ? id.data : undefined
}

/** Séance où la décision a été tranchée : la dernière entrée `issue` de sa trace qui nomme une séance (`revue`). */
const seanceTranchee = (brut: Record<string, unknown>): string | null => {
  const trace = Array.isArray(brut['trace']) ? (brut['trace'] as unknown[]) : []
  for (const e of trace.toReversed()) {
    const ev = objetOuNul(e)
    const revue = InstanceId.safeParse(ev?.['revue'])
    if (ev?.['nature'] === 'issue' && revue.success) return revue.data
  }
  return null
}

/** Personne qui préside la séance, lue sur l'**en-tête brut** de la séance : `responsable`, texte ou `{ annuaire }`. `null` : absente ou illisible. */
const responsableSeance = async (racine: string, seance: string): Promise<string | { annuaire: string } | null> => {
  const fichier = await lireFichier(racine, DOSSIER_PAR_TYPE.instance, `${seance}.md`)
  if (typeof fichier === 'string') return null
  const r = fichier.brut['responsable']
  if (typeof r === 'string' && r.trim() !== '') return r.trim()
  const annuaire = objetOuNul(r)?.['annuaire']
  return typeof annuaire === 'string' && annuaire.trim() !== '' ? { annuaire: annuaire.trim() } : null
}

const traiterDecideur = (ctx: ContexteMigration): Traitement => async (id, { texte, brut }, entrees) => {
  const etape = 'decideur_personne'
  const decideur = brut['decideur']
  // Un décideur déjà désigné (annuaire) ou un texte libre qui n'est pas un code d'instance : gardé tel quel, rien n'est journalisé.
  if (typeof decideur !== 'string' || !TypeInstance.safeParse(decideur).success) return
  const seance = seanceTranchee(brut)
  const responsable = seance === null ? null : await responsableSeance(ctx.racine, seance)
  const lu = analyser(texte)
  if (!lu.ok || lu.valeur.type !== 'decision') {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  // Pas de responsable connu : le décideur est « à désigner » (nul, LLD § 8.8) ; le journal le dit pour que la personne soit désignée à la main.
  const echec = await reecrire(ctx, { ...lu.valeur, decideur: responsable })
  if (echec !== null) entrees.push(erreur(etape, id, echec))
  else entrees.push({ etape, id, action: 'modifie', detail: responsable === null ? 'decideur_a_designer' : 'decideur_vers_responsable_seance' })
}

/**
 * UX-E21 (LLD revue-engagement § 8.9) : le décideur d'une décision est une **personne** (annuaire ou texte libre). Un décideur égal à un code d'instance (`comite_dsi`,
 * `comite_portefeuille`…) devient le responsable de la séance où la décision a été tranchée (trace) ; sans séance ou sans responsable, il devient nul (« à désigner » : écrit à `null`,
 * journalisé `decideur_a_designer`) ; tout autre texte est gardé comme texte libre. Idempotente : une décision dont le décideur n'est
 * plus un code d'instance est ignorée. À blanc, rien n'est écrit. Placée après `decisions_et_instances` (les décisions sont alors dans leur dossier).
 */
export const etapeDecideurPersonne: EtapeMigration = {
  code: 'decideur_personne',
  appliquer: async (ctx) => {
    const dossier = dossierOuRefus(ctx.racine, DOSSIER_PAR_TYPE.decision)
    return parcourir('decideur_personne', ctx.racine, DOSSIER_PAR_TYPE.decision, await noms(dossier), idDecision, traiterDecideur(ctx))
  },
}

/** Clés ajoutées à l'initiative par L4-E10 : un fichier qui en manque une est réécrit une fois. */
const CLES_VALIDATION = ['validation', 'complexite', 'complexite_proposee', 'complexite_valide_par'] as const

const traiterValidation = (ctx: ContexteMigration): Traitement => async (id, { texte, brut }, entrees) => {
  const etape = 'validation'
  const lu = analyser(texte)
  if (!lu.ok || lu.valeur.type !== 'initiative') {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const ini = lu.valeur
  const manquantes = CLES_VALIDATION.filter((c) => !(c in brut))
  if (manquantes.length === 0) {
    entrees.push({ etape, id, action: 'ignore', detail: 'deja_migree' })
    return
  }
  const echec = await reecrire(ctx, ini)
  if (echec !== null) entrees.push(erreur(etape, id, echec))
  else entrees.push({ etape, id, action: 'modifie', detail: `statut_vers_validation:${validationDepuisStatut(ini.statut)} cles_ajoutees:${manquantes.join(',')}` })
}

/**
 * L4-E10 : le statut d'instruction devient le **cycle de validation** (`idee`, `avant_projet`, `en_realisation`, `livree`,
 * `abandonnee`) et l'initiative reçoit sa complexité (non renseignée). Une initiative déjà avancée sans revue est une porte « non passée » (UX-E21, LLD § 2.6) : rien
 * n'est inventé, ni signalé. Le champ `portes` n'existe plus : un fichier qui le porte est refusé par le schéma (`schema_invalide`), sans conversion (Q6). Idempotente (un fichier qui a toutes ses clés est ignoré), jamais d'écrasement d'un cycle
 * déjà saisi, à blanc rien n'est écrit. Quand l'étape `initiatives` a déjà réécrit le fichier, la lecture tolérante a posé le cycle :
 * seul le signalement `a_saisir` reste à faire ici.
 */
export const etapeValidation: EtapeMigration = {
  code: 'validation',
  appliquer: async (ctx) => {
    const dossier = dossierOuRefus(ctx.racine, 'initiatives')
    return parcourir('validation', ctx.racine, 'initiatives', await noms(dossier), idInitiative, traiterValidation(ctx))
  },
}

/** Attributs d'un lien `depend_de` que L4-E02 écrit toujours : un fichier qui en manque un est réécrit une fois (valeurs par défaut rendues explicites). */
const CLES_DEPEND_DE = ['nature', 'criticite', 'justification', 'livrable_attendu'] as const

const dependDeIncomplets = (liens: unknown): boolean =>
  Array.isArray(liens) && liens.some((l: unknown) => typeof l === 'object' && l !== null && (l as Record<string, unknown>)['type'] === 'depend_de' && CLES_DEPEND_DE.some((c) => !(c in l)))

type DependanceLue = { readonly ini: Initiative; readonly incomplet: boolean }

const objetOuNul = (v: unknown): Record<string, unknown> | null => (v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : null)

const liensIncomplets = (brut: Record<string, unknown>): boolean => {
  const lots = Array.isArray(brut['lots']) ? (brut['lots'] as unknown[]) : []
  return dependDeIncomplets(brut['liens']) || lots.some((l) => dependDeIncomplets(objetOuNul(l)?.['liens']))
}

/** Phase 1 : lit chaque initiative (et note si ses liens `depend_de` sont incomplets). */
const lireDependances = (lues: DependanceLue[]): Traitement => (id, { texte, brut }, entrees) => {
  const lu = analyser(texte)
  if (!lu.ok || lu.valeur.type !== 'initiative') entrees.push(erreur('dependances', id, 'schema_invalide'))
  else lues.push({ ini: lu.valeur, incomplet: liensIncomplets(brut) })
  return Promise.resolve()
}

/** Phase 2 : signale auto-dépendance et cible introuvable, puis réécrit l'initiative dont les liens sont incomplets. */
const migrerDependance = async (
  ctx: ContexteMigration,
  { ini, incomplet }: DependanceLue,
  contexte: { readonly initiatives: readonly Initiative[]; readonly decisions: readonly { id: DecisionId; statut: string; titre: string }[]; readonly autoDependantes: ReadonlySet<string> },
  entrees: EntreeJournal[],
): Promise<void> => {
  const etape = 'dependances'
  if (contexte.autoDependantes.has(ini.id)) entrees.push({ etape, id: ini.id, action: 'a_saisir', detail: 'auto_dependance' })
  const introuvable = dependancesDeclarees([ini]).some((d) => resoudreCible(d.lien.cible, contexte.initiatives, contexte.decisions, d.lien.livrableAttendu).type === 'inconnue')
  if (introuvable) entrees.push({ etape, id: ini.id, action: 'a_saisir', detail: 'cible_introuvable' })
  if (!incomplet) {
    entrees.push({ etape, id: ini.id, action: 'ignore', detail: 'deja_migree' })
    return
  }
  const echec = await reecrire(ctx, ini)
  if (echec !== null) entrees.push(erreur(etape, ini.id, echec))
  else entrees.push({ etape, id: ini.id, action: 'modifie', detail: `attributs_depend_de:${CLES_DEPEND_DE.join(',')}` })
}

/**
 * L4-E02 : les liens `depend_de` (lots et initiatives) reçoivent leurs attributs explicites (nature `fin_debut`, criticité
 * `bloquante`… : les défauts d'un fichier d'avant deviennent visibles). Rien n'est supprimé ni corrigé : une auto-dépendance et une
 * cible introuvable sont signalées `a_saisir` (`auto_dependance`, `cible_introuvable`), et l'alerte `dependance_orpheline` les montre
 * à l'écran. Idempotente (un fichier dont tous les liens sont complets est ignoré), à blanc rien n'est écrit.
 */
export const etapeDependances: EtapeMigration = {
  code: 'dependances',
  appliquer: async (ctx) => {
    const dossier = dossierOuRefus(ctx.racine, 'initiatives')
    const lues: DependanceLue[] = []
    const entrees = await parcourir('dependances', ctx.racine, 'initiatives', await noms(dossier), idInitiative, lireDependances(lues))
    const initiatives = lues.map((l) => l.ini)
    const decisions = (await ctx.depot.lister('decision')).map((d) => ({ id: d.id as DecisionId, statut: 'acceptee', titre: '' }))
    const autoDependantes = new Set(initiatives.filter((i) => erreursDependances(initiatives, i.id).length > 0).map((i) => i.id as string))
    for (const lue of lues) await migrerDependance(ctx, lue, { initiatives, decisions, autoDependantes }, entrees)
    return entrees
  },
}

/** Clés YAML des trois notes du coût du retard, sur l'ancienne échelle 1, 2, 3, 5, 8 (la taille n'est pas touchée). */
const AXES_ANCIENNE_ECHELLE = ['valeur_metier', 'urgence', 'reduction_risque'] as const

/** Les notes `wsjf` de l'en-tête brut, `null` s'il n'y en a pas. */
const notesWsjf = (brut: Record<string, unknown>): Record<string, unknown> | null => {
  const wsjf = brut['wsjf']
  return wsjf === null || wsjf === undefined || typeof wsjf !== 'object' || Array.isArray(wsjf) ? null : (wsjf as Record<string, unknown>)
}

/** Les changements d'échelle des trois axes ; `horsEchelle` si une note n'a pas de correspondance. */
const changementsEchelle = (notes: Record<string, unknown>): { readonly changements: string[]; readonly horsEchelle: boolean } => {
  const changements: string[] = []
  let horsEchelle = false
  for (const axe of AXES_ANCIENNE_ECHELLE) {
    const avant = notes[axe]
    if (avant === null || avant === undefined) continue
    const apres = typeof avant === 'number' ? CORRESPONDANCE_ECHELLE_WSJF[avant] : undefined
    if (apres === undefined) horsEchelle = true
    else changements.push(`${axe}:${String(avant)}>${String(apres)}`)
  }
  return { changements, horsEchelle }
}

const traiterValeurSur5 = (ctx: ContexteMigration): Traitement => async (id, { texte, brut }, entrees) => {
  const etape = 'valeur_sur_5'
  const notes = notesWsjf(brut)
  if (notes === null) {
    entrees.push({ etape, id, action: 'ignore', detail: 'sans_wsjf' })
    return
  }
  if ('effet_levier' in notes) {
    entrees.push({ etape, id, action: 'ignore', detail: 'deja_migree' })
    return
  }
  const { changements, horsEchelle } = changementsEchelle(notes)
  if (horsEchelle) {
    entrees.push(erreur(etape, id, 'note_hors_echelle'))
    return
  }
  const lu = analyser(texte)
  if (!lu.ok || lu.valeur.type !== 'initiative') {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const echec = await reecrire(ctx, lu.valeur)
  if (echec !== null) entrees.push(erreur(etape, id, echec))
  else entrees.push({ etape, id, action: 'modifie', detail: [...changements, 'effet_levier:ajoute'].join(' ') })
}

/**
 * UX-E08-F01 (RG-VAL-08 à 10) : les notes valeur métier, urgence et réduction de risque passent de 1, 2, 3, 5, 8 à 1..5 (5 → 4, 8 → 5) et
 * `wsjf` reçoit `effet_levier: null`. La décision et le journal se font sur l'**en-tête brut** (un 8 n'est plus valide pour le schéma) ;
 * l'objet est lu par `analyser` (lecture tolérante de l'ancienne échelle) et écrit par le dépôt. Idempotente : un `wsjf` qui porte
 * `effet_levier` est déjà sur 5 et n'est jamais remappé. Une initiative sans `wsjf` n'est pas réécrite. À blanc, rien n'est écrit.
 */
export const etapeValeurSur5: EtapeMigration = {
  code: 'valeur_sur_5',
  appliquer: async (ctx) => {
    const dossier = dossierOuRefus(ctx.racine, 'initiatives')
    return parcourir('valeur_sur_5', ctx.racine, 'initiatives', await noms(dossier), idInitiative, traiterValeurSur5(ctx))
  },
}


/** Fichier de décision d'un dossier : `DEC-001.md` ou `ADR-001.md`. */
const NOM_DECISION = /^((?:DEC|ADR)-\d{3,})\.md$/
const brutLiens = (brut: Record<string, unknown>): Record<string, unknown>[] =>
  (Array.isArray(brut['liens']) ? (brut['liens'] as unknown[]) : []).filter((l): l is Record<string, unknown> => l !== null && typeof l === 'object')

type SignesDerogation = {
  readonly liens: readonly Record<string, unknown>[]
  readonly optionAncienne: boolean
  readonly derogation: boolean
  readonly liensDeroge: readonly Record<string, unknown>[]
  readonly agitDeroge: readonly Record<string, unknown>[]
}

/** Ce que l'en-tête brut d'une décision garde de l'ancien modèle (option `deroger`, type `derogation`, liens `deroge` et `agit_sur` `deroge`). */
const signesDerogation = (brut: Record<string, unknown>): SignesDerogation => {
  const liens = brutLiens(brut)
  const options = (brut['arbitrage'] as { options?: unknown } | null | undefined)?.options
  return {
    liens,
    optionAncienne: Array.isArray(options) && options.some((o: unknown) => objetOuNul(o)?.['code'] === 'deroger'),
    derogation: brut['type_decision'] === 'derogation',
    liensDeroge: liens.filter((l) => l['type'] === 'deroge'),
    agitDeroge: liens.filter((l) => l['type'] === 'agit_sur' && l['action'] === 'deroge'),
  }
}

const accepteHorsAdr = (brut: Record<string, unknown>, liens: readonly Record<string, unknown>[]): boolean =>
  brut['type_decision'] !== 'adr' && liens.some((l) => l['type'] === 'accepte')

/** Journal d'une décision réécrite, en codes neutres. */
const journalDecision = (id: string, brut: Record<string, unknown>, signes: SignesDerogation, ncs: readonly Nc[]): EntreeJournal[] => {
  const etape = 'sans_derogation'
  const entrees: EntreeJournal[] = []
  if (signes.optionAncienne) entrees.push({ etape, id, action: 'modifie', detail: 'option_deroger>assumer' })
  if (signes.derogation) {
    entrees.push({ etape, id, action: 'modifie', detail: 'derogation>arbitrage' })
    if (brut['statut'] === 'brouillon' || brut['statut'] === 'soumise') entrees.push({ etape, id, action: 'a_saisir', detail: 'requalifier_si_accepte' })
  }
  entrees.push(...entreesAgitDeroge(etape, id, signes.liens, ncs))
  if (accepteHorsAdr(brut, signes.liens)) entrees.push({ etape, id, action: 'a_saisir', detail: 'accepte_hors_adr' })
  return entrees
}

const traiterDecision = (ctx: ContexteMigration, ncs: readonly Nc[]): Traitement => async (id, { texte, brut }, entrees) => {
  const etape = 'sans_derogation'
  const signes = signesDerogation(brut)
  if (!signes.optionAncienne && !signes.derogation && signes.liensDeroge.length === 0 && signes.agitDeroge.length === 0) {
    // Déjà au modèle courant : rien à écrire, et pas d'entrée de journal (un référentiel migré ne bruite pas le journal).
    if (accepteHorsAdr(brut, signes.liens)) entrees.push({ etape, id, action: 'a_saisir', detail: 'accepte_hors_adr' })
    return
  }
  // R2 : les initiatives d'abord (reprise sûre) ; seule une dérogation acceptée classait des alertes.
  if (signes.derogation && brut['statut'] === 'acceptee') {
    for (const lien of signes.liensDeroge) entrees.push(...(await requalifierDependances(ctx.depot, { etape, auteur: ctx.auteur, aBlanc: ctx.aBlanc, decision: id, source: String(lien['cible']), dependance: typeof lien['dependance'] === 'string' ? lien['dependance'] : null })))
  }
  const lu = analyser(texte)
  if (!lu.ok || lu.valeur.type !== 'decision') {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const echec = await reecrire(ctx, lu.valeur)
  if (echec !== null) entrees.push(erreur(etape, id, echec))
  else entrees.push(...journalDecision(id, brut, signes, ncs))
}

/**
 * Suppression de la notion de dérogation. Pour chaque décision, sur l'**en-tête brut** (l'ancien contenu n'est plus valide pour le schéma) :
 * - R1 option d'arbitrage `deroger` → `assumer` ;
 * - R2 décision `derogation` acceptée : les dépendances bloquantes de sa source (la dépendance visée, ou toutes) passent `souhaitable`
 *   avec une justification posée par le code (« Écart assumé par <ID>. ») si elle est vide, **avant** R3 (reprise sûre après une panne) ;
 * - R3 type `derogation` → `arbitrage` (le lien `deroge` devient `decide_pour` vers l'initiative de la source) ; `a_saisir`
 *   `requalifier_si_accepte` si la décision n'est ni acceptée ni refusée ;
 * - R4 `agit_sur { action: deroge }` retiré quand l'ADR accepte déjà une NC qui viole cette règle (doublon) ;
 * - R5 idem sans NC : retiré, rien n'est inventé, `a_saisir` `ecart_a_relier:<règle>` (+ la NC candidate si une seule convient) ;
 * - R6 lien `accepte` dans une décision qui n'est pas un ADR : laissé, `a_saisir` `accepte_hors_adr`.
 * Écriture par le dépôt (atomique, historique, auteur `migration`) ; la lecture tolérante (`format.ts`) fait la conversion. Idempotente :
 * un fichier qui ne porte plus `derogation`, `deroge` ni `deroger` n'est ni écrit ni journalisé (sauf `a_saisir`). À blanc, rien n'est écrit. Journal : codes et ID seulement.
 */
export const etapeSansDerogation: EtapeMigration = {
  code: 'sans_derogation',
  appliquer: async (ctx) => {
    const dossier = dossierOuRefus(ctx.racine, 'decisions')
    const ncs = await ncsDuDepot(ctx.depot)
    return parcourir('sans_derogation', ctx.racine, 'decisions', await noms(dossier), (nom) => NOM_DECISION.exec(nom)?.[1], traiterDecision(ctx, ncs))
  },
}

/**
 * R4 et R5 : chaque `agit_sur { action: deroge }` d'un en-tête brut est retiré (`modifie`) ; sans NC acceptée par la décision qui viole
 * cette règle, rien n'est inventé et l'écart est à relier (`a_saisir`, avec la NC candidate si une seule convient). Aussi appelé par
 * `decisions_et_instances` pour un ADR du MVP, que la lecture tolérante réécrit déjà sans ce lien.
 */
const entreesAgitDeroge = (etape: string, id: string, liens: readonly Record<string, unknown>[], ncs: readonly Nc[]): EntreeJournal[] => {
  const entrees: EntreeJournal[] = []
  const acceptees = new Set(liens.filter((l) => l['type'] === 'accepte').map((l) => String(l['cible'])))
  const initiatives = new Set(liens.filter((x) => x['type'] === 'decide_pour').map((x) => String(x['cible'])))
  for (const l of liens.filter((x) => x['type'] === 'agit_sur' && x['action'] === 'deroge')) {
    const regle = String(l['cible'])
    entrees.push({ etape, id, action: 'modifie', detail: `agit_sur_deroge_retire:${regle}` })
    if (ncs.some((nc) => acceptees.has(nc.id) && nc.liens.some((x) => x.type === 'viole' && x.cible === regle))) continue
    const candidates = ncs.filter((nc) => nc.statut !== 'levee' && nc.liens.some((x) => x.type === 'viole' && x.cible === regle) && nc.liens.some((x) => x.type === 'concerne' && initiatives.has(x.cible)))
    entrees.push({ etape, id, action: 'a_saisir', detail: `ecart_a_relier:${regle}${candidates.length === 1 && candidates[0] !== undefined ? `:${candidates[0].id}` : ''}` })
  }
  return entrees
}

const ncsDuDepot = async (depot: DepotFichiers): Promise<readonly Nc[]> => (await depot.lister('nc')).flatMap((o) => (o.type === 'nc' ? [o] : []))

/** R2 : requalifie `souhaitable` les dépendances bloquantes de la source d'une dérogation acceptée (initiative ou lot), une écriture par initiative. */
const requalifierDependances = async (
  depot: DepotFichiers,
  p: { readonly etape: string; readonly auteur: string; readonly aBlanc: boolean; readonly decision: string; readonly source: string; readonly dependance: string | null },
): Promise<EntreeJournal[]> => {
  const iniId = IniId.safeParse(/^(INI-\d{3,})/.exec(p.source)?.[1])
  if (!iniId.success) return []
  const lue = await depot.lire(iniId.data)
  if (!lue.ok || lue.valeur.type !== 'initiative') return []
  const ini = lue.valeur
  const justification = `Écart assumé par ${p.decision}.`
  const entrees: EntreeJournal[] = []
  const vise = (cible: string): boolean => p.dependance === null || p.dependance === cible
  let change = false
  const requalifier = <L extends { readonly type: string; readonly cible: string; readonly criticite?: string; readonly justification?: string | null }>(l: L): L => {
    if (l.type !== 'depend_de' || !vise(l.cible)) return l
    if (l.criticite !== 'bloquante') {
      entrees.push({ etape: p.etape, id: ini.id, action: 'ignore', detail: 'deja_souhaitable' })
      return l
    }
    change = true
    entrees.push({ etape: p.etape, id: ini.id, action: 'modifie', detail: `dependance_requalifiee:${p.source}>${l.cible}` })
    return { ...l, criticite: 'souhaitable', justification: l.justification ?? justification }
  }
  const apres: Initiative = p.source === ini.id
    ? { ...ini, liens: ini.liens.map(requalifier) }
    : { ...ini, lots: ini.lots.map((lot) => (lot.id === p.source ? { ...lot, liens: lot.liens.map(requalifier) } : lot)) }
  if (change && !p.aBlanc) {
    const ecrit = await depot.ecrire(apres, p.auteur)
    if (!ecrit.ok) return [{ etape: p.etape, id: ini.id, action: 'erreur', detail: ecrit.erreur.code }]
  }
  return entrees
}

const NOM_ENJEU = /^(ENJ-\d{2,})\.md$/

/** L'enjeu migré (candidat) : niveau opérationnel, et l'ancien indicateur devenu résultat clé `idKr`. */
const candidatEnjeu = (enjeu: Extract<Objet, { type: 'enjeu' }>, idKr: string): unknown => {
  const indicateur = enjeu.indicateur
  return {
    ...enjeu,
    niveau: 'operationnel' as const,
    indicateur: null,
    resultatsCles: indicateur === null
      ? enjeu.resultatsCles
      : [...enjeu.resultatsCles, { id: idKr, libelle: indicateur.slice(0, 120).trim(), mode: 'saisi' as const, unite: 'pourcentage' as const, depart: null, actuel: null, cible: null, echeance: null, calcul: null, misAJourLe: null }],
  }
}

const traiterEnjeu = (ctx: ContexteMigration): Traitement => async (id, { texte, brut }, entrees) => {
  const etape = 'enjeux_okr'
  if ('niveau' in brut) {
    entrees.push({ etape, id, action: 'ignore', detail: 'deja_migre' })
    return
  }
  const lu = analyser(texte)
  if (!lu.ok || lu.valeur.type !== 'enjeu') {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const enjeu = lu.valeur
  const indicateur = enjeu.indicateur
  // ID libre (un fichier retouché à la main peut déjà porter `KR-1`) ; le libellé garde le texte de l'indicateur, tronqué à 120 caractères.
  const idKr = `KR-${enjeu.resultatsCles.reduce((m, r) => Math.max(m, Number(r.id.slice(3))), 0) + 1}`
  // Contrôlé avant toute écriture, et aussi à blanc : le journal à blanc annonce exactement ce que fera la migration réelle.
  const valide = Enjeu.safeParse(candidatEnjeu(enjeu, idKr))
  // RG-ENJ-04 : 5 résultats clés actifs au plus (UX-E42 : le schéma en garde davantage, dépréciés compris).
  if (!valide.success || resultatsActifs(valide.data).length > MAX_RESULTATS_CLES) {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const echec = await reecrire(ctx, valide.data)
  if (echec !== null) {
    entrees.push(erreur(etape, id, echec))
    return
  }
  entrees.push({ etape, id, action: 'modifie', detail: indicateur === null ? 'niveau:operationnel' : `niveau:operationnel indicateur>resultat_cle:${idKr}` })
  if (indicateur !== null) entrees.push({ etape, id, action: 'a_saisir', detail: 'cible' })
  if (indicateur !== null && indicateur.length > 120) entrees.push({ etape, id, action: 'a_saisir', detail: 'libelle' })
}

/**
 * Enjeux en OKR (LLD enjeux-okr § 3). Sur l'en-tête brut : un enjeu sans `niveau` devient `operationnel`, sans lien `repond_a`
 * (« non rattaché ») ; son ancien `indicateur`, s'il existe, devient un résultat clé `KR-1` en mode `saisi` sans valeur ni cible
 * (`a_saisir` : `cible`), jamais un chiffre inventé. Idempotente : un enjeu qui porte déjà `niveau` est ignoré. À blanc, rien n'est écrit.
 */
export const etapeEnjeuxOkr: EtapeMigration = {
  code: 'enjeux_okr',
  appliquer: async (ctx) => {
    const dossier = dossierOuRefus(ctx.racine, 'enjeux')
    return parcourir('enjeux_okr', ctx.racine, 'enjeux', await noms(dossier), (nom) => NOM_ENJEU.exec(nom)?.[1], traiterEnjeu(ctx))
  },
}

const traiterDepreciation = (ctx: ContexteMigration): Traitement => async (id, { texte, brut }, entrees) => {
  const etape = 'depreciation_enjeux'
  // Un fichier sans trace ancienne n'est ni écrit ni journalisé.
  if (brut['statut'] !== 'abandonne') return
  const lu = analyser(texte)
  if (!lu.ok || lu.valeur.type !== 'enjeu') {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const echec = await reecrire(ctx, lu.valeur)
  if (echec !== null) {
    entrees.push(erreur(etape, id, echec))
    return
  }
  entrees.push({ etape, id, action: 'modifie', detail: 'abandonne>deprecie' })
}

/**
 * UX-E42 (LLD depreciation § 4) : un enjeu `abandonne` devient `valide` et déprécié (date et auteur de sa dernière modification, motif fixe), ses
 * résultats clés actifs emportés. La conversion est celle de la lecture tolérante (`depreciationDepuisAbandon`). Idempotente, à blanc possible.
 */
export const etapeDepreciationEnjeux: EtapeMigration = {
  code: 'depreciation_enjeux',
  appliquer: async (ctx) => {
    const dossier = dossierOuRefus(ctx.racine, 'enjeux')
    return parcourir('depreciation_enjeux', ctx.racine, 'enjeux', await noms(dossier), (nom) => NOM_ENJEU.exec(nom)?.[1], traiterDepreciation(ctx))
  },
}

/** Un enjeu (en-tête brut, clés du fichier) qui tient encore sa dépréciation dans un champ à côté du statut (avant UX-E42-F06). */
const deprecieHorsStatut = (brut: Record<string, unknown>): boolean => {
  const porte = (o: unknown): boolean => o !== null && typeof o === 'object' && (o as Record<string, unknown>)['depreciation'] != null
  const krs = Array.isArray(brut['resultats_cles']) ? brut['resultats_cles'] : []
  return (porte(brut) && brut['statut'] !== 'deprecie') || krs.some((r) => porte(r) && (r as Record<string, unknown>)['statut'] !== 'deprecie')
}

const traiterDeprecieStatut = (ctx: ContexteMigration): Traitement => async (id, { texte, brut }, entrees) => {
  const etape = 'deprecie_statut'
  const kr = (r: unknown): boolean => r !== null && typeof r === 'object' && (r as Record<string, unknown>)['depreciation'] != null
  const portee = brut['depreciation'] != null || brut['statut'] === 'deprecie' || (Array.isArray(brut['resultats_cles']) && brut['resultats_cles'].some(kr))
  // Un fichier sans dépréciation n'est ni écrit ni journalisé.
  if (!portee) return
  if (!deprecieHorsStatut(brut)) {
    entrees.push({ etape, id, action: 'ignore', detail: 'deja_migre' })
    return
  }
  // La lecture tolérante (`deprecieEnStatut`) rend l'objet au modèle courant ; le contrôle du schéma (invariant compris) passe avant toute écriture, à blanc aussi.
  const lu = analyser(texte)
  if (!lu.ok || lu.valeur.type !== 'enjeu') {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const echec = await reecrire(ctx, lu.valeur)
  if (echec !== null) {
    entrees.push(erreur(etape, id, echec))
    return
  }
  entrees.push({ etape, id, action: 'modifie', detail: 'statut_deprecie' })
}

/**
 * UX-E42-F06 (LLD depreciation § 9.4) : « déprécié » devient un statut. Un enjeu dont la dépréciation est tenue à côté du statut est réécrit
 * `statut: deprecie` (`depreciation.avant` = l'ancien statut) ; un résultat clé déprécié, `statut: deprecie`. La conversion est celle de la lecture
 * tolérante. Idempotente (`ignore` / `deja_migre`), à blanc possible ; un fichier sans dépréciation n'est ni écrit ni journalisé.
 */
export const etapeDeprecieStatut: EtapeMigration = {
  code: 'deprecie_statut',
  appliquer: async (ctx) => {
    const dossier = dossierOuRefus(ctx.racine, 'enjeux')
    return parcourir('deprecie_statut', ctx.racine, 'enjeux', await noms(dossier), (nom) => NOM_ENJEU.exec(nom)?.[1], traiterDeprecieStatut(ctx))
  },
}

const NOM_EXERCICE = /^(EXE-\d{4})\.md$/

type EquipeSuivie = { code: string; portefeuille: string | null; personnes: number; active: boolean }
type EtatCapacite = {
  readonly parametrage: ParametragePortefeuillesFichiers
  readonly erreur: unknown
  /** Équipes connues (fichier, puis créations de ce passage) : le portefeuille de chacune et les codes pris. */
  readonly equipes: EquipeSuivie[]
  readonly connus: ReadonlySet<string>
}

/** Code libre de l'équipe par défaut d'un portefeuille : `<portefeuille>_defaut`, puis `_2`, `_3`… si pris. */
const codeEquipeParDefaut = (equipes: readonly EquipeSuivie[], portefeuille: string): string => {
  let code = `${portefeuille}_defaut`
  for (let n = 2; equipes.some((e) => e.code === code); n++) code = `${portefeuille}_defaut_${String(n)}`
  return code
}

/** Traite la capacité d'une ligne de portefeuille ; retourne `true` si l'équipe par défaut n'a pas pu être créée. */
const traiterLigneCapacite = async (ctx: ContexteMigration, cap: EtatCapacite, id: string, ligne: Record<string, unknown>, entrees: EntreeJournal[]): Promise<boolean> => {
  const etape = 'capacite_equipes'
  const portefeuille = typeof ligne['portefeuille'] === 'string' ? ligne['portefeuille'] : ''
  const valeur = ligne['capacite_etp']
  if (typeof valeur !== 'number' || !Number.isFinite(valeur) || valeur < 0) return false
  const siennes = cap.equipes.filter((e) => e.portefeuille === portefeuille)
  if (siennes.length > 0) {
    const somme = siennes.filter((e) => e.active).reduce((t, e) => t + e.personnes, 0)
    entrees.push({ etape, id, action: 'ignore', detail: `capacite_etp_ignoree:${portefeuille} ecart:${String(Math.round((valeur - somme) * 100) / 100)}` })
    return false
  }
  if (!cap.connus.has(portefeuille)) {
    entrees.push({ etape, id, action: 'a_saisir', detail: `capacite_etp_ignoree:${portefeuille} portefeuille_inconnu` })
    return false
  }
  const code = codeEquipeParDefaut(cap.equipes, portefeuille)
  const personnes = Math.min(10_000, Math.ceil(valeur))
  if (!ctx.aBlanc) {
    const ajoutee = await cap.parametrage.ajouterEquipe({ code, libelle: 'Équipe par défaut', portefeuille, personnes, active: true }).catch(() => false)
    if (!ajoutee) {
      entrees.push(erreur(etape, id, `equipe_par_defaut:${code}`))
      return true
    }
  }
  cap.equipes.push({ code, portefeuille, personnes, active: true })
  entrees.push({ etape, id, action: 'modifie', detail: `equipe_par_defaut:${code} personnes:${String(personnes)}` })
  return false
}

const traiterExercice = (ctx: ContexteMigration, cap: EtatCapacite): Traitement => async (id, { texte, brut }, entrees) => {
  const etape = 'capacite_equipes'
  const lignes = (Array.isArray(brut['portefeuilles']) ? brut['portefeuilles'] : []).filter(
    (l): l is Record<string, unknown> => l !== null && typeof l === 'object' && 'capacite_etp' in l,
  )
  if (lignes.length === 0) {
    entrees.push({ etape, id, action: 'ignore', detail: 'deja_migre' })
    return
  }
  if (cap.erreur !== null) {
    // Paramétrage illisible : on ne sait pas quelles équipes existent ; rien n'est touché.
    entrees.push(erreur(etape, id, 'parametrage_invalide'))
    return
  }
  // La lecture tolérante (`format.ts`) ignore déjà l'ancienne clé : relire puis réécrire l'objet la retire du fichier.
  const lu = analyser(texte)
  if (!lu.ok || lu.valeur.type !== 'exercice') {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  let echec = false
  for (const ligne of lignes) echec = (await traiterLigneCapacite(ctx, cap, id, ligne, entrees)) || echec
  // Une équipe non créée : l'exercice garde sa valeur pour un nouveau passage.
  if (echec) return
  const erreurEcriture = await reecrire(ctx, lu.valeur)
  if (erreurEcriture !== null) entrees.push(erreur(etape, id, erreurEcriture))
  else entrees.push({ etape, id, action: 'modifie', detail: 'capacite_etp_retiree' })
}

/**
 * Capacité staffée (LLD exercice-budgetaire § 3). La capacité en ETP ne se saisit plus par portefeuille dans l'exercice : elle se déduit des équipes
 * du Paramétrage. Pour chaque exercice dont une ligne de portefeuille porte `capacite_etp` : la clé est retirée ; si le portefeuille n'a aucune équipe,
 * une « Équipe par défaut » (`<portefeuille>_defaut`, `_2`… si pris) garde la capacité (personnes = ancienne valeur arrondie au supérieur, sans coût ni
 * période) ; sinon l'ancienne valeur est seulement journalisée. Les exercices sont lus du plus récent au plus ancien : c'est la valeur la plus récente
 * qui crée l'équipe. Idempotente : un exercice sans `capacite_etp` de portefeuille est ignoré. À blanc, rien n'est écrit, et le journal annonce les
 * mêmes créations (les équipes à créer sont suivies en mémoire).
 */
export const etapeCapaciteEquipes: EtapeMigration = {
  code: 'capacite_equipes',
  appliquer: async (ctx) => {
    const dossier = dossierOuRefus(ctx.racine, 'exercices')
    const parametrage = new ParametragePortefeuillesFichiers(ctx.racine)
    const etat = await parametrage.lire()
    const cap: EtatCapacite = {
      parametrage,
      erreur: etat.erreur,
      equipes: etat.parametrage.equipes.map((e) => ({ code: e.code, portefeuille: e.portefeuille, personnes: e.personnes, active: e.active })),
      connus: new Set(etat.parametrage.portefeuilles.map((p) => p.code)),
    }
    const idExercice = (nom: string): string | undefined => NOM_EXERCICE.exec(nom)?.[1]
    return parcourir('capacite_equipes', ctx.racine, 'exercices', (await noms(dossier)).reverse(), idExercice, traiterExercice(ctx, cap))
  },
}

// --- UX-E34 : TJM dans le Paramétrage (LLD tjm-parametrage § 9) ---

const ID_PARAMETRAGE_TJM = 'parametrage'
const TJM_PAR_DEFAUT = 700

/** Anciens TJ d'un exercice : `interne` (700 si la clé manque, l'ancien défaut) et le TJ par portefeuille (seuls les non nuls). */
type AnciensTj = { readonly interne: number; readonly portefeuilles: Readonly<Record<string, number>> }
type ExerciceTjm = { readonly id: string; readonly statut: string; readonly texte: string; readonly brut: Record<string, unknown> }

const estNombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

const lignesBrutes = (brut: Record<string, unknown>): Record<string, unknown>[] =>
  (Array.isArray(brut['portefeuilles']) ? brut['portefeuilles'] : []).filter((l): l is Record<string, unknown> => l !== null && typeof l === 'object' && !Array.isArray(l))

/** L'exercice porte encore `tj_interne` ou un `tj` de portefeuille (fichier non migré). */
const porteAnciensTj = (brut: Record<string, unknown>): boolean => 'tj_interne' in brut || lignesBrutes(brut).some((l) => 'tj' in l)

const anciensTjDesCles = (brut: Record<string, unknown>): AnciensTj => ({
  interne: estNombre(brut['tj_interne']) ? brut['tj_interne'] : TJM_PAR_DEFAUT,
  portefeuilles: Object.fromEntries(lignesBrutes(brut).flatMap((l) => (typeof l['portefeuille'] === 'string' && estNombre(l['tj']) ? [[l['portefeuille'], l['tj']]] : []))),
})

/** Anciens TJ d'un objet lu : ceux de la photo « conversion » qu'une autre réécriture de l'exercice a déjà posée (la lecture tolérante), sinon `null`. */
const anciensTjDeLaPhoto = (objet: Objet): AnciensTj | null => {
  if (objet.type !== 'exercice' || objet.tjmFige === null || objet.tjmFige.raison !== 'conversion') return null
  return {
    interne: objet.tjmFige.global.interne,
    portefeuilles: Object.fromEntries(Object.entries(objet.tjmFige.portefeuilles).flatMap(([code, s]) => (s.interne === null ? [] : [[code, s.interne]]))),
  }
}

type EtatTjm = {
  readonly parametrage: ParametragePortefeuillesFichiers
  readonly erreur: unknown
  /** Niveaux courants du Paramétrage, tenus à jour au fil des écritures (le journal à blanc annonce les mêmes conversions). */
  niveaux: TjmDesNiveaux
  readonly codesPortefeuilles: ReadonlySet<string>
  readonly externesPortefeuilles: ReadonlyMap<string, number | null>
  /** Couples (portefeuille, équipe) distincts des initiatives : une initiative sans portefeuille dont l'équipe est rattachée à un portefeuille se résout (Q2) au TJM de cet autre portefeuille. */
  readonly cibles: readonly { readonly portefeuille: string | null; readonly equipe: string | null }[]
}

/** Le Paramétrage porte-t-il déjà la clé `tjm` ? (Lu dans le fichier : le schéma la préremplit toujours.) */
const parametrageADejaTjm = async (racine: string): Promise<boolean> => {
  const chemin = sousRacine(racine, 'parametrage', 'portefeuilles.yaml')
  if (chemin === null) throw new Error('chemin_refuse')
  const texte = await readFile(chemin, 'utf8').catch(() => '')
  try {
    const brut: unknown = parse(texte, { schema: 'core' })
    return brut !== null && typeof brut === 'object' && !Array.isArray(brut) && 'tjm' in brut
  } catch {
    return false
  }
}

/** TJM interne de chaque portefeuille (exercice et Paramétrage) avant la conversion, et après d'après les niveaux courants. */
const resolutionsIdentiques = (anciens: AnciensTj, codes: readonly string[], cibles: EtatTjm['cibles'], niveaux: TjmDesNiveaux): boolean =>
  codes.every((code) => (anciens.portefeuilles[code] ?? anciens.interne) === tjmInterne(niveaux, { portefeuille: code }).valeur)
  // Initiatives : avant, le TJ de l'initiative était celui de son portefeuille (ou le global sans portefeuille) ; maintenant l'équipe compte (Q2).
  && cibles.every((c) => (c.portefeuille === null ? anciens.interne : (anciens.portefeuilles[c.portefeuille] ?? anciens.interne)) === tjmInterne(niveaux, c).valeur)

/** Couples (portefeuille, équipe) des initiatives du référentiel (en-têtes seulement ; un fichier illisible est ignoré ici, les autres étapes le journalisent). */
const ciblesDesInitiatives = async (racine: string): Promise<EtatTjm['cibles']> => {
  const dossier = dossierOuRefus(racine, 'initiatives')
  const vus = new Map<string, { portefeuille: string | null; equipe: string | null }>()
  for (const nom of await noms(dossier)) {
    const fichier = await lireFichier(racine, 'initiatives', nom)
    if (typeof fichier === 'string') continue
    const code = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)
    const cible = { portefeuille: code(fichier.brut['portefeuille']), equipe: code(fichier.brut['equipe']) }
    vus.set(`${cible.portefeuille ?? ''}|${cible.equipe ?? ''}`, cible)
  }
  return [...vus.values()]
}

const traiterExerciceTjm = async (ctx: ContexteMigration, etat: EtatTjm, exercice: ExerciceTjm, anciens: AnciensTj | null, entrees: EntreeJournal[]): Promise<void> => {
  const etape = 'tjm_parametrage'
  const { id, texte } = exercice
  if (anciens === null) {
    entrees.push({ etape, id, action: 'ignore', detail: 'deja_migre' })
    return
  }
  if (etat.erreur !== null) {
    entrees.push(erreur(etape, id, 'parametrage_invalide'))
    return
  }
  // La lecture tolérante (`format.ts`) pose déjà la photo « conversion » et ignore les anciennes clés : relire puis réécrire l'objet les retire du fichier.
  const lu = analyser(texte)
  if (!lu.ok || lu.valeur.type !== 'exercice') {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const objet = lu.valeur
  const codes = [...new Set([...objet.portefeuilles.map((p) => p.portefeuille), ...etat.codesPortefeuilles])]
  const herite = objet.statut === 'ouvert' && resolutionsIdentiques(anciens, codes, etat.cibles, etat.niveaux)
  const echec = await reecrire(ctx, herite ? { ...objet, tjmFige: null } : objet)
  if (echec !== null) {
    entrees.push(erreur(etape, id, echec))
    return
  }
  if (objet.statut === 'clos') entrees.push({ etape, id, action: 'modifie', detail: 'tjm_fige' })
  else if (herite) entrees.push({ etape, id, action: 'modifie', detail: 'tjm_herite' })
  else entrees.push({ etape, id, action: 'a_saisir', detail: 'tjm_fige_ecart' })
}

/** Global et surcharges de portefeuille, tirés de l'exercice de référence ; écrits dans le Paramétrage (sauf à blanc). Retourne `false` si une écriture a échoué. */
const convertirParametrageTjm = async (ctx: ContexteMigration, etat: EtatTjm, reference: AnciensTj, ecrireGlobal: boolean, entrees: EntreeJournal[]): Promise<boolean> => {
  const etape = 'tjm_parametrage'
  if (ecrireGlobal) {
    const tjm = { interne: reference.interne, externe: null }
    try {
      if (!ctx.aBlanc) await etat.parametrage.definirTjmGlobal({ interne: tjm.interne })
    } catch {
      entrees.push(erreur(etape, ID_PARAMETRAGE_TJM, 'ecriture_parametrage'))
      return false
    }
    etat.niveaux = { ...etat.niveaux, global: tjm }
    entrees.push({ etape, id: ID_PARAMETRAGE_TJM, action: 'modifie', detail: 'tjm_global' })
    entrees.push({ etape, id: ID_PARAMETRAGE_TJM, action: 'a_saisir', detail: 'tjm_externe' })
  }
  for (const [code, valeur] of Object.entries(reference.portefeuilles).sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (!etat.codesPortefeuilles.has(code)) {
      entrees.push({ etape, id: ID_PARAMETRAGE_TJM, action: 'a_saisir', detail: `tjm_portefeuille:${code} portefeuille_inconnu` })
      continue
    }
    const actuelle = etat.niveaux.portefeuilles[code]
    if (actuelle?.interne === valeur) continue
    const externe = etat.externesPortefeuilles.get(code) ?? null
    try {
      if (!ctx.aBlanc && (await etat.parametrage.definirTjmPortefeuille(code, { interne: valeur })) === null) throw new Error('portefeuille_inconnu')
    } catch {
      entrees.push(erreur(etape, ID_PARAMETRAGE_TJM, `ecriture_parametrage:${code}`))
      return false
    }
    etat.niveaux = { ...etat.niveaux, portefeuilles: { ...etat.niveaux.portefeuilles, [code]: { interne: valeur, externe } } }
    entrees.push({ etape, id: ID_PARAMETRAGE_TJM, action: 'modifie', detail: `tjm_portefeuille:${code}` })
  }
  return true
}

/**
 * TJM dans le Paramétrage (LLD tjm-parametrage § 9). Le TJ interne de l'exercice et le TJ par portefeuille passent au Paramétrage : le global est le `tj_interne` de
 * l'exercice **ouvert le plus récent** (sinon le plus récent ; 700 sans exercice), les surcharges de portefeuille sont ses `tj` ; le TJM externe reste vide (`a_saisir`).
 * Chaque exercice qui porte encore les anciennes clés (du plus récent au plus ancien) les perd : un exercice clos garde une photo (`tjm_fige`, raison `conversion`) ; un
 * ouvert hérite si chaque portefeuille, et chaque initiative (portefeuille et équipe), se résout à la même valeur qu'avant, sinon il garde la photo (`a_saisir`, `tjm_fige_ecart`). Aucun TJM d'équipe n'est créé :
 * aucun chiffre affiché ne change. Idempotente ; Paramétrage illisible : rien n'est touché ; à blanc, rien n'est écrit et le journal annonce les mêmes conversions.
 */
export const etapeTjmParametrage: EtapeMigration = {
  code: 'tjm_parametrage',
  appliquer: async (ctx) => {
    const etape = 'tjm_parametrage'
    const dossier = dossierOuRefus(ctx.racine, 'exercices')
    const lus: ExerciceTjm[] = []
    const entrees: EntreeJournal[] = []
    for (const nom of (await noms(dossier)).reverse()) {
      const id = NOM_EXERCICE.exec(nom)?.[1]
      if (id === undefined) continue
      const fichier = await lireFichier(ctx.racine, 'exercices', nom)
      if (typeof fichier === 'string') entrees.push(erreur(etape, id, fichier))
      else lus.push({ id, statut: String(fichier.brut['statut']), texte: fichier.texte, brut: fichier.brut })
    }
    // Du plus récent au plus ancien (`noms` trie en ordre croissant, d'où le `reverse`).
    const objets = lus.map((e) => ({ e, lu: analyser(e.texte) }))
    const parametrage = new ParametragePortefeuillesFichiers(ctx.racine)
    const etatLu = await parametrage.lire()
    const aDejaTjm = await parametrageADejaTjm(ctx.racine)
    // Aucun exercice : rien à reprendre, le global reste au défaut du domaine (700) ; signalé seulement si un Paramétrage existe (un référentiel vide n'a rien à journaliser).
    if (objets.length === 0 && !aDejaTjm) return etatLu.source === 'fichier' ? [...entrees, { etape, id: ID_PARAMETRAGE_TJM, action: 'ignore', detail: 'tjm_defaut' }] : entrees
    // Anciens TJ d'un exercice : ses clés, ou (Paramétrage pas encore converti) la photo « conversion » posée par une autre réécriture de l'exercice.
    const anciensDe = (c: (typeof objets)[number]): AnciensTj | null => {
      if (porteAnciensTj(c.e.brut)) return anciensTjDesCles(c.e.brut)
      return aDejaTjm || !c.lu.ok ? null : anciensTjDeLaPhoto(c.lu.valeur)
    }
    const candidats = objets.filter((c) => anciensDe(c) !== null)
    const etat: EtatTjm = {
      parametrage,
      erreur: etatLu.erreur,
      niveaux: tjmDesNiveaux(etatLu.parametrage),
      codesPortefeuilles: new Set(etatLu.parametrage.portefeuilles.map((p) => p.code)),
      externesPortefeuilles: new Map(etatLu.parametrage.portefeuilles.map((p) => [p.code, p.tjmExterne])),
      cibles: await ciblesDesInitiatives(ctx.racine),
    }
    // Référence : l'exercice ouvert le plus récent, sinon le plus récent. Le Paramétrage n'est converti que s'il ne l'est pas déjà, ou si la référence porte encore ses clés.
    const reference = candidats.find((c) => c.e.statut === 'ouvert') ?? candidats[0]
    const anciensReference = reference === undefined ? null : anciensDe(reference)
    if (etat.erreur === null && reference !== undefined && anciensReference !== null && (!aDejaTjm || porteAnciensTj(reference.e.brut))) {
      if (!(await convertirParametrageTjm(ctx, etat, anciensReference, !aDejaTjm, entrees))) return entrees
    }
    for (const c of objets) {
      const anciens = anciensDe(c)
      // Un exercice clos qui n'a plus que la photo n'a rien à convertir.
      const aMigrer = anciens !== null && (porteAnciensTj(c.e.brut) || c.e.statut === 'ouvert')
      await traiterExerciceTjm(ctx, etat, c.e, aMigrer ? anciens : null, entrees)
    }
    return entrees
  },
}

// --- UX-E29 : options structurées (LLD geste-decision-serveur § 6) ---

const VERBES_OPTION: Readonly<Record<string, string>> = { decaler: 'Décaler', avancer: 'Avancer', decouper: 'Découper', abandonner: 'Abandonner' }

/** Titre posé par le code d'une option d'arbitrage calculée (jamais un texte inventé : le verbe de l'option et l'initiative). */
const titreOptionCalcule = (code: string, initiative: string | null): string => (code === 'assumer' ? 'Assumer l\'écart' : `${VERBES_OPTION[code] ?? code} ${initiative ?? ''}`.trim())

const traiterOptionsDecision = (ctx: ContexteMigration): Traitement => async (id, { texte }, entrees) => {
  const etape = 'options_decision'
  const lu = analyser(texte)
  if (!lu.ok || lu.valeur.type !== 'decision') {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const d = lu.valeur
  const anciennes = d.arbitrage?.options ?? []
  // Rien à convertir (déjà migrée, ou pas un arbitrage proposé depuis une alerte) : aucune entrée de journal.
  if (anciennes.length === 0) return
  if (d.options.length > 0) {
    entrees.push({ etape, id, action: 'a_saisir', detail: 'options_en_double' })
    return
  }
  const options = anciennes.map((o, k) => ({
    id: `O${String(k + 1)}`, titre: titreOptionCalcule(o.code, o.initiative), resume: o.jours === null ? '' : `${String(o.jours)} jours à absorber`, recommandee: false, demande: null,
    effet: { code: o.code, initiative: o.initiative, jours: o.jours, trimestres: null }, accepte: '', origine: 'calcul' as const,
  }))
  const candidat = Decision.safeParse({ ...d, options, compteurOptions: options.length, arbitrage: d.arbitrage === null ? null : { ...d.arbitrage, options: [] } })
  if (!candidat.success) {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const echec = await reecrire(ctx, candidat.data)
  if (echec !== null) {
    entrees.push(erreur(etape, id, echec))
    return
  }
  entrees.push({ etape, id, action: 'modifie', detail: `options:${String(options.length)}` })
}

/** Les options d'un arbitrage proposé depuis une alerte passent de `arbitrage.options` à `options` structurées. Idempotente ; à blanc, rien n'est écrit. */
export const etapeOptionsDecision: EtapeMigration = {
  code: 'options_decision',
  appliquer: async (ctx) => {
    const dossier = dossierOuRefus(ctx.racine, 'decisions')
    return parcourir('options_decision', ctx.racine, 'decisions', await noms(dossier), (nom) => NOM_DECISION.exec(nom)?.[1], traiterOptionsDecision(ctx))
  },
}

// --- UX-E39 : demandes budgétaires (LLD demandes-budgetaires § 4) ---

const porteAncienneRallonge = (brut: Record<string, unknown>): boolean =>
  'rallonge' in brut || (Array.isArray(brut['options']) && (brut['options'] as unknown[]).some((o) => typeof o === 'object' && o !== null && (o as { effet?: { code?: unknown } | null }).effet?.code === 'rallonge'))

/** Exercice ouvert le plus récent, sinon rien : l'exercice d'une ancienne rallonge est celui qui était ouvert, jamais deviné autrement. */
const exerciceOuvertDeLaRacine = async (racine: string): Promise<string | null> => {
  const dossier = dossierOuRefus(racine, 'exercices')
  const ouverts: string[] = []
  for (const nom of await noms(dossier)) {
    const id = NOM_EXERCICE.exec(nom)?.[1]
    if (id === undefined) continue
    const fichier = await lireFichier(racine, 'exercices', nom)
    if (typeof fichier !== 'string' && fichier.brut['statut'] !== 'clos') ouverts.push(id)
  }
  return ouverts.toSorted().at(-1) ?? null
}

const traiterDemandesBudgetaires = (ctx: ContexteMigration, exercice: string | null): Traitement => async (id, { texte, brut }, entrees) => {
  const etape = 'demandes_budgetaires'
  // Rien à convertir (déjà migrée, ou pas une rallonge) : aucune entrée de journal.
  if (!porteAncienneRallonge(brut)) return
  const lu = analyser(texte)
  if (!lu.ok || lu.valeur.type !== 'decision') {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const d = lu.valeur
  const bloc = d.demandeBudgetaire
  const candidat = Decision.safeParse(bloc === null ? d : { ...d, demandeBudgetaire: { ...bloc, exercice } })
  if (!candidat.success) {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const echec = await reecrire(ctx, candidat.data)
  if (echec !== null) {
    entrees.push(erreur(etape, id, echec))
    return
  }
  entrees.push({ etape, id, action: 'modifie', detail: bloc === null ? 'effet_accorder' : `rallonge_vers_demande:${exercice ?? 'sans_exercice'}` })
  if (bloc !== null && exercice === null) entrees.push({ etape, id, action: 'a_saisir', detail: 'exercice' })
}

/** La rallonge (UX-E36) devient une demande budgétaire (UX-E39). Idempotente ; à blanc, rien n'est écrit. L'exercice posé est l'exercice ouvert (sinon « à saisir »). */
export const etapeDemandesBudgetaires: EtapeMigration = {
  code: 'demandes_budgetaires',
  appliquer: async (ctx) => {
    const dossier = dossierOuRefus(ctx.racine, 'decisions')
    return parcourir('demandes_budgetaires', ctx.racine, 'decisions', await noms(dossier), (nom) => NOM_DECISION.exec(nom)?.[1], traiterDemandesBudgetaires(ctx, await exerciceOuvertDeLaRacine(ctx.racine)))
  },
}

// --- UX-E40 : lot par défaut et budget rattaché aux lots (LLD planning-budget-lots § 4) ---

/** Montant réparti au prorata des poids, à l'euro, le reste sur le dernier : la somme est exacte. */
const repartirAuProrata = (montant: number, poids: readonly number[]): number[] => {
  const total = poids.reduce((a, b) => a + b, 0)
  let reste = montant
  return poids.map((p, k) => {
    const part = k === poids.length - 1 ? reste : Math.round((montant * p) / total)
    reste -= part
    return part
  })
}

/** Conversion pure d'une initiative : lot par défaut, ou répartition du budget non rattaché sur ses lots. `null` : rien à convertir. Partagée avec le générateur des seeds. */
export const convertirLotParDefaut = (i: Initiative): { readonly candidat: Initiative; readonly detail: string } | null => {
  const libres = i.sousEnveloppes.filter((s) => s.lot === undefined && s.rallonge === undefined)
  if (i.lots.length === 0) {
    const lot = LotInitiative.parse({ id: `${i.id}-L1`, titre: 'Réalisation', statut: statutLotImplicite(i.statut), dureeTrimestres: i.dureeTrimestres, parDefaut: true })
    const sousEnveloppes = i.sousEnveloppes.map((s) => (s.lot === undefined && s.rallonge === undefined ? { ...s, lot: lot.id } : s))
    return { candidat: { ...i, lots: [lot], compteurLots: Math.max(i.compteurLots, 1), sousEnveloppes }, detail: 'lot_par_defaut' }
  }
  if (libres.length === 0) return null
  const actifs = i.lots.filter((l) => l.statut !== 'abandonne')
  if (actifs.length === 0) return null
  const poids = actifs.map((l) => l.dureeTrimestres ?? 1)
  const reparties = libres.flatMap((s) => repartirAuProrata(s.montant, poids).map((montant, k) => ({ ...s, montant, lot: actifs[k]?.id })))
  const gardees = i.sousEnveloppes.filter((s) => !(s.lot === undefined && s.rallonge === undefined))
  return { candidat: { ...i, budgetReparti: true, sousEnveloppes: [...gardees, ...reparties.filter((s) => s.montant > 0)] as typeof i.sousEnveloppes }, detail: `budget_reparti:${String(actifs.length)}` }
}

const traiterLotParDefaut = (ctx: ContexteMigration): Traitement => async (id, { texte }, entrees) => {
  const etape = 'lot_par_defaut'
  const lu = analyser(texte)
  if (!lu.ok || lu.valeur.type !== 'initiative') {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const converti = convertirLotParDefaut(lu.valeur)
  if (converti === null) return
  const verifie = Initiative.safeParse(converti.candidat)
  if (!verifie.success) {
    entrees.push(erreur(etape, id, 'schema_invalide'))
    return
  }
  const echec = await reecrire(ctx, verifie.data)
  if (echec !== null) {
    entrees.push(erreur(etape, id, echec))
    return
  }
  entrees.push({ etape, id, action: 'modifie', detail: converti.detail })
}

/** Toute initiative a au moins un lot (« Réalisation » par défaut) ; le budget d'avant, non rattaché, se répartit sur les lots au prorata des durées. Idempotente ; à blanc, rien n'est écrit. */
export const etapeLotParDefaut: EtapeMigration = {
  code: 'lot_par_defaut',
  appliquer: async (ctx) => {
    const dossier = dossierOuRefus(ctx.racine, 'initiatives')
    return parcourir('lot_par_defaut', ctx.racine, 'initiatives', await noms(dossier), idInitiative, traiterLotParDefaut(ctx))
  },
}

/** Étapes dans l'ordre d'exécution. L4-E07 y a ajouté `decisions_et_instances`, L4-E10 `validation`, L4-E02 `dependances`, UX-E08 `valeur_sur_5`, la suppression des dérogations `sans_derogation`, les enjeux en OKR `enjeux_okr`, la dépréciation des enjeux `depreciation_enjeux` (UX-E42) puis, en fin de liste, « déprécié » en statut `deprecie_statut` (UX-E42-F06), la capacité staffée par les équipes `capacite_equipes`, le calendrier et le coût uniques de la fiche initiative `calendrier_initiative` (UX-E20, placée **en tête** pour journaliser avant les autres réécritures) (l'étape L4-E05 `priorisation` est retirée par UX-E12-L4 : un fichier qui porte `rang` est refusé, aucune migration). */
export const ETAPES_MIGRATION: readonly EtapeMigration[] = [etapeCalendrierInitiative, etapeInitiatives, etapeDecisionsEtInstances, etapeDecideurPersonne, etapeValidation, etapeDependances, etapeValeurSur5, etapeSansDerogation, etapeEnjeuxOkr, etapeDepreciationEnjeux, etapeCapaciteEquipes, etapeOptionsDecision, etapeTjmParametrage, etapeDemandesBudgetaires, etapeLotParDefaut, etapeDeprecieStatut]

const resumer = (entrees: readonly EntreeJournal[]): Record<ActionJournal, number> =>
  Object.fromEntries(ACTIONS_JOURNAL.map((a) => [a, entrees.filter((e) => e.action === a).length])) as Record<ActionJournal, number>

/** Écrit le journal dans `_migrations/` (atomique) : un nom par passage, jamais d'écrasement. */
const ecrireJournal = async (racine: string, rapport: Omit<RapportMigration, 'fichierJournal'>): Promise<string> => {
  const dossier = sousRacine(racine, '_migrations')
  if (dossier === null) throw new Error('chemin_refuse')
  await mkdir(dossier, { recursive: true })
  const base = rapport.date.replaceAll(/[:.]/g, '-').slice(0, 19)
  for (let n = 0; ; n++) {
    const suffixe = n === 0 ? '' : `-${String(n)}`
    const chemin = sousRacine(racine, '_migrations', `${base}${suffixe}.json`)
    if (chemin === null) throw new Error('chemin_refuse')
    if (await lstat(chemin).then(() => true, () => false)) continue
    const temporaire = `${chemin}.${randomUUID()}.tmp`
    await writeFile(temporaire, `${JSON.stringify({ ...rapport, fichierJournal: null }, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' })
    await rename(temporaire, chemin)
    return chemin
  }
}

export type OptionsMigration = {
  readonly aBlanc?: boolean
  readonly auteur?: string
  readonly etapes?: readonly EtapeMigration[]
}

/**
 * Migre un référentiel vers le modèle du lot 4, étape par étape. Idempotent. À blanc, rien n'est écrit (ni fichier, ni historique,
 * ni journal) : le rapport dit ce qui le serait. Un fichier en erreur est laissé intact et la migration continue.
 */
export const migrer = async (racine: string, horloge: Horloge, options: OptionsMigration = {}): Promise<RapportMigration> => {
  const aBlanc = options.aBlanc ?? false
  const depot = new DepotFichiers(racine, horloge)
  const entrees: EntreeJournal[] = []
  for (const etape of options.etapes ?? ETAPES_MIGRATION) {
    entrees.push(...(await etape.appliquer({ racine, depot, aBlanc, auteur: options.auteur ?? 'migration', horloge })))
  }
  const base = { version: 1 as const, date: horloge.maintenant(), aBlanc, entrees, resume: resumer(entrees) }
  const fichierJournal = aBlanc ? null : await ecrireJournal(racine, base)
  return { ...base, fichierJournal }
}
