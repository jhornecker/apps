// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { porteBrut, porteFetch } from '#porte'
import type { Porte } from '~/api/transport'

// Gardes des clients d'API par domaine (LLD `docs/lld/clients-api-front.md` § 3) : hors de `app/api/`, un domaine migré n'écrit plus
// de chemin d'API ni de commande, et n'appelle plus `useApi()`. Même technique que `gardes-socle.test.ts` : on lit les sources.
const racine = fileURLToPath(new URL('../../app/', import.meta.url))
const dossierApi = join(racine, 'api') + '/'

const sources = (d: string): string[] => readdirSync(d).flatMap((n) => {
  const c = join(d, n)
  if (statSync(c).isDirectory()) return n === 'node_modules' || n === '.nuxt' || n === '.output' ? [] : sources(c)
  return /\.(ts|vue)$/.test(n) ? [c] : []
})
const tous = sources(racine)
const clients = tous.filter((f) => f.startsWith(dossierApi) && /^[a-z-]+\.ts$/.test(f.slice(dossierApi.length)) && !f.endsWith('transport.ts'))
const horsApi = tous.filter((f) => !f.startsWith(dossierApi))
const lu = (f: string): string => readFileSync(f, 'utf8')
const rel = (f: string): string => f.slice(racine.length)
/** Source sans commentaires (bloc, ligne seule, `<!-- -->`) : un chemin cité dans un commentaire n'est pas un appel. */
const codes = new Map<string, string>()
const code = (f: string): string => codes.get(f) ?? codes.set(f, sansCommentaires(f)).get(f) ?? ''
const sansCommentaires = (f: string): string => lu(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '')

/** Seul endroit, hors de `app/api/`, où `useApi` peut s'écrire suivi d'une parenthèse : sa définition. */
const DEFINITION_USE_API = 'composables/useApi.ts'

/** Préfixes migrés : chaque client exporte `PREFIXES` (par exemple `['budget/']`). */
const prefixesDe = (f: string): string[] => {
  const m = /export const PREFIXES\s*=\s*\[([^\]]*)\]/.exec(lu(f))
  return m === null ? [] : [...(m[1] ?? '').matchAll(/'([^']+)'/g)].map((x) => x[1] ?? '')
}
/**
 * Motif d'un préfixe de `PREFIXES`, caractères spéciaux échappés. Un préfixe qui finit par `/` ou `?` est pris tel quel ; `$` en fin dit « chemin exact »
 * (`lots$` : `lots` seul, pas `lots-ecriture`) ; sinon le préfixe ne doit pas se continuer par une lettre, un chiffre, un point ni un souligné
 * (une clé i18n `flash.titre` n'est pas le chemin `flash`, alors que `flash-profil` l'est).
 */
const motifPrefixe = (p: string): string => {
  const exact = p.endsWith('$')
  const brut = exact ? p.slice(0, -1) : p
  const echappe = brut.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
  if (exact) return `${echappe}(?=[\`'"])`
  return /[/?]$/.test(brut) ? echappe : `${echappe}(?![A-Za-z0-9_.])`
}
const commandesDe = (f: string): string[] => [...lu(f).matchAll(/'commandes\/([A-Za-z0-9_]+)'/g)].map((x) => x[1] ?? '')

// Délai large : sous couverture (`vitest --coverage`), la lecture de toutes les sources dépasse les 5 s par défaut sur un poste.
describe('clients d’API par domaine', { timeout: 60_000 }, () => {
  it('hors de app/api/, aucune commande déjà présente dans un client n’est citée', () => {
    const commandes = new Set(clients.flatMap(commandesDe))
    const fautes = horsApi.flatMap((f) => [...commandes].filter((c) => code(f).includes(`commandes/${c}`)).map((c) => `${rel(f)} : commandes/${c}`))
    expect(fautes).toEqual([])
  })

  it('hors de app/api/, aucun appel lire / ecrire / flux ne vise un préfixe migré', () => {
    const prefixes = clients.flatMap(prefixesDe)
    const fautes = horsApi.flatMap((f) => prefixes
      .filter((p) => new RegExp(`\\.(lire|ecrire|flux)(<[^(]*>)?\\(\\s*[\`'"]${motifPrefixe(p)}`).test(code(f)))
      .map((p) => `${rel(f)} : ${p}`))
    expect(fautes).toEqual([])
  })

  it('hors de app/api/, aucun gabarit (template literal) ne commence par un préfixe migré', () => {
    // Attrape aussi le chemin posé dans une variable (`const url = \`budget/…\``) avant d'être passé à lire / ecrire.
    const prefixes = clients.flatMap(prefixesDe)
    const fautes = horsApi.flatMap((f) => prefixes
      .filter((p) => new RegExp(`\`${motifPrefixe(p)}`).test(code(f)))
      .map((p) => `${rel(f)} : \`${p}`))
    expect(fautes).toEqual([])
  })

  it('mode final : useApi() ne s’appelle que dans app/api/ (et sa définition)', () => {
    const fautes = horsApi.filter((f) => rel(f) !== DEFINITION_USE_API && /\buseApi\(/.test(code(f))).map(rel)
    expect(fautes).toEqual([])
  })

  it('la définition de useApi existe encore', () => {
    expect(tous.includes(join(racine, DEFINITION_USE_API))).toBe(true)
  })

  it('les adaptateurs de la porte respectent le port Porte', () => {
    const porte = { porteFetch, porteBrut } satisfies Porte
    expect(Object.keys(porte)).toEqual(['porteFetch', 'porteBrut'])
  })
})
