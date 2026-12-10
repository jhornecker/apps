import { randomUUID } from 'node:crypto'
import { lstat, mkdir, readdir, readFile, rename, rmdir, writeFile } from 'node:fs/promises'
import { parse } from 'yaml'
import type { Horloge } from '@cadre/application'
import { DecisionId, CORRESPONDANCE_ECHELLE_WSJF, Enjeu, dependancesDeclarees, erreursDependances, IniId, InstanceId, porteFranchie, resoudreCible, validationDepuisStatut, type Initiative, type Nc } from '@cadre/domaine'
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
        if (aBlanc) entrees.push({ etape, id, action: 'modifie', detail: detailReecriture(brut) }, ...entreesAgitDeroge(etape, id, brutLiens(brut), await ncsDuDepot(depot)))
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
        entrees.push({ etape, id, action: 'modifie', detail: detailReecriture(brut) }, ...entreesAgitDeroge(etape, id, brutLiens(brut), await ncsDuDepot(depot)))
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


/** Fichier de décision d'un dossier : `DEC-001.md` ou `ADR-001.md`. */
const NOM_DECISION = /^((?:DEC|ADR)-\d{3,})\.md$/
const brutLiens = (brut: Record<string, unknown>): Record<string, unknown>[] =>
  (Array.isArray(brut['liens']) ? (brut['liens'] as unknown[]) : []).filter((l): l is Record<string, unknown> => l !== null && typeof l === 'object')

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
  appliquer: async ({ racine, depot, aBlanc, auteur }) => {
    const etape = 'sans_derogation'
    const dossier = sousRacine(racine, 'decisions')
    if (dossier === null) throw new Error('chemin_refuse')
    const entrees: EntreeJournal[] = []
    const ncs = await ncsDuDepot(depot)
    for (const nom of await noms(dossier)) {
      const id = NOM_DECISION.exec(nom)?.[1]
      if (id === undefined) continue
      const chemin = sousRacine(racine, 'decisions', nom)
      if (chemin === null || !(await lstat(chemin)).isFile()) {
        entrees.push({ etape, id, action: 'erreur', detail: 'lien_symbolique' })
        continue
      }
      const texte = await readFile(chemin, 'utf8')
      const brut = entete(texte)
      if (brut === null) {
        entrees.push({ etape, id, action: 'erreur', detail: 'en_tete_illisible' })
        continue
      }
      const liens = brutLiens(brut)
      const options = (brut['arbitrage'] as { options?: unknown } | null | undefined)?.options
      const optionAncienne = Array.isArray(options) && options.some((o: unknown) => o !== null && typeof o === 'object' && (o as Record<string, unknown>)['code'] === 'deroger')
      const derogation = brut['type_decision'] === 'derogation'
      const liensDeroge = liens.filter((l) => l['type'] === 'deroge')
      const agitDeroge = liens.filter((l) => l['type'] === 'agit_sur' && l['action'] === 'deroge')
      if (!optionAncienne && !derogation && liensDeroge.length === 0 && agitDeroge.length === 0) {
        // Déjà au modèle courant : rien à écrire, et pas d'entrée de journal (un référentiel migré ne bruite pas le journal).
        if (brut['type_decision'] !== 'adr' && liens.some((l) => l['type'] === 'accepte')) entrees.push({ etape, id, action: 'a_saisir', detail: 'accepte_hors_adr' })
        continue
      }
      // R2 : les initiatives d'abord (reprise sûre) ; seule une dérogation acceptée classait des alertes.
      if (derogation && brut['statut'] === 'acceptee') {
        for (const lien of liensDeroge) entrees.push(...(await requalifierDependances(depot, { etape, auteur, aBlanc, decision: id, source: String(lien['cible']), dependance: typeof lien['dependance'] === 'string' ? lien['dependance'] : null })))
      }
      const lu = analyser(texte)
      if (!lu.ok || lu.valeur.type !== 'decision') {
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
      if (optionAncienne) entrees.push({ etape, id, action: 'modifie', detail: 'option_deroger>assumer' })
      if (derogation) {
        entrees.push({ etape, id, action: 'modifie', detail: 'derogation>arbitrage' })
        if (brut['statut'] === 'brouillon' || brut['statut'] === 'soumise') entrees.push({ etape, id, action: 'a_saisir', detail: 'requalifier_si_accepte' })
      }
      entrees.push(...entreesAgitDeroge(etape, id, liens, ncs))
      const acceptees = liens.filter((l) => l['type'] === 'accepte')
      if (brut['type_decision'] !== 'adr' && acceptees.length > 0) entrees.push({ etape, id, action: 'a_saisir', detail: 'accepte_hors_adr' })
    }
    return entrees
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

/**
 * Enjeux en OKR (LLD enjeux-okr § 3). Sur l'en-tête brut : un enjeu sans `niveau` devient `operationnel`, sans lien `repond_a`
 * (« non rattaché ») ; son ancien `indicateur`, s'il existe, devient un résultat clé `KR-1` en mode `saisi` sans valeur ni cible
 * (`a_saisir` : `cible`), jamais un chiffre inventé. Idempotente : un enjeu qui porte déjà `niveau` est ignoré. À blanc, rien n'est écrit.
 */
export const etapeEnjeuxOkr: EtapeMigration = {
  code: 'enjeux_okr',
  appliquer: async ({ racine, depot, aBlanc, auteur }) => {
    const etape = 'enjeux_okr'
    const dossier = sousRacine(racine, 'enjeux')
    if (dossier === null) throw new Error('chemin_refuse')
    const entrees: EntreeJournal[] = []
    for (const nom of await noms(dossier)) {
      const id = NOM_ENJEU.exec(nom)?.[1]
      if (id === undefined) continue
      const chemin = sousRacine(racine, 'enjeux', nom)
      if (chemin === null || !(await lstat(chemin)).isFile()) {
        entrees.push({ etape, id, action: 'erreur', detail: 'lien_symbolique' })
        continue
      }
      const texte = await readFile(chemin, 'utf8')
      const brut = entete(texte)
      if (brut === null) {
        entrees.push({ etape, id, action: 'erreur', detail: 'en_tete_illisible' })
        continue
      }
      if ('niveau' in brut) {
        entrees.push({ etape, id, action: 'ignore', detail: 'deja_migre' })
        continue
      }
      const lu = analyser(texte)
      if (!lu.ok || lu.valeur.type !== 'enjeu') {
        entrees.push({ etape, id, action: 'erreur', detail: 'schema_invalide' })
        continue
      }
      const enjeu = lu.valeur
      const indicateur = enjeu.indicateur
      // ID libre (un fichier retouché à la main peut déjà porter `KR-1`) ; le libellé garde le texte de l'indicateur, tronqué à 120 caractères.
      const idKr = `KR-${enjeu.resultatsCles.reduce((m, r) => Math.max(m, Number(r.id.slice(3))), 0) + 1}`
      const tronque = indicateur !== null && indicateur.length > 120
      const candidat = {
        ...enjeu,
        niveau: 'operationnel' as const,
        indicateur: null,
        resultatsCles: indicateur === null
          ? enjeu.resultatsCles
          : [...enjeu.resultatsCles, { id: idKr, libelle: indicateur.slice(0, 120).trim(), mode: 'saisi' as const, unite: 'pourcentage' as const, depart: null, actuel: null, cible: null, echeance: null, calcul: null, misAJourLe: null }],
      }
      // Contrôlé avant toute écriture, et aussi à blanc : le journal à blanc annonce exactement ce que fera la migration réelle.
      const valide = Enjeu.safeParse(candidat)
      if (!valide.success) {
        entrees.push({ etape, id, action: 'erreur', detail: 'schema_invalide' })
        continue
      }
      const migre = valide.data
      if (!aBlanc) {
        const ecrit = await depot.ecrire(migre, auteur)
        if (!ecrit.ok) {
          entrees.push({ etape, id, action: 'erreur', detail: ecrit.erreur.code })
          continue
        }
      }
      entrees.push({ etape, id, action: 'modifie', detail: indicateur === null ? 'niveau:operationnel' : `niveau:operationnel indicateur>resultat_cle:${idKr}` })
      if (indicateur !== null) entrees.push({ etape, id, action: 'a_saisir', detail: 'cible' })
      if (tronque) entrees.push({ etape, id, action: 'a_saisir', detail: 'libelle' })
    }
    return entrees
  },
}

const NOM_EXERCICE = /^(EXE-\d{4})\.md$/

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
  appliquer: async ({ racine, depot, aBlanc, auteur }) => {
    const etape = 'capacite_equipes'
    const dossier = sousRacine(racine, 'exercices')
    if (dossier === null) throw new Error('chemin_refuse')
    const entrees: EntreeJournal[] = []
    const parametrage = new ParametragePortefeuillesFichiers(racine)
    const etat = await parametrage.lire()
    // Équipes connues (fichier, puis créations de ce passage) : le portefeuille de chacune et les codes pris.
    const equipes = etat.parametrage.equipes.map((e) => ({ code: e.code, portefeuille: e.portefeuille, personnes: e.personnes, active: e.active }))
    const connus = new Set(etat.parametrage.portefeuilles.map((p) => p.code))
    for (const nom of (await noms(dossier)).reverse()) {
      const id = NOM_EXERCICE.exec(nom)?.[1]
      if (id === undefined) continue
      const chemin = sousRacine(racine, 'exercices', nom)
      if (chemin === null || !(await lstat(chemin)).isFile()) {
        entrees.push({ etape, id, action: 'erreur', detail: 'lien_symbolique' })
        continue
      }
      const texte = await readFile(chemin, 'utf8')
      const brut = entete(texte)
      if (brut === null) {
        entrees.push({ etape, id, action: 'erreur', detail: 'en_tete_illisible' })
        continue
      }
      const lignes = (Array.isArray(brut['portefeuilles']) ? brut['portefeuilles'] : []).filter(
        (l): l is Record<string, unknown> => l !== null && typeof l === 'object' && 'capacite_etp' in l,
      )
      if (lignes.length === 0) {
        entrees.push({ etape, id, action: 'ignore', detail: 'deja_migre' })
        continue
      }
      if (etat.erreur !== null) {
        // Paramétrage illisible : on ne sait pas quelles équipes existent ; rien n'est touché.
        entrees.push({ etape, id, action: 'erreur', detail: 'parametrage_invalide' })
        continue
      }
      // La lecture tolérante (`format.ts`) ignore déjà l'ancienne clé : relire puis réécrire l'objet la retire du fichier.
      const lu = analyser(texte)
      if (!lu.ok || lu.valeur.type !== 'exercice') {
        entrees.push({ etape, id, action: 'erreur', detail: 'schema_invalide' })
        continue
      }
      let echec = false
      for (const ligne of lignes) {
        const portefeuille = typeof ligne['portefeuille'] === 'string' ? ligne['portefeuille'] : ''
        const valeur = ligne['capacite_etp']
        if (typeof valeur !== 'number' || !Number.isFinite(valeur) || valeur < 0) continue
        const siennes = equipes.filter((e) => e.portefeuille === portefeuille)
        if (siennes.length > 0) {
          const somme = siennes.filter((e) => e.active).reduce((t, e) => t + e.personnes, 0)
          entrees.push({ etape, id, action: 'ignore', detail: `capacite_etp_ignoree:${portefeuille} ecart:${String(Math.round((valeur - somme) * 100) / 100)}` })
          continue
        }
        if (!connus.has(portefeuille)) {
          entrees.push({ etape, id, action: 'a_saisir', detail: `capacite_etp_ignoree:${portefeuille} portefeuille_inconnu` })
          continue
        }
        let code = `${portefeuille}_defaut`
        for (let n = 2; equipes.some((e) => e.code === code); n++) code = `${portefeuille}_defaut_${String(n)}`
        const personnes = Math.min(10_000, Math.ceil(valeur))
        if (!aBlanc) {
          const ajoutee = await parametrage.ajouterEquipe({ code, libelle: 'Équipe par défaut', portefeuille, personnes, active: true }).catch(() => false)
          if (!ajoutee) {
            entrees.push({ etape, id, action: 'erreur', detail: `equipe_par_defaut:${code}` })
            echec = true
            continue
          }
        }
        equipes.push({ code, portefeuille, personnes, active: true })
        entrees.push({ etape, id, action: 'modifie', detail: `equipe_par_defaut:${code} personnes:${String(personnes)}` })
      }
      // Une équipe non créée : l'exercice garde sa valeur pour un nouveau passage.
      if (echec) continue
      if (!aBlanc) {
        const ecrit = await depot.ecrire(lu.valeur, auteur)
        if (!ecrit.ok) {
          entrees.push({ etape, id, action: 'erreur', detail: ecrit.erreur.code })
          continue
        }
      }
      entrees.push({ etape, id, action: 'modifie', detail: 'capacite_etp_retiree' })
    }
    return entrees
  },
}

/** Étapes dans l'ordre d'exécution. L4-E07 y a ajouté `decisions_et_instances`, L4-E10 `validation`, L4-E02 `dependances`, UX-E08 `valeur_sur_5`, la suppression des dérogations `sans_derogation`, les enjeux en OKR `enjeux_okr`, la capacité staffée par les équipes `capacite_equipes` (l'étape L4-E05 `priorisation` est retirée par UX-E12-L4 : un fichier qui porte `rang` est refusé, aucune migration). */
export const ETAPES_MIGRATION: readonly EtapeMigration[] = [etapeInitiatives, etapeDecisionsEtInstances, etapeValidation, etapeDependances, etapeValeurSur5, etapeSansDerogation, etapeEnjeuxOkr, etapeCapaciteEquipes]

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
