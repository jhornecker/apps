import { describe, expect, it } from 'vitest'
import { contratSourceCycleDeVie } from '@cadre/application/contrats'
import { creerSourceCycleDeVie, DELAI_NOUVEL_ESSAI_MS, DUREE_CACHE_PRODUITS_MS, SourceCycleDeVieAucune, SourceCycleDeVieEndoflife, urlSourceValide, type Fetch, type ReponseHttp } from '../src/index.ts'

// Aucun appel réseau : le client HTTP est un faux, qui note chaque requête.

const corps = (texte: string, morceau = 64 * 1024): ReponseHttp['body'] => {
  const octets = new TextEncoder().encode(texte)
  let pos = 0
  return {
    getReader: () => ({
      read: () => {
        if (pos >= octets.byteLength) return Promise.resolve({ done: true })
        const value = octets.slice(pos, pos + morceau)
        pos += morceau
        return Promise.resolve({ done: false, value })
      },
      cancel: () => Promise.resolve(),
    }),
  }
}

type Requete = { url: string; init: Parameters<Fetch>[1] }

const faux = (repondre: (url: string) => ReponseHttp | Promise<ReponseHttp>) => {
  const requetes: Requete[] = []
  const fetch: Fetch = async (url, init) => {
    requetes.push({ url, init })
    return repondre(url)
  }
  return { fetch, requetes }
}

const servir = (reponses: Readonly<Record<string, unknown>>): Fetch =>
  faux((url) => {
    const produit = /\/api\/([^/]+)\.json$/.exec(url)?.[1]
    return produit !== undefined && produit in reponses ? { status: 200, body: corps(JSON.stringify(reponses[produit])) } : { status: 404, body: corps('{}') }
  }).fetch

contratSourceCycleDeVie('endoflife (HTTP factice)', (reponses, produits) => new SourceCycleDeVieEndoflife({ fetch: servir({ ...reponses, all: produits }) }))

describe('UX-E10-F05 : adaptateur endoflife.date', () => {
  it('ce qui part : GET <url>/api/<produit>.json, sans cookie ni jeton, redirections refusées', async () => {
    const f = faux(() => ({ status: 200, body: corps('[]') }))
    expect(await new SourceCycleDeVieEndoflife({ url: 'https://miroir.example.org/', fetch: f.fetch }).lireProduit('nodejs')).toEqual({ ok: true, valeur: [] })
    expect(f.requetes).toHaveLength(1)
    const [r] = f.requetes
    expect(r?.url).toBe('https://miroir.example.org/api/nodejs.json')
    expect(r?.init).toMatchObject({ method: 'GET', redirect: 'error', credentials: 'omit', headers: { accept: 'application/json' } })
    expect(Object.keys(r?.init.headers ?? {})).toEqual(['accept'])
  })

  it('produit hors motif : refusé sans appel', async () => {
    const f = faux(() => ({ status: 200, body: corps('[]') }))
    const source = new SourceCycleDeVieEndoflife({ fetch: f.fetch })
    expect(await source.lireProduit('../secret')).toEqual({ ok: false, erreur: 'produit_inconnu' })
    expect(await source.lireProduit('a?b=1')).toEqual({ ok: false, erreur: 'produit_inconnu' })
    expect(f.requetes).toEqual([])
  })

  it('statut 500 ou 301, panne réseau, délai dépassé : indisponible', async () => {
    expect(await new SourceCycleDeVieEndoflife({ fetch: faux(() => ({ status: 500, body: null })).fetch }).lireProduit('nodejs')).toEqual({ ok: false, erreur: 'indisponible' })
    expect(await new SourceCycleDeVieEndoflife({ fetch: faux(() => ({ status: 301, body: null })).fetch }).lireProduit('nodejs')).toEqual({ ok: false, erreur: 'indisponible' })
    expect(await new SourceCycleDeVieEndoflife({ fetch: faux(() => Promise.reject(new TypeError('redirect'))).fetch }).lireProduit('nodejs')).toEqual({ ok: false, erreur: 'indisponible' })
    const lent: Fetch = (_url, init) => new Promise((_ok, ko) => init.signal.addEventListener('abort', () => ko(new Error('abort'))))
    expect(await new SourceCycleDeVieEndoflife({ fetch: lent, delaiMs: 20 }).lireProduit('nodejs')).toEqual({ ok: false, erreur: 'indisponible' })
  })

  it('JSON invalide ou réponse trop longue (lue en flux, coupée) : reponse_invalide', async () => {
    expect(await new SourceCycleDeVieEndoflife({ fetch: faux(() => ({ status: 200, body: corps('[{') })).fetch }).lireProduit('nodejs')).toEqual({ ok: false, erreur: 'reponse_invalide' })
    const enorme = JSON.stringify([{ cycle: '22', latest: 'x'.repeat(2 * 1024 * 1024) }])
    expect(await new SourceCycleDeVieEndoflife({ fetch: faux(() => ({ status: 200, body: corps(enorme) })).fetch }).lireProduit('nodejs')).toEqual({ ok: false, erreur: 'reponse_invalide' })
  })

  it('configuration : URL https (ou http sur localhost) sans identifiants ; inactif : aucun appel', async () => {
    expect(urlSourceValide('https://endoflife.date')).toBe(true)
    expect(urlSourceValide('http://localhost:8080')).toBe(true)
    expect(urlSourceValide('http://endoflife.date')).toBe(false)
    expect(urlSourceValide('https://u:p@endoflife.date')).toBe(false)
    expect(urlSourceValide('https://endoflife.date/?x=1')).toBe(false)
    expect(() => new SourceCycleDeVieEndoflife({ url: 'ftp://x' })).toThrow()
    const f = faux(() => ({ status: 200, body: corps('[]') }))
    const inactive = creerSourceCycleDeVie({ etat: 'inactif', fetch: f.fetch })
    expect(inactive).toBeInstanceOf(SourceCycleDeVieAucune)
    expect(inactive.actif).toBe(false)
    expect(await inactive.lireProduit('nodejs')).toEqual({ ok: false, erreur: 'desactive' })
    expect(f.requetes).toEqual([])
    expect(creerSourceCycleDeVie({ etat: 'actif', fetch: f.fetch }).actif).toBe(true)
  })
})

