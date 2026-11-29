import { err, ok, type Result } from '@cadre/domaine'
import type { DonneesAdr, DonneesPackRevue, DonneesSchema, ErreurRendu, RenduDocuments } from '@cadre/application'

export const ADAPTATEUR = 'rendu' as const

export type Fetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal; redirect: 'error' },
) => Promise<{ status: number; ok: boolean; headers?: { get(nom: string): string | null }; arrayBuffer(): Promise<ArrayBuffer> }>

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

/**
 * Bornes du contrat du service (modeles.py) : le domaine n'en a pas, donc l'adaptateur coupe plutôt que de laisser
 * un ADR légitime mais long se heurter à un 422 opaque. Le texte complet reste dans la fiche.
 */
const TITRE_MAX = 300
const TEXTE_MAX = 20_000
const LISTE_MAX = 100
const REGLES_MAX = 50
const couper = (texte: string, max: number): string => (texte.length > max ? `${texte.slice(0, max - 1)}…` : texte)

const adr = (a: DonneesAdr) => ({
  id: a.id, titre: couper(a.titre, TITRE_MAX), statut: a.statut, decideur: couper(a.decideur, TITRE_MAX),
  initiative: a.initiative === undefined ? null : couper(a.initiative, TITRE_MAX),
  contexte: couper(a.contexte, TEXTE_MAX), options: couper(a.options, TEXTE_MAX), decision: couper(a.decision, TEXTE_MAX), consequences: couper(a.consequences, TEXTE_MAX),
  regles_en_ecart: a.reglesEnEcart.slice(0, REGLES_MAX).map((r) => ({ id: r.id, titre: couper(r.titre, TITRE_MAX) })),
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

  /** La disposition vient du domaine (bornes déjà respectées par le schéma) : le service ne fait que la dessiner. */
  schema(d: DonneesSchema): Promise<Result<Uint8Array, ErreurRendu>> {
    return this.#poster('/rendu/schema', { niveau: d.niveau, titre: couper(d.titre, TITRE_MAX), disposition: d.disposition })
  }

  packRevue(d: DonneesPackRevue): Promise<Result<Uint8Array, ErreurRendu>> {
    return this.#poster('/rendu/pack-revue', {
      revue: {
        id: d.revue.id, titre: couper(d.revue.titre, TITRE_MAX), instance: d.revue.instance, date: d.revue.date, duree_min: d.revue.dureeMin,
        membres: d.revue.membres.slice(0, LISTE_MAX).map((m) => couper(m, TITRE_MAX)),
      },
      sujets: d.sujets.slice(0, LISTE_MAX).map((s) => ({
        ordre: s.ordre, id: s.id, type: s.type, titre: couper(s.titre, TITRE_MAX), duree_min: s.dureeMin ?? null,
        decideur: s.decideur === undefined ? null : couper(s.decideur, TITRE_MAX), statut: s.statut ?? null,
      })),
      adrs: d.adrs.slice(0, LISTE_MAX).map(adr),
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
        redirect: 'error',
      })
    } catch {
      return err({ code: 'rendu_indisponible' })
    }
    if (reponse.status === 502 || reponse.status === 503 || reponse.status === 504) return err({ code: 'rendu_indisponible' })
    if (!reponse.ok) return err({ code: 'rendu_refuse' })
    // Plafond contrôlé avant de tout mettre en mémoire quand le service annonce la taille.
    if (Number(reponse.headers?.get('content-length') ?? 0) > this.#o.tailleMax) return err({ code: 'rendu_refuse' })
    try {
      const octets = new Uint8Array(await reponse.arrayBuffer())
      if (octets.byteLength > this.#o.tailleMax || !PPTX_SIGNATURE.every((b, i) => octets[i] === b)) return err({ code: 'rendu_refuse' })
      return ok(octets)
    } catch {
      return err({ code: 'rendu_refuse' })
    }
  }
}
