import { err, ok, type Result } from '@cadre/domaine'
import type { DonneesAdr, DonneesPackRevue, ErreurRendu, RenduDocuments } from '@cadre/application'

export const ADAPTATEUR = 'rendu' as const

export type Fetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal },
) => Promise<{ status: number; ok: boolean; arrayBuffer(): Promise<ArrayBuffer> }>

export type OptionsRendu = {
  /** Racine du service, sur le réseau interne (ex. `http://rendu-python:8000`). */
  readonly url: string
  readonly langue?: string
  readonly client?: string
  readonly delaiMs?: number
  readonly tailleMax?: number
  readonly fetch?: Fetch
}

export const DELAI_DEFAUT_MS = 30_000
const TAILLE_MAX_DEFAUT = 50 * 1024 * 1024
const PPTX_SIGNATURE = [0x50, 0x4b] // « PK » : un pptx est une archive zip

const adr = (a: DonneesAdr) => ({
  id: a.id, titre: a.titre, statut: a.statut, decideur: a.decideur, initiative: a.initiative ?? null,
  contexte: a.contexte, options: a.options, decision: a.decision, consequences: a.consequences,
  regles_en_ecart: a.reglesEnEcart,
})

/** Client HTTP du service de rendu Python. Aucune erreur ne porte l'URL ni le corps. */
export class RenduDocumentsHttp implements RenduDocuments {
  readonly #o: Required<Omit<OptionsRendu, 'fetch'>> & { fetch: Fetch }

  constructor(options: OptionsRendu) {
    this.#o = {
      url: options.url.replace(/\/+$/, ''), langue: options.langue ?? 'fr', client: options.client ?? 'defaut',
      delaiMs: options.delaiMs ?? DELAI_DEFAUT_MS, tailleMax: options.tailleMax ?? TAILLE_MAX_DEFAUT,
      fetch: options.fetch ?? ((u, i) => fetch(u, i)),
    }
  }

  slideDecision(donnees: { adr: DonneesAdr }): Promise<Result<Uint8Array, ErreurRendu>> {
    return this.#poster('/rendu/slide-decision', { adr: adr(donnees.adr) })
  }

  packRevue(d: DonneesPackRevue): Promise<Result<Uint8Array, ErreurRendu>> {
    return this.#poster('/rendu/pack-revue', {
      revue: { id: d.revue.id, titre: d.revue.titre, instance: d.revue.instance, date: d.revue.date, duree_min: d.revue.dureeMin, membres: d.revue.membres },
      sujets: d.sujets.map((s) => ({
        ordre: s.ordre, id: s.id, type: s.type, titre: s.titre, duree_min: s.dureeMin ?? null, decideur: s.decideur ?? null, statut: s.statut ?? null,
      })),
      adrs: d.adrs.map(adr),
    })
  }

  async #poster(chemin: string, corps: object): Promise<Result<Uint8Array, ErreurRendu>> {
    let reponse
    try {
      reponse = await this.#o.fetch(`${this.#o.url}${chemin}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ langue: this.#o.langue, client: this.#o.client, ...corps }),
        signal: AbortSignal.timeout(this.#o.delaiMs),
      })
    } catch {
      return err({ code: 'rendu_indisponible' })
    }
    if (reponse.status === 502 || reponse.status === 503 || reponse.status === 504) return err({ code: 'rendu_indisponible' })
    if (!reponse.ok) return err({ code: 'rendu_refuse' })
    try {
      const octets = new Uint8Array(await reponse.arrayBuffer())
      if (octets.byteLength > this.#o.tailleMax || !PPTX_SIGNATURE.every((b, i) => octets[i] === b)) return err({ code: 'rendu_refuse' })
      return ok(octets)
    } catch {
      return err({ code: 'rendu_refuse' })
    }
  }
}
