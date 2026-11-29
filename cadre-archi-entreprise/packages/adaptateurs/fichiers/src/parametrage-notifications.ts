import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import type { PreferencesNotifications} from '@cadre/domaine';
import {
  EnvoisJournalises, PreferencesParUtilisateur, REGLAGES_PAR_DEFAUT, ReglagesNotifications, type DateIso as Jour,
} from '@cadre/domaine'
import type { JournalEnvois, ParametrageNotifications } from '@cadre/application'
import { sousRacine } from './chemins.ts'

type Schema<T> = { parse(valeur: unknown): T }
const Preferences = PreferencesParUtilisateur
const Envois = EnvoisJournalises
/** Un envoi plus vieux que cela ne peut plus être rejoué : la revue concernée est passée depuis longtemps. */
const CONSERVATION_JOURS = 400

const lireJson = async <T>(chemin: string, schema: Schema<T>, defaut: T): Promise<T> => {
  let brut: string
  try {
    brut = await readFile(chemin, 'utf8')
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return defaut
    throw e
  }
  // Un fichier illisible est une erreur, jamais un retour silencieux aux défauts (les réglages seraient perdus).
  return schema.parse(JSON.parse(brut))
}

const ecrireAtomique = async (chemin: string, valeur: unknown): Promise<void> => {
  const temporaire = `${chemin}.${randomUUID()}.tmp`
  await writeFile(temporaire, `${JSON.stringify(valeur, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' })
  await rename(temporaire, chemin)
}

/** Fichier JSON sous `parametrage/`, écritures sérialisées dans le processus et atomiques sur le disque. */
class FichierParametrage {
  readonly #racine: string
  readonly nom: string
  #file: Promise<unknown> = Promise.resolve()
  constructor(racine: string, nom: string) {
    this.#racine = racine
    this.nom = nom
  }
  chemin(): string {
    const c = sousRacine(this.#racine, 'parametrage', this.nom)
    if (c === null) throw new Error('chemin_refuse')
    return c
  }
  /** Lecture-modification-écriture exclusive. */
  modifier<T>(schema: Schema<T>, defaut: T, f: (courant: T) => T): Promise<void> {
    const tache = this.#file.then(async () => {
      const chemin = this.chemin()
      await mkdir(sousRacine(this.#racine, 'parametrage') ?? '', { recursive: true })
      await ecrireAtomique(chemin, f(await lireJson(chemin, schema, defaut)))
    })
    this.#file = tache.catch(() => undefined)
    return tache
  }
}

/** Réglages, choix des utilisateurs et journal d'envoi des notifications, dans `<racine>/parametrage/`. */
export class ParametrageNotificationsFichiers implements ParametrageNotifications, JournalEnvois {
  readonly #reglages: FichierParametrage
  readonly #preferences: FichierParametrage
  readonly #envois: FichierParametrage

  constructor(racine: string) {
    this.#reglages = new FichierParametrage(racine, 'notifications.json')
    this.#preferences = new FichierParametrage(racine, 'notifications-preferences.json')
    this.#envois = new FichierParametrage(racine, 'notifications-envois.json')
  }

  lireReglages(): Promise<ReglagesNotifications> {
    return lireJson(this.#reglages.chemin(), ReglagesNotifications, REGLAGES_PAR_DEFAUT)
  }
  ecrireReglages(reglages: ReglagesNotifications): Promise<void> {
    return this.#reglages.modifier(ReglagesNotifications, REGLAGES_PAR_DEFAUT, () => reglages)
  }
  lirePreferences(): Promise<Readonly<Record<string, PreferencesNotifications>>> {
    return lireJson(this.#preferences.chemin(), Preferences, {})
  }
  ecrirePreference(utilisateur: string, preferences: PreferencesNotifications): Promise<void> {
    return this.#preferences.modifier(Preferences, {}, (courant) => ({ ...courant, [utilisateur]: preferences }))
  }

  async dejaEnvoyees(cles: readonly string[]): Promise<ReadonlySet<string>> {
    const envois = await lireJson(this.#envois.chemin(), Envois, {})
    return new Set(cles.filter((c) => Object.hasOwn(envois, c)))
  }
  marquer(cles: readonly string[], jour: Jour): Promise<void> {
    const limite = new Date(Date.parse(jour) - CONSERVATION_JOURS * 86_400_000).toISOString().slice(0, 10)
    return this.#envois.modifier(Envois, {}, (courant) => {
      const garde = Object.fromEntries(Object.entries(courant).filter(([, date]) => date >= limite))
      for (const c of cles) garde[c] = jour
      return garde
    })
  }
}
