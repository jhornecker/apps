import { err, lireListeProduits, lireReponseEndoflife, ok, ProduitEndoflife, type CycleSource, type ErreurSourceCycleDeVie, type Result } from '@cadre/domaine'
import type { ListeProduitsLue, SourceCycleDeVie } from '@cadre/application'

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

/** UX-E10-F15 (LLD N15-1, N15-2) : la liste officielle est gardée 24 h ; après un échec, aucun nouvel essai pendant 15 min. */
export const DUREE_CACHE_PRODUITS_MS = 24 * 3600 * 1000
export const DELAI_NOUVEL_ESSAI_MS = 15 * 60 * 1000

/** Horloge injectable (instant ISO) : l'API passe l'horloge du système, les tests une horloge réglable. */
export type HorlogeSource = { maintenant(): string }

export type OptionsEndoflife = {
  /** Racine de l'API (`https://endoflife.date`, ou un miroir http sur localhost) ; jamais d'identifiants. */
  readonly url?: string
  readonly delaiMs?: number
  readonly tailleMax?: number
  readonly fetch?: Fetch
  readonly horloge?: HorlogeSource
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
  readonly #horloge: HorlogeSource
  #liste: ListeProduitsLue | null = null
  #echecLe: number | null = null
  #enCours: Promise<Result<ListeProduitsLue, ErreurSourceCycleDeVie>> | null = null

  constructor(options: OptionsEndoflife = {}) {
    const url = options.url ?? URL_DEFAUT
    if (!urlSourceValide(url)) throw new Error('URL de la source des cycles de vie invalide (https, ou http sur localhost, sans identifiants).')
    this.#url = url.replace(/\/+$/, '')
    this.#delaiMs = options.delaiMs ?? DELAI_DEFAUT_MS
    this.#tailleMax = options.tailleMax ?? TAILLE_MAX_REPONSE
    this.#fetch = options.fetch ?? ((u, init) => globalThis.fetch(u, init))
    this.#horloge = options.horloge ?? { maintenant: () => new Date().toISOString() }
  }

  /** `GET <url>/api/<chemin>.json`, borné ; 404 : `produit_inconnu`. Aucune erreur ne porte l'URL ni le corps. */
  async #lireJson(chemin: string): Promise<Result<unknown, ErreurSourceCycleDeVie>> {
    const controleur = new AbortController()
    const minuteur = setTimeout(() => controleur.abort(), this.#delaiMs)
    try {
      const reponse = await this.#fetch(`${this.#url}/api/${chemin}.json`, {
        method: 'GET', headers: { accept: 'application/json' }, signal: controleur.signal, redirect: 'error', credentials: 'omit',
      })
      if (reponse.status === 404) return err('produit_inconnu')
      if (reponse.status !== 200) return err('indisponible')
      const texte = await lireBorne(reponse, this.#tailleMax)
      if (texte === null) return err('reponse_invalide')
      try {
        return ok(JSON.parse(texte) as unknown)
      } catch {
        return err('reponse_invalide')
      }
    } catch {
      // Délai dépassé, réseau, redirection refusée : jamais de détail (URL, corps).
      return err('indisponible')
    } finally {
      clearTimeout(minuteur)
    }
  }

  async lireProduit(produit: string): Promise<Result<readonly CycleSource[], ErreurSourceCycleDeVie>> {
    const p = ProduitEndoflife.safeParse(produit)
    if (!p.success) return err('produit_inconnu')
    const brut = await this.#lireJson(encodeURIComponent(p.data))
    if (!brut.ok) return brut
    const lu = lireReponseEndoflife(brut.valeur)
    return lu.ok ? ok(lu.valeur) : err(lu.erreur)
  }

  /**
   * Liste officielle (UX-E10-F15, RG-RAT-08) : `GET <url>/api/all.json`, sans paramètre. Gardée 24 h ; lectures simultanées regroupées.
   * Échec : la dernière liste connue est servie `ancienne`, sinon l'erreur ; aucun nouvel essai pendant 15 min.
   */
  listerProduits(): Promise<Result<ListeProduitsLue, ErreurSourceCycleDeVie>> {
    const maintenant = Date.parse(this.#horloge.maintenant())
    if (this.#liste !== null && !this.#liste.ancienne && maintenant - Date.parse(this.#liste.lueLe) < DUREE_CACHE_PRODUITS_MS) return Promise.resolve(ok(this.#liste))
    if (this.#echecLe !== null && maintenant - this.#echecLe < DELAI_NOUVEL_ESSAI_MS) {
      return Promise.resolve(this.#liste === null ? err('indisponible') : ok(this.#liste))
    }
    if (this.#enCours !== null) return this.#enCours
    this.#enCours = this.#relireListe(maintenant).finally(() => {
      this.#enCours = null
    })
    return this.#enCours
  }

  async #relireListe(maintenant: number): Promise<Result<ListeProduitsLue, ErreurSourceCycleDeVie>> {
    const brut = await this.#lireJson('all')
    const lu = brut.ok ? lireListeProduits(brut.valeur) : brut
    if (lu.ok) {
      this.#echecLe = null
      this.#liste = { produits: lu.valeur, lueLe: new Date(maintenant).toISOString(), ancienne: false }
      return ok(this.#liste)
    }
    this.#echecLe = maintenant
    if (this.#liste === null) return err(lu.erreur === 'produit_inconnu' ? 'indisponible' : lu.erreur)
    this.#liste = { ...this.#liste, ancienne: true }
    return ok(this.#liste)
  }
}

/** Synchronisation désactivée (LLD N5-1) : aucun appel ne part. */
export class SourceCycleDeVieAucune implements SourceCycleDeVie {
  readonly actif = false
  lireProduit(): Promise<Result<readonly CycleSource[], ErreurSourceCycleDeVie>> {
    return Promise.resolve(err('desactive'))
  }

  listerProduits(): Promise<Result<ListeProduitsLue, ErreurSourceCycleDeVie>> {
    return Promise.resolve(err('desactive'))
  }
}

export type ConfigurationCycleDeVie = { readonly etat: 'actif' | 'inactif'; readonly url?: string; readonly delaiMs?: number; readonly fetch?: Fetch; readonly horloge?: HorlogeSource }

/** Choisit l'adaptateur selon la configuration de déploiement (`CADRE_ENDOFLIFE`). */
export const creerSourceCycleDeVie = (c: ConfigurationCycleDeVie): SourceCycleDeVie =>
  c.etat === 'inactif'
    ? new SourceCycleDeVieAucune()
    : new SourceCycleDeVieEndoflife({ ...(c.url === undefined ? {} : { url: c.url }), ...(c.delaiMs === undefined ? {} : { delaiMs: c.delaiMs }), ...(c.fetch === undefined ? {} : { fetch: c.fetch }), ...(c.horloge === undefined ? {} : { horloge: c.horloge }) })