/** Horloge réglable : `avancer(ms)`. */
const horloge = (depart = '2026-12-07T06:00:00.000Z') => {
  let t = Date.parse(depart)
  return { maintenant: () => new Date(t).toISOString(), avancer: (ms: number) => { t += ms } }
}

describe('UX-E10-F15 : liste officielle des produits (all.json)', () => {
  it('ce qui part : GET <url>/api/all.json, sans paramètre ni jeton ; liste triée', async () => {
    const f = faux(() => ({ status: 200, body: corps(JSON.stringify(['redis', 'nodejs'])) }))
    const r = await new SourceCycleDeVieEndoflife({ fetch: f.fetch, horloge: horloge() }).listerProduits()
    expect(r).toEqual({ ok: true, valeur: { produits: ['nodejs', 'redis'], lueLe: '2026-12-07T06:00:00.000Z', ancienne: false } })
    expect(f.requetes.map((x) => x.url)).toEqual(['https://endoflife.date/api/all.json'])
    expect(f.requetes[0]?.init).toMatchObject({ method: 'GET', redirect: 'error', credentials: 'omit' })
  })

  it('liste invalide (un nom hors motif) ou trop longue : rejetée entière', async () => {
    expect(await new SourceCycleDeVieEndoflife({ fetch: faux(() => ({ status: 200, body: corps(JSON.stringify(['nodejs', 'a/b'])) })).fetch }).listerProduits()).toEqual({ ok: false, erreur: 'reponse_invalide' })
    const enorme = JSON.stringify(Array.from({ length: 120_000 }, (_, i) => `produit-${String(i)}`))
    expect(await new SourceCycleDeVieEndoflife({ fetch: faux(() => ({ status: 200, body: corps(enorme) })).fetch }).listerProduits()).toEqual({ ok: false, erreur: 'reponse_invalide' })
  })

  it('cache de 24 h ; lectures simultanées regroupées en un appel', async () => {
    const h = horloge()
    const f = faux(() => ({ status: 200, body: corps('["nodejs"]') }))
    const s = new SourceCycleDeVieEndoflife({ fetch: f.fetch, horloge: h })
    await Promise.all([s.listerProduits(), s.listerProduits(), s.listerProduits()])
    expect(f.requetes).toHaveLength(1)
    h.avancer(DUREE_CACHE_PRODUITS_MS - 1)
    await s.listerProduits()
    expect(f.requetes).toHaveLength(1)
    h.avancer(1)
    await s.listerProduits()
    expect(f.requetes).toHaveLength(2)
  })

  it('échec : dernière liste servie « ancienne », aucun nouvel essai avant 15 min ; sans liste : indisponible', async () => {
    const h = horloge()
    let enPanne = false
    const f = faux(() => (enPanne ? { status: 503, body: null } : { status: 200, body: corps('["nodejs"]') }))
    const s = new SourceCycleDeVieEndoflife({ fetch: f.fetch, horloge: h })
    await s.listerProduits()
    enPanne = true
    h.avancer(DUREE_CACHE_PRODUITS_MS)
    expect(await s.listerProduits()).toMatchObject({ ok: true, valeur: { produits: ['nodejs'], ancienne: true } })
    h.avancer(DELAI_NOUVEL_ESSAI_MS - 1)
    await s.listerProduits()
    expect(f.requetes).toHaveLength(2)
    enPanne = false
    h.avancer(1)
    expect(await s.listerProduits()).toMatchObject({ ok: true, valeur: { ancienne: false } })
    expect(f.requetes).toHaveLength(3)

    const vide = faux(() => Promise.reject(new TypeError('réseau')))
    const sans = new SourceCycleDeVieEndoflife({ fetch: vide.fetch, horloge: horloge() })
    expect(await sans.listerProduits()).toEqual({ ok: false, erreur: 'indisponible' })
    expect(await sans.listerProduits()).toEqual({ ok: false, erreur: 'indisponible' })
    expect(vide.requetes).toHaveLength(1)
  })

  it('désactivée : desactive, aucun appel', async () => {
    const f = faux(() => ({ status: 200, body: corps('[]') }))
    expect(await creerSourceCycleDeVie({ etat: 'inactif', fetch: f.fetch }).listerProduits()).toEqual({ ok: false, erreur: 'desactive' })
    expect(f.requetes).toEqual([])
    expect(await new SourceCycleDeVieAucune().listerProduits()).toEqual({ ok: false, erreur: 'desactive' })
  })
})
