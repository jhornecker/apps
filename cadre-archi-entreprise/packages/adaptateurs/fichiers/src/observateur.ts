import { basename } from 'node:path'
import chokidar, { type FSWatcher } from 'chokidar'
import { ObjetId, TYPES_OBJET } from '@cadre/domaine'
import type { Index } from '@cadre/application'
import type { DepotFichiers } from './depot-fichiers.ts'
import { DOSSIER_PAR_TYPE, sousRacine } from './chemins.ts'

export type AnomalieFichier = { readonly id: string; readonly detail: string }

export type OptionsObservateur = {
  readonly racine: string
  readonly depot: DepotFichiers
  readonly index: Index
  readonly surAnomalie?: (anomalie: AnomalieFichier) => void
  readonly surErreur?: (erreur: unknown) => void
  /** Délai de stabilité d'un fichier avant lecture (ms). */
  readonly stabiliteMs?: number
}

/** Prend en compte les fichiers modifiés hors application : index à jour, historique marqué, fichiers invalides signalés. */
export class ObservateurFichiers {
  readonly #options: OptionsObservateur
  readonly #anomalies = new Map<string, string>()
  #watcher: FSWatcher | null = null
  #demarrage: Promise<void> | null = null
  #file: Promise<void> = Promise.resolve()

  constructor(options: OptionsObservateur) {
    this.#options = options
  }

  /** Anomalies en cours (fichiers invalides), par ID. */
  anomalies(): readonly AnomalieFichier[] {
    return [...this.#anomalies].map(([id, detail]) => ({ id, detail }))
  }

  demarrer(): Promise<void> {
    this.#demarrage ??= this.#demarrer()
    return this.#demarrage
  }

  async #demarrer(): Promise<void> {
    const { racine, depot, stabiliteMs = 100 } = this.#options
    const dossiers = Object.values(DOSSIER_PAR_TYPE)
      .map((d) => sousRacine(racine, d))
      .filter((d): d is string => d !== null)
    const watcher = chokidar.watch(dossiers, {
      ignoreInitial: true,
      followSymlinks: false,
      ignored: (chemin) => basename(chemin).startsWith('.'),
      awaitWriteFinish: { stabilityThreshold: stabiliteMs, pollInterval: 25 },
    })
    const surFichier = (chemin: string) => {
      const id = this.#idDe(chemin)
      if (id !== null) this.#enfiler(() => this.#prendreEnCompte(id))
    }
    watcher.on('add', surFichier).on('change', surFichier)
    watcher.on('unlink', (chemin) => {
      const id = this.#idDe(chemin)
      if (id !== null) this.#enfiler(() => this.#retirer(id))
    })
    watcher.on('error', (e) => this.#options.surErreur?.(e))
    this.#watcher = watcher
    await new Promise<void>((resolu) => watcher.once('ready', () => resolu()))
    // Après `ready` : une modification survenue pendant le démarrage est vue par l'un ou l'autre, jamais perdue.
    for (const id of await depot.reconcilierTout()) this.#enfiler(() => this.#prendreEnCompte(id))
    for (const type of TYPES_OBJET) {
      const { anomalies } = await depot.listerAvecAnomalies(type)
      for (const a of anomalies) this.#signaler(a.id, a.detail)
    }
  }

  async arreter(): Promise<void> {
    await this.#demarrage?.catch(() => undefined)
    const watcher = this.#watcher
    this.#watcher = null
    this.#demarrage = null
    await watcher?.close()
    await this.#file
  }

  /** Résolu quand les événements reçus jusqu'ici sont traités (utile aux tests). */
  async attendre(): Promise<void> {
    await this.#file
  }

  #idDe(chemin: string): ObjetId | null {
    const nom = basename(chemin)
    if (!nom.endsWith('.md')) return null
    const id = ObjetId.safeParse(nom.slice(0, -3))
    return id.success ? id.data : null
  }

  #enfiler(tache: () => Promise<void>): void {
    this.#file = this.#file.then(tache).catch((e: unknown) => this.#options.surErreur?.(e))
  }

  async #prendreEnCompte(id: ObjetId): Promise<void> {
    const { depot, index } = this.#options
    await depot.enregistrerModificationExterne(id)
    const r = await depot.lire(id)
    if (r.ok) {
      this.#anomalies.delete(id)
      await index.indexer(r.valeur)
    } else if (r.erreur.code === 'objet_introuvable') {
      await this.#retirer(id)
    } else {
      const detail = r.erreur.code === 'fichier_invalide' ? r.erreur.detail : r.erreur.code
      await index.retirer(id)
      this.#signaler(id, detail)
    }
  }

  #signaler(id: string, detail: string): void {
    this.#anomalies.set(id, detail)
    this.#options.surAnomalie?.({ id, detail })
  }

  async #retirer(id: ObjetId): Promise<void> {
    this.#anomalies.delete(id)
    await this.#options.index.retirer(id)
  }
}

