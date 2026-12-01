import { mkdir, stat } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { DepotFichiers, migrer, type RapportMigration } from '@cadre/adaptateur-fichiers'
import { IndexSqlite } from '@cadre/adaptateur-sqlite'
import type { Horloge } from '@cadre/application'
import { TYPES_OBJET, type Objet } from '@cadre/domaine'

export type ArgumentsMigration = { readonly racine: string; readonly aBlanc: boolean; readonly index: string | null }
export type SortieMigration = { readonly info: (ligne: string) => void; readonly erreur: (ligne: string) => void }

const USAGE = 'Usage : pnpm migrer <répertoire-du-référentiel> [--a-blanc] [--index <fichier-sqlite>]'

/** Lit les arguments : le répertoire du référentiel, `--a-blanc`, `--index`. Tout autre argument est refusé. */
export const lireArguments = (argv: readonly string[], env: Readonly<Record<string, string | undefined>> = {}): ArgumentsMigration | { readonly erreur: string } => {
  let racine: string | null = null
  let aBlanc = false
  let index: string | null = null
  let i = 0
  while (i < argv.length) {
    const a = argv[i] ?? ''
    i += 1
    if (a === '--a-blanc') aBlanc = true
    else if (a === '--index') {
      const valeur = argv[i]
      i += 1
      if (valeur === undefined || valeur.startsWith('--')) return { erreur: 'index_manquant' }
      index = valeur
    } else if (a.startsWith('--')) return { erreur: 'option_inconnue' }
    else if (racine === null) racine = a
    else return { erreur: 'argument_en_trop' }
  }
  // Un chemin donné en argument est relatif au répertoire d'où l'on a lancé `pnpm` (`INIT_CWD`), pas à `packages/api` ; ceux de
  // l'environnement sont relatifs à `packages/api`, comme pour l'API.
  const depart = env['INIT_CWD'] ?? process.cwd()
  const dossier = racine === null ? env['CADRE_REFERENTIEL'] : resolve(depart, racine)
  if (dossier === undefined || dossier === '') return { erreur: 'racine_manquante' }
  return { racine: resolve(dossier), aBlanc, index: index === null ? (env['CADRE_INDEX'] ?? null) : resolve(depart, index) }
}

const LIBELLE_ACTION = { modifie: 'modifié', renomme: 'renommé', ignore: 'ignoré', erreur: 'erreur', a_saisir: 'à saisir' } as const

/** Une ligne par objet puis le résumé : ce que l'exploitant lit à l'écran (le même contenu est dans le journal JSON). */
export const afficherRapport = (rapport: RapportMigration, sortie: SortieMigration, indexReconstruit: number | null): void => {
  const mode = rapport.aBlanc ? ' (à blanc : rien n\'est écrit)' : ''
  sortie.info(`Migration du référentiel${mode}`)
  for (const e of rapport.entrees) {
    const detail = e.detail === '' ? '' : ` : ${e.detail}`
    sortie.info(`  ${e.etape} · ${e.id} · ${LIBELLE_ACTION[e.action]}${detail}`)
  }
  const r = rapport.resume
  sortie.info(`Résumé : ${String(r.modifie)} modifié(s), ${String(r.renomme)} renommé(s), ${String(r.ignore)} ignoré(s), ${String(r.erreur)} en erreur, ${String(r.a_saisir)} à saisir`)
  if (rapport.fichierJournal !== null) sortie.info(`Journal : ${rapport.fichierJournal}`)
  if (indexReconstruit !== null) sortie.info(`Index reconstruit : ${String(indexReconstruit)} objets`)
}

/**
 * Exécute la migration : vérifie le répertoire, migre (à blanc ou non), reconstruit l'index en fin de migration (jamais à blanc)
 * et affiche le rapport. Rend le code de sortie : 0 (les fichiers en erreur sont signalés, pas fatals), 1 pour un usage invalide.
 */
export const executerMigration = async (argv: readonly string[], horloge: Horloge, sortie: SortieMigration, env: Readonly<Record<string, string | undefined>> = {}): Promise<number> => {
  const args = lireArguments(argv, env)
  if ('erreur' in args) {
    sortie.erreur(`${args.erreur}. ${USAGE}`)
    return 1
  }
  const dossier = await stat(args.racine).catch(() => null)
  if (!dossier?.isDirectory()) {
    sortie.erreur(`racine_invalide : ${args.racine} n'est pas un répertoire. ${USAGE}`)
    return 1
  }
  const rapport = await migrer(args.racine, horloge, { aBlanc: args.aBlanc })
  let indexReconstruit: number | null = null
  if (!args.aBlanc && args.index !== null) {
    await mkdir(dirname(resolve(args.index)), { recursive: true })
    const index = new IndexSqlite({ base: resolve(args.index) })
    try {
      const depot = new DepotFichiers(args.racine, horloge)
      const objets: Objet[] = []
      for (const type of TYPES_OBJET) objets.push(...(await depot.lister(type)))
      await index.reconstruire(objets)
      indexReconstruit = objets.length
    } finally {
      index.fermer()
    }
  }
  afficherRapport(rapport, sortie, indexReconstruit)
  return 0
}
