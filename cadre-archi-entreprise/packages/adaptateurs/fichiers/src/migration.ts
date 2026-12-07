import { randomUUID } from 'node:crypto'
import { lstat, mkdir, readdir, readFile, rename, rmdir, writeFile } from 'node:fs/promises'
import { parse } from 'yaml'
import type { Horloge } from '@cadre/application'
import { DecisionId, CORRESPONDANCE_ECHELLE_WSJF, dependancesDeclarees, erreursDependances, IniId, idScenarioReference, InstanceId, placementsSouhaites, porteFranchie, resoudreCible, Scenario, validationDepuisStatut, type Initiative, type InitiativeScenario } from '@cadre/domaine'
import { cheminObjet, DOSSIER_PAR_TYPE, sousRacine } from './chemins.ts'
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

/**
 * L4-E01 : `roadmaps` → `origine`, et ajout des clés `portefeuille`, `date_souhaitee`, `lots`, `compteur_lots` aux initiatives.
 * Le portefeuille n'est jamais deviné : il est « à saisir ». La réécriture passe par le dépôt (atomique, historique, auteur `migration`).
 */
export const etapeInitiatives: EtapeMigration = {
  code: 'initiatives',
  appliquer: async ({ racine, depot, aBlanc, auteur }) => {
    const dossier = sousRacine(racine, 'initiatives')
    if (dossier === null) throw new Error('chemin_refuse')
    const entrees: EntreeJournal[] = []
    const noms = (await readdir(dossier, { withFileTypes: true }).catch(() => [])).filter((e) => e.isFile() || e.isSymbolicLink()).map((e) => e.name).sort((x, y) => Number(x > y) - Number(x < y))
    for (const nom of noms) {
      const m = NOM_INITIATIVE.exec(nom)
      const id = IniId.safeParse(m?.[1])
      if (!id.success) continue
      const chemin = sousRacine(racine, 'initiatives', nom)
      if (chemin === null || !(await lstat(chemin)).isFile()) {
        entrees.push({ etape: 'initiatives', id: id.data, action: 'erreur', detail: 'lien_symbolique' })
        continue
      }
      const texte = await readFile(chemin, 'utf8')
      const brut = entete(texte)
      if (brut === null) {
        entrees.push({ etape: 'initiatives', id: id.data, action: 'erreur', detail: 'en_tete_illisible' })
        continue
      }
      const manquantes = CLES_LOT_4.filter((c) => !(c in brut))
      const aRoadmaps = 'roadmaps' in brut
      const lu = analyser(texte)
      if (!lu.ok) {
        entrees.push({ etape: 'initiatives', id: id.data, action: 'erreur', detail: 'schema_invalide' })
        continue
      }
      if (lu.valeur.type === 'initiative' && lu.valeur.portefeuille === null) entrees.push({ etape: 'initiatives', id: id.data, action: 'a_saisir', detail: 'portefeuille' })
      if (manquantes.length === 0 && !aRoadmaps) {
        entrees.push({ etape: 'initiatives', id: id.data, action: 'ignore', detail: 'deja_migree' })
        continue
      }
      const detail = [
        ...(aRoadmaps ? [lu.valeur.type === 'initiative' && lu.valeur.origine !== null && !('origine' in brut) ? `roadmaps_vers_origine:${lu.valeur.origine}` : 'roadmaps_retire'] : []),
        ...(manquantes.length > 0 ? [`cles_ajoutees:${manquantes.join(',')}`] : []),
      ].join(' ')
      if (!aBlanc) {
        const ecrit = await depot.ecrire(lu.valeur, auteur)
        if (!ecrit.ok) {
          entrees.push({ etape: 'initiatives', id: id.data, action: 'erreur', detail: ecrit.erreur.code })
          continue
        }
      }
      entrees.push({ etape: 'initiatives', id: id.data, action: 'modifie', detail })
    }
    return entrees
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

/**
 * L4-E07 : `adr/` → `decisions/` et `revues/` → `instances/`. Les ID sont conservés (`ADR-NNN`, `REV-AAAA-NN`) ; chaque fichier est
 * **d'abord déplacé** (renommage atomique, rien n'est réécrit), puis **réécrit** au nouveau format par le dépôt (historique, auteur
 * `migration` : l'état d'avant reste dans l'historique). Un plantage entre les deux est repris au passage suivant : les fichiers du
 * nouveau dossier encore au format du MVP sont réécrits. Aucun fichier existant n'est écrasé ; l'ancien dossier vide est retiré.
 */
export const etapeDecisionsEtInstances: EtapeMigration = {
  code: 'decisions_et_instances',
  appliquer: async ({ racine, depot, aBlanc, auteur }) => {
    const entrees: EntreeJournal[] = []
    const etape = 'decisions_et_instances'
    for (const d of DOSSIERS_DECISIONS_ET_INSTANCES) {
      const ancien = sousRacine(racine, d.ancien)
      const nouveau = sousRacine(racine, d.nouveau)
      if (ancien === null || nouveau === null) throw new Error('chemin_refuse')
      // 1. Déplacement des fichiers de l'ancien dossier.
      for (const nom of await noms(ancien)) {
        const id = d.id(nom)
        if (id === null) continue
        const source = sousRacine(racine, d.ancien, nom)
        const cible = cheminObjet(racine, id)
        if (source === null || cible === null) {
          entrees.push({ etape, id, action: 'erreur', detail: 'chemin_refuse' })
          continue
        }
        if (!(await lstat(source)).isFile()) {
          entrees.push({ etape, id, action: 'erreur', detail: 'lien_symbolique' })
          continue
        }
        const texte = await readFile(source, 'utf8')
        const brut = entete(texte)
        const lu = analyser(texte)
        if (brut === null || !lu.ok || lu.valeur.type !== d.type) {
          entrees.push({ etape, id, action: 'erreur', detail: brut === null ? 'en_tete_illisible' : 'schema_invalide' })
          continue
        }
        if (await existe(cible)) {
          entrees.push({ etape, id, action: 'erreur', detail: 'cible_existante' })
          continue
        }
        if (!aBlanc) {
          await mkdir(nouveau, { recursive: true })
          await rename(source, cible)
        }
        entrees.push({ etape, id, action: 'renomme', detail: d.detail })
        // À blanc, le fichier n'est pas déplacé : on dit tout de suite ce que la réécriture ferait.
        if (aBlanc) entrees.push({ etape, id, action: 'modifie', detail: detailReecriture(brut) })
      }
      // 2. Réécriture au nouveau format des fichiers du nouveau dossier encore au format du MVP.
      for (const nom of await noms(nouveau)) {
        const id = d.id(nom)
        const chemin = sousRacine(racine, d.nouveau, nom)
        if (id === null || chemin === null || !(await lstat(chemin)).isFile()) continue
        const texte = await readFile(chemin, 'utf8')
        const brut = entete(texte)
        if (brut?.['type'] !== d.typeAncien) continue
        const lu = analyser(texte)
        if (!lu.ok) {
          entrees.push({ etape, id, action: 'erreur', detail: 'schema_invalide' })
          continue
        }
        if (!aBlanc) {
          const ecrit = await depot.ecrire(lu.valeur, auteur)
          if (!ecrit.ok) {
            entrees.push({ etape, id, action: 'erreur', detail: ecrit.erreur.code })
            continue
          }
        }
        entrees.push({ etape, id, action: 'modifie', detail: detailReecriture(brut) })
      }
      // 3. L'ancien dossier, devenu vide, disparaît (jamais s'il reste quelque chose).
      if (!aBlanc) await rmdir(ancien).catch(() => undefined)
      // 4. Corbeille : le dossier de l'ancien type rejoint celui du nouveau (contenu laissé tel quel, jamais écrasé).
      const corbeilleAncienne = sousRacine(racine, '_corbeille', d.ancien)
      const corbeilleNouvelle = sousRacine(racine, '_corbeille', d.nouveau)
      if (corbeilleAncienne !== null && corbeilleNouvelle !== null && (await existe(corbeilleAncienne))) {
        const libre = !(await existe(corbeilleNouvelle))
        if (libre && !aBlanc) await rename(corbeilleAncienne, corbeilleNouvelle)
        entrees.push({ etape, id: `_corbeille/${d.ancien}`, action: libre ? 'renomme' : 'ignore', detail: libre ? 'dossier_corbeille' : 'cible_existante' })
      }
    }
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

const versInitiativeScenario = (i: Initiative): InitiativeScenario => ({
  id: i.id, statut: i.statut, portefeuille: i.portefeuille, dateSouhaitee: i.dateSouhaitee, lots: i.lots.map((l) => ({ id: l.id, statut: l.statut, titre: l.titre })),
})

/**
 * L4-E08 : un scénario « référence » **élu** par portefeuille connu (portefeuille d'une initiative ou du paramétrage), `SCN-<CODE>-REF`.
 * Les seules périodes qui existaient avant les scénarios sont les dates souhaitées : chaque lot à placer est posé à la date souhaitée de
 * son initiative, pour un trimestre ; sans date, il reste au bac (`a_saisir`). Élu sans décision (`elu_par` nul) : c'est l'état de
 * départ du portefeuille, pas un arbitrage. Idempotente : un portefeuille qui a déjà un scénario élu, ou dont la référence existe,
 * est ignoré ; rien n'est jamais écrasé. À blanc, rien n'est écrit.
 */
export const etapeScenariosReference: EtapeMigration = {
  code: 'scenarios_reference',
  appliquer: async ({ racine, depot, aBlanc, auteur, horloge }) => {
    const etape = 'scenarios_reference'
    const entrees: EntreeJournal[] = []
    const initiatives = (await depot.lister('initiative')).filter((o): o is Initiative => o.type === 'initiative')
    const scenarios = (await depot.lister('scenario')).filter((o): o is Scenario => o.type === 'scenario')
    const parametre = (await new ParametragePortefeuillesFichiers(racine).lire()).parametrage.portefeuilles.map((p) => p.code)
    const codes = [...new Set([...parametre, ...initiatives.flatMap((i) => (i.portefeuille === null ? [] : [i.portefeuille]))])].sort((x, y) => Number(x > y) - Number(x < y))
    for (const code of codes) {
      const id = idScenarioReference(code)
      if (scenarios.some((s) => s.portefeuille === code && s.statut === 'elu')) {
        entrees.push({ etape, id, action: 'ignore', detail: 'deja_un_elu' })
        continue
      }
      if (scenarios.some((s) => s.id === id)) {
        entrees.push({ etape, id, action: 'ignore', detail: 'reference_existante' })
        continue
      }
      const vues = initiatives.map(versInitiativeScenario)
      const placements = placementsSouhaites(vues, code)
      const sansDate = initiatives.filter((i) => i.portefeuille === code && !placements.some((p) => p.lot === i.id || p.lot.startsWith(`${i.id}-L`)) && i.statut !== 'cloturee' && i.statut !== 'abandonnee')
      for (const i of sansDate) entrees.push({ etape, id: i.id, action: 'a_saisir', detail: 'date_souhaitee' })
      const aujourdhui = horloge.aujourdhui()
      const lu = Scenario.safeParse({
        id, type: 'scenario', statut: 'elu', portefeuille: code, titre: `Référence ${code}`, placements, eluPar: null, corps: '',
        creeLe: aujourdhui, creePar: auteur, modifieLe: aujourdhui, modifiePar: auteur,
      })
      if (!lu.success) {
        entrees.push({ etape, id, action: 'erreur', detail: 'schema_invalide' })
        continue
      }
      if (!aBlanc) {
        const ecrit = await depot.ecrire(lu.data, auteur)
        if (!ecrit.ok) {
          entrees.push({ etape, id, action: 'erreur', detail: ecrit.erreur.code })
          continue
        }
      }
      entrees.push({ etape, id, action: 'modifie', detail: `scenario_reference_cree placements:${String(placements.length)}` })
    }
    return entrees
  },
}

/** Clés ajoutées à l'initiative par L4-E10 : un fichier qui en manque une est réécrit une fois. */
const CLES_VALIDATION = ['validation', 'portes', 'complexite', 'complexite_proposee', 'complexite_valide_par'] as const

/**
 * L4-E10 : le statut d'instruction devient le **cycle de validation** (`idee`, `avant_projet`, `en_realisation`, `livree`,
 * `abandonnee`) et l'initiative reçoit ses portes A et B (vides) et sa complexité (non renseignée). Une initiative déjà avancée n'a
 * aucune décision de porte : rien n'est inventé, `a_saisir` (`portes_non_tracees`) le dit, et l'alerte `porte_non_tracee` le
 * signale à l'écran (jamais un refus). Idempotente (un fichier qui a toutes ses clés est ignoré), jamais d'écrasement d'un cycle
 * déjà saisi, à blanc rien n'est écrit. Quand l'étape `initiatives` a déjà réécrit le fichier, la lecture tolérante a posé le cycle :
 * seul le signalement `a_saisir` reste à faire ici.
 */
export const etapeValidation: EtapeMigration = {
  code: 'validation',
  appliquer: async ({ racine, depot, aBlanc, auteur }) => {
    const etape = 'validation'
    const dossier = sousRacine(racine, 'initiatives')
    if (dossier === null) throw new Error('chemin_refuse')
    const entrees: EntreeJournal[] = []
    const noms = (await readdir(dossier, { withFileTypes: true }).catch(() => [])).filter((e) => e.isFile() || e.isSymbolicLink()).map((e) => e.name).sort((x, y) => Number(x > y) - Number(x < y))
    for (const nom of noms) {
      const id = IniId.safeParse(NOM_INITIATIVE.exec(nom)?.[1])
      if (!id.success) continue
      const chemin = sousRacine(racine, 'initiatives', nom)
      if (chemin === null || !(await lstat(chemin)).isFile()) {
        entrees.push({ etape, id: id.data, action: 'erreur', detail: 'lien_symbolique' })
        continue
      }
      const texte = await readFile(chemin, 'utf8')
      const brut = entete(texte)
      const lu = analyser(texte)
      if (brut === null || !lu.ok || lu.valeur.type !== 'initiative') {
        entrees.push({ etape, id: id.data, action: 'erreur', detail: brut === null ? 'en_tete_illisible' : 'schema_invalide' })
        continue
      }
      const ini = lu.valeur
      const manquantes = CLES_VALIDATION.filter((c) => !(c in brut))
      const sansDecision = (ini.validation === 'avant_projet' && !porteFranchie(ini.portes.a)) || ((ini.validation === 'en_realisation' || ini.validation === 'livree') && !porteFranchie(ini.portes.b))
      if (sansDecision) entrees.push({ etape, id: id.data, action: 'a_saisir', detail: 'portes_non_tracees' })
      if (manquantes.length === 0) {
        entrees.push({ etape, id: id.data, action: 'ignore', detail: 'deja_migree' })
        continue
      }
      if (!aBlanc) {
        const ecrit = await depot.ecrire(ini, auteur)
        if (!ecrit.ok) {
          entrees.push({ etape, id: id.data, action: 'erreur', detail: ecrit.erreur.code })
          continue
        }
      }
      entrees.push({ etape, id: id.data, action: 'modifie', detail: `statut_vers_validation:${validationDepuisStatut(ini.statut)} cles_ajoutees:${manquantes.join(',')}` })
    }
    return entrees
  },
}

/** Attributs d'un lien `depend_de` que L4-E02 écrit toujours : un fichier qui en manque un est réécrit une fois (valeurs par défaut rendues explicites). */
const CLES_DEPEND_DE = ['nature', 'criticite', 'justification', 'livrable_attendu'] as const

const dependDeIncomplets = (liens: unknown): boolean =>
  Array.isArray(liens) && liens.some((l: unknown) => typeof l === 'object' && l !== null && (l as Record<string, unknown>)['type'] === 'depend_de' && CLES_DEPEND_DE.some((c) => !(c in l)))

/**
 * L4-E02 : les liens `depend_de` (lots et initiatives) reçoivent leurs attributs explicites (nature `fin_debut`, criticité
 * `bloquante`… : les défauts d'un fichier d'avant deviennent visibles). Rien n'est supprimé ni corrigé : une auto-dépendance et une
 * cible introuvable sont signalées `a_saisir` (`auto_dependance`, `cible_introuvable`), et l'alerte `dependance_orpheline` les montre
 * à l'écran. Idempotente (un fichier dont tous les liens sont complets est ignoré), à blanc rien n'est écrit.
 */
export const etapeDependances: EtapeMigration = {
  code: 'dependances',
  appliquer: async ({ racine, depot, aBlanc, auteur }) => {
    const etape = 'dependances'
    const dossier = sousRacine(racine, 'initiatives')
    if (dossier === null) throw new Error('chemin_refuse')
    const entrees: EntreeJournal[] = []
    const noms = (await readdir(dossier, { withFileTypes: true }).catch(() => [])).filter((e) => e.isFile() || e.isSymbolicLink()).map((e) => e.name).sort((x, y) => Number(x > y) - Number(x < y))
    const lues: { readonly ini: Initiative; readonly incomplet: boolean }[] = []
    for (const nom of noms) {
      const id = IniId.safeParse(NOM_INITIATIVE.exec(nom)?.[1])
      if (!id.success) continue
      const chemin = sousRacine(racine, 'initiatives', nom)
      if (chemin === null || !(await lstat(chemin)).isFile()) {
        entrees.push({ etape, id: id.data, action: 'erreur', detail: 'lien_symbolique' })
        continue
      }
      const texte = await readFile(chemin, 'utf8')
      const brut = entete(texte)
      const lu = analyser(texte)
      if (brut === null || !lu.ok || lu.valeur.type !== 'initiative') {
        entrees.push({ etape, id: id.data, action: 'erreur', detail: brut === null ? 'en_tete_illisible' : 'schema_invalide' })
        continue
      }
      const lots = Array.isArray(brut['lots']) ? (brut['lots'] as unknown[]) : []
      const incomplet = dependDeIncomplets(brut['liens']) || lots.some((l) => typeof l === 'object' && l !== null && dependDeIncomplets((l as Record<string, unknown>)['liens']))
      lues.push({ ini: lu.valeur, incomplet })
    }
    const initiatives = lues.map((l) => l.ini)
    const decisions = (await depot.lister('decision')).map((d) => ({ id: d.id as DecisionId, statut: 'acceptee', titre: '' }))
    const autoDependantes = new Set(initiatives.filter((i) => erreursDependances(initiatives, i.id).length > 0).map((i) => i.id as string))
    for (const { ini, incomplet } of lues) {
      if (autoDependantes.has(ini.id)) entrees.push({ etape, id: ini.id, action: 'a_saisir', detail: 'auto_dependance' })
      const introuvable = dependancesDeclarees([ini]).some((d) => resoudreCible(d.lien.cible, initiatives, decisions, d.lien.livrableAttendu).type === 'inconnue')
      if (introuvable) entrees.push({ etape, id: ini.id, action: 'a_saisir', detail: 'cible_introuvable' })
      if (!incomplet) {
        entrees.push({ etape, id: ini.id, action: 'ignore', detail: 'deja_migree' })
        continue
      }
      if (!aBlanc) {
        const ecrit = await depot.ecrire(ini, auteur)
        if (!ecrit.ok) {
          entrees.push({ etape, id: ini.id, action: 'erreur', detail: ecrit.erreur.code })
          continue
        }
      }
      entrees.push({ etape, id: ini.id, action: 'modifie', detail: `attributs_depend_de:${CLES_DEPEND_DE.join(',')}` })
    }
    return entrees
  },
}

/** Clés ajoutées à l'initiative par L4-E05 : un fichier qui en manque une est réécrit une fois. */
const CLES_PRIORISATION = ['priorite', 'rang', 'wsjf'] as const

/**
 * L4-E05 : l'initiative reçoit sa priorité (`p3` : un fichier d'avant n'invente aucune P1, donc aucune inflation du plafond), son rang
 * (nul) et ses notes WSJF (nulles), rendus explicites. Rien n'est supprimé ni corrigé : un rang jamais écrit par une décision n'est pas
 * inventé (une P1 sans rang est un état normal : « P1 non classée »), un rang porté par une non-P1 est signalé `a_saisir` (`rang_hors_p1`)
 * et l'écran d'arbitrage le montre. Idempotente (un fichier qui a toutes les clés est ignoré), jamais d'écrasement d'une priorité ou d'un rang
 * déjà saisis, à blanc rien n'est écrit.
 */
export const etapePriorisation: EtapeMigration = {
  code: 'priorisation',
  appliquer: async ({ racine, depot, aBlanc, auteur }) => {
    const etape = 'priorisation'
    const dossier = sousRacine(racine, 'initiatives')
    if (dossier === null) throw new Error('chemin_refuse')
    const entrees: EntreeJournal[] = []
    const noms = (await readdir(dossier, { withFileTypes: true }).catch(() => [])).filter((e) => e.isFile() || e.isSymbolicLink()).map((e) => e.name).sort((x, y) => Number(x > y) - Number(x < y))
    for (const nom of noms) {
      const id = IniId.safeParse(NOM_INITIATIVE.exec(nom)?.[1])
      if (!id.success) continue
      const chemin = sousRacine(racine, 'initiatives', nom)
      if (chemin === null || !(await lstat(chemin)).isFile()) {
        entrees.push({ etape, id: id.data, action: 'erreur', detail: 'lien_symbolique' })
        continue
      }
      const texte = await readFile(chemin, 'utf8')
      const brut = entete(texte)
      const lu = analyser(texte)
      if (brut === null || !lu.ok || lu.valeur.type !== 'initiative') {
        entrees.push({ etape, id: id.data, action: 'erreur', detail: brut === null ? 'en_tete_illisible' : 'schema_invalide' })
        continue
      }
      const ini = lu.valeur
      if (ini.priorite !== 'p1' && ini.rang !== null) entrees.push({ etape, id: id.data, action: 'a_saisir', detail: 'rang_hors_p1' })
      const manquantes = CLES_PRIORISATION.filter((c) => !(c in brut))
      if (manquantes.length === 0) {
        entrees.push({ etape, id: id.data, action: 'ignore', detail: 'deja_migree' })
        continue
      }
      if (!aBlanc) {
        const ecrit = await depot.ecrire(ini, auteur)
        if (!ecrit.ok) {
          entrees.push({ etape, id: id.data, action: 'erreur', detail: ecrit.erreur.code })
          continue
        }
      }
      entrees.push({ etape, id: id.data, action: 'modifie', detail: `priorite:${ini.priorite} cles_ajoutees:${manquantes.join(',')}` })
    }
    return entrees
  },
}

/** Clés YAML des trois notes du coût du retard, sur l'ancienne échelle 1, 2, 3, 5, 8 (la taille n'est pas touchée). */
const AXES_ANCIENNE_ECHELLE = ['valeur_metier', 'urgence', 'reduction_risque'] as const

/**
 * UX-E08-F01 (RG-VAL-08 à 10) : les notes valeur métier, urgence et réduction de risque passent de 1, 2, 3, 5, 8 à 1..5 (5 → 4, 8 → 5) et
 * `wsjf` reçoit `effet_levier: null`. La décision et le journal se font sur l'**en-tête brut** (un 8 n'est plus valide pour le schéma) ;
 * l'objet est lu par `analyser` (lecture tolérante de l'ancienne échelle) et écrit par le dépôt. Idempotente : un `wsjf` qui porte
 * `effet_levier` est déjà sur 5 et n'est jamais remappé. Une initiative sans `wsjf` n'est pas réécrite. À blanc, rien n'est écrit.
 */
export const etapeValeurSur5: EtapeMigration = {
  code: 'valeur_sur_5',
  appliquer: async ({ racine, depot, aBlanc, auteur }) => {
    const etape = 'valeur_sur_5'
    const dossier = sousRacine(racine, 'initiatives')
    if (dossier === null) throw new Error('chemin_refuse')
    const entrees: EntreeJournal[] = []
    const noms = (await readdir(dossier, { withFileTypes: true }).catch(() => [])).filter((e) => e.isFile() || e.isSymbolicLink()).map((e) => e.name).sort((x, y) => Number(x > y) - Number(x < y))
    for (const nom of noms) {
      const id = IniId.safeParse(NOM_INITIATIVE.exec(nom)?.[1])
      if (!id.success) continue
      const chemin = sousRacine(racine, 'initiatives', nom)
      if (chemin === null || !(await lstat(chemin)).isFile()) {
        entrees.push({ etape, id: id.data, action: 'erreur', detail: 'lien_symbolique' })
        continue
      }
      const texte = await readFile(chemin, 'utf8')
      const brut = entete(texte)
      if (brut === null) {
        entrees.push({ etape, id: id.data, action: 'erreur', detail: 'en_tete_illisible' })
        continue
      }
      const wsjf = brut['wsjf']
      if (wsjf === null || wsjf === undefined || typeof wsjf !== 'object' || Array.isArray(wsjf)) {
        entrees.push({ etape, id: id.data, action: 'ignore', detail: 'sans_wsjf' })
        continue
      }
      const notes = wsjf as Record<string, unknown>
      if ('effet_levier' in notes) {
        entrees.push({ etape, id: id.data, action: 'ignore', detail: 'deja_migree' })
        continue
      }
      const changements: string[] = []
      let horsEchelle = false
      for (const axe of AXES_ANCIENNE_ECHELLE) {
        const avant = notes[axe]
        if (avant === null || avant === undefined) continue
        const apres = typeof avant === 'number' ? CORRESPONDANCE_ECHELLE_WSJF[avant] : undefined
        if (apres === undefined) horsEchelle = true
        else changements.push(`${axe}:${String(avant)}>${String(apres)}`)
      }
      if (horsEchelle) {
        entrees.push({ etape, id: id.data, action: 'erreur', detail: 'note_hors_echelle' })
        continue
      }
      const lu = analyser(texte)
      if (!lu.ok || lu.valeur.type !== 'initiative') {
        entrees.push({ etape, id: id.data, action: 'erreur', detail: 'schema_invalide' })
        continue
      }
      if (!aBlanc) {
        const ecrit = await depot.ecrire(lu.valeur, auteur)
        if (!ecrit.ok) {
          entrees.push({ etape, id: id.data, action: 'erreur', detail: ecrit.erreur.code })
          continue
        }
      }
      entrees.push({ etape, id: id.data, action: 'modifie', detail: [...changements, 'effet_levier:ajoute'].join(' ') })
    }
    return entrees
  },
}

/** Étapes dans l'ordre d'exécution. L4-E07 y a ajouté `decisions_et_instances`, L4-E08 `scenarios_reference`, L4-E10 `validation`, L4-E02 `dependances`, L4-E05 `priorisation`, UX-E08 `valeur_sur_5`. */
export const ETAPES_MIGRATION: readonly EtapeMigration[] = [etapeInitiatives, etapeDecisionsEtInstances, etapeScenariosReference, etapeValidation, etapeDependances, etapePriorisation, etapeValeurSur5]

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
