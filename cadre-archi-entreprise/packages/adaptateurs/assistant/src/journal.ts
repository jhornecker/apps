import { appendFile, mkdir } from 'node:fs/promises'
import { dirname } from 'node:path'
import type { JournalIa, TraceAppelIa } from '@cadre/application'

/** Trace JSONL (une ligne par appel), hors du référentiel. Ni contenu ni clé : la trace ne porte que des métadonnées. */
export class JournalIaFichier implements JournalIa {
  constructor(private readonly chemin: string) {}
  async tracer(trace: TraceAppelIa): Promise<void> {
    await mkdir(dirname(this.chemin), { recursive: true })
    await appendFile(this.chemin, `${JSON.stringify(trace)}\n`, { encoding: 'utf8', mode: 0o600 })
  }
}
