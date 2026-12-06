import { err, lireReponseEndoflife, ok, ProduitEndoflife, type CycleSource, type ErreurSourceCycleDeVie, type Result } from '@cadre/domaine'
import type { SourceCycleDeVie } from '@cadre/application'

// Source des cycles de vie (UX-E10-F05 ; LLD docs/lld/UX-E10-F05.md, section 4). API publique, aucun secret.

export const ADAPTATEUR = 'cycle-de-vie' as const

/** Réponse minimale lue : statut et corps en flux (lecture bornée). */
export type ReponseHttp = {
  readonly status: number
  readonly body: { getReader(): { read(): Promise<{ done: boolean; value?: Uint8Array | undefined }>; cancel(): Promise<void> } } | null
}

/** Client HTTP injectable (tests : aucun appel réseau). */
export type Fetch = (
  url: string,
  init: { method: 'GET'; headers: Record<string, string>; signal: AbortSignal; redirect: 'error'; credentials: 'omit' },
) => Promise<ReponseHttp>

export const URL_DEFAUT = 'https://endoflife.date'
export const DELAI_DEFAUT_MS = 10_000
/** Taille maximale d'une réponse : au-delà, la lecture est coupée et la réponse rejetée. */
export const TAILLE_MAX_REPONSE = 1024 * 1024

export type OptionsEndoflife = {
  /** Racine de l'API (`https://endoflife.date`, ou un miroir http sur localhost) ; jamais d'identifiants. */
  readonly url?: string
  readonly delaiMs?: number
  readonly tailleMax?: number
  readonly fetch?: Fetch
}

/** Vrai si l'URL est acceptable : https, ou http sur localhost ; sans identifiants, sans requête ni fragment. */
export const urlSourceValide = (v: string): boolean => {
  try {
    const u = new URL(v)
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1'
    return (u.protocol === 'https:' || (local && u.protocol === 'http:')) && u.username === '' && u.password === '' && u.search === '' && u.hash === ''
  } catch {
    return false
  }
}

/** Lit le corps en flux, coupé au-delà de `max` octets (`null` : trop long). */
const lireBorne = async (reponse: ReponseHttp, max: number): Promise<string | null> => {
  if (reponse.body === null) return ''
  const lecteur = reponse.body.getReader()
  const morceaux: Uint8Array[] = []
  let taille = 0
  for (;;) {
    const { done, value } = await lecteur.read()
    if (done) break
    if (value === undefined) continue
    taille += value.byteLength
    if (taille > max) {
      await lecteur.cancel().catch(() => undefined)
      return null
    }
    morceaux.push(value)
  }
  const tout = new Uint8Array(taille)
  let decalage = 0
  for (const m of morceaux) {
    tout.set(m, decalage)
    decalage += m.byteLength
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(tout)
}

/**
 * endoflife.date en HTTP (RG-EOL-03) : `GET <url>/api/<produit>.json`. Ne part que le nom du produit, validé par son motif puis encodé :
 * aucun cookie, aucun jeton, aucune donnée du référentiel. Redirections refusées, délai borné, réponse bornée et validée par zod (domaine).
 * Aucune erreur ne porte l'URL ni le corps.
 */
export class SourceCycleDeVieEndoflife implements SourceCycleDeVie {
  readonly actif = true
  readonly #url: string
  readonly #delaiMs: number
  readonly #tailleMax: number
  readonly #fetch: Fetch

  constructor(options: OptionsEndoflife = {}) {
    const url = options.url ?? URL_DEFAUT
    if (!urlSourceValide(url)) throw new Error('URL de la source des cycles de vie invalide (https, ou http sur localhost, sans identifiants).')
    this.#url = url.replace(/\/+$/, '')
    this.#delaiMs = options.delaiMs ?? DELAI_DEFAUT_MS
    this.#tailleMax = options.tailleMax ?? TAILLE_MAX_REPONSE
    this.#fetch = options.fetch ?? ((u, init) => globalThis.fetch(u, init))
  }

  async lireProduit(produit: string): Promise<Result<readonly CycleSource[], ErreurSourceCycleDeVie>> {
    const p = ProduitEndoflife.safeParse(produit)
    if (!p.success) return err('produit_inconnu')
    const controleur = new AbortController()
    const minuteur = setTimeout(() => controleur.abort(), this.#delaiMs)
    try {
      const reponse = await this.#fetch(`${this.#url}/api/${encodeURIComponent(p.data)}.json`, {
        method: 'GET', headers: { accept: 'application/json' }, signal: controleur.signal, redirect: 'error', credentials: 'omit',
      })
      if (reponse.status === 404) return err('produit_inconnu')
      if (reponse.status !== 200) return err('indisponible')
      const texte = await lireBorne(reponse, this.#tailleMax)
      if (texte === null) return err('reponse_invalide')
      let brut: unknown
      try {
        brut = JSON.parse(texte)
      } catch {
        return err('reponse_invalide')
      }
      const lu = lireReponseEndoflife(brut)
      return lu.ok ? ok(lu.valeur) : err(lu.erreur)
    } catch {
      // Délai dépassé, réseau, redirection refusée : jamais de détail (URL, corps).
      return err('indisponible')
    } finally {
      clearTimeout(minuteur)
    }
  }
}

/** Synchronisation désactivée (LLD N5-1) : aucun appel ne part. */
export class SourceCycleDeVieAucune implements SourceCycleDeVie {
  readonly actif = false
  lireProduit(): Promise<Result<readonly CycleSource[], ErreurSourceCycleDeVie>> {
    return Promise.resolve(err('desactive'))
  }
}

export type ConfigurationCycleDeVie = { readonly etat: 'actif' | 'inactif'; readonly url?: string; readonly delaiMs?: number; readonly fetch?: Fetch }

/** Choisit l'adaptateur selon la configuration de déploiement (`CADRE_ENDOFLIFE`). */
export const creerSourceCycleDeVie = (c: ConfigurationCycleDeVie): SourceCycleDeVie =>
  c.etat === 'inactif'
    ? new SourceCycleDeVieAucune()
    : new SourceCycleDeVieEndoflife({ ...(c.url === undefined ? {} : { url: c.url }), ...(c.delaiMs === undefined ? {} : { delaiMs: c.delaiMs }), ...(c.fetch === undefined ? {} : { fetch: c.fetch }) })
