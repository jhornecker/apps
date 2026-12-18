import { createHash } from 'node:crypto'
import { PERMISSIONS } from '@cadre/application'
import { z } from 'zod'
import type { EntreeCatalogue } from './catalogue.ts'
import { ANCIENS_CHEMINS } from './anciens-chemins.ts'
import { cheminAlias, estMigree, parametresDe } from './chemins.ts'

/**
 * Générateur OpenAPI 3.1 du catalogue d'API (UX-E18-F03, LLD `catalogue-api-tools` § 2.2). Le document est tiré du registre et des schémas zod des routes :
 * jamais écrit à la main. Une copie versionnée (`docs/api/openapi.json`) et un test empêchent toute dérive.
 */
type Json = Record<string, unknown>

const ERREURS = [
  ['400', 'Entrée invalide (code `validation`).'],
  ['401', 'Pas connecté ou jeton invalide (code `non_authentifie`).'],
  ['403', 'Droit refusé (`non_autorise`, `aucun_role`, `domaine_non_autorise`, `provenance_non_permise`).'],
  ['404', 'Objet introuvable (`objet_introuvable`).'],
  ['409', 'Conflit (objet modifié entre-temps, état incompatible).'],
  ['413', 'Corps trop gros.'],
  ['429', 'Trop de requêtes.'],
] as const

/** Définitions partagées entre toutes les routes : un schéma réutilisé n'est écrit qu'une fois (sinon le document dépasse 100 Mo). */
type Definitions = Map<string, Json>

const REF_LOCALE = /^#\/\$defs\/(.+)$/

/** Nom global d'une définition locale : empreinte de son contenu, après avoir renommé les définitions qu'elle cite. */
const rangerDefinitions = (locales: Record<string, Json>, global: Definitions): Map<string, string> => {
  const noms = new Map<string, string>()
  const enCours = new Set<string>()
  const cycles = new Map<string, string>()
  const renommer = (valeur: unknown): unknown => {
    if (Array.isArray(valeur)) return valeur.map(renommer)
    if (typeof valeur !== 'object' || valeur === null) return valeur
    return Object.fromEntries(Object.entries(valeur).map(([k, v]) => {
      if (k === '$ref' && typeof v === 'string') {
        const m = REF_LOCALE.exec(v)
        const local = m?.[1]
        return [k, local !== undefined && local in locales ? `#/components/schemas/${nom(local)}` : v]
      }
      return [k, renommer(v)]
    }))
  }
  const nom = (local: string): string => {
    const deja = noms.get(local)
    if (deja !== undefined) return deja
    // Cycle (schéma récursif) : nom provisoire propre à l'appel, le contenu suit.
    if (enCours.has(local)) {
      const nomCycle = `R_${createHash('sha1').update(JSON.stringify(locales[local])).digest('hex').slice(0, 12)}`
      cycles.set(local, nomCycle)
      return nomCycle
    }
    enCours.add(local)
    const contenu = renommer(locales[local]) as Json
    const empreinte = createHash('sha1').update(JSON.stringify(contenu)).digest('hex').slice(0, 12)
    const final = cycles.get(local) ?? `S_${empreinte}`
    global.set(final, contenu)
    noms.set(local, final)
    enCours.delete(local)
    return final
  }
  for (const local of Object.keys(locales)) nom(local)
  return noms
}

const jsonSchema = (schema: z.ZodType, io: 'input' | 'output', global: Definitions): Json => {
  try {
    const { $defs, ...reste } = z.toJSONSchema(schema, { io, unrepresentable: 'any', target: 'draft-2020-12', reused: 'ref' }) as Json & { $defs?: Record<string, Json> }
    const locales = $defs ?? {}
    const noms = rangerDefinitions(locales, global)
    const reecrire = (valeur: unknown): unknown => {
      if (Array.isArray(valeur)) return valeur.map(reecrire)
      if (typeof valeur !== 'object' || valeur === null) return valeur
      return Object.fromEntries(Object.entries(valeur).map(([k, v]) => {
        if (k === '$ref' && typeof v === 'string') {
          const local = REF_LOCALE.exec(v)?.[1]
          const g = local === undefined ? undefined : noms.get(local)
          return [k, g === undefined ? v : `#/components/schemas/${g}`]
        }
        return [k, reecrire(v)]
      }))
    }
    return reecrire(reste) as Json
  } catch {
    return {}
  }
}

/** `/objects/:id` → `/objects/{id}`. */
export const cheminOpenApi = (chemin: string): string => chemin.replaceAll(/:([A-Za-z]+)/g, '{$1}')
const parametresDeChemin = parametresDe

const rolesDe = (action: string | null): readonly string[] | null =>
  action !== null && action in PERMISSIONS ? [...PERMISSIONS[action as keyof typeof PERMISSIONS]] : null

type Racine = { readonly parent: Json; readonly cle: string }

const operationDe = (e: EntreeCatalogue, global: Definitions, racines: Racine[]): Json => {
  const entree = e.entree === undefined ? {} : jsonSchema(e.entree, 'input', global)
  const proprietes = (entree['properties'] ?? {}) as Record<string, Json>
  const requis = new Set((entree['required'] ?? []) as string[])
  const dansChemin = new Set(parametresDeChemin(e.chemin))
  const parametres: Json[] = [...dansChemin].map((nom) => ({ name: nom, in: 'path', required: true, schema: proprietes[nom] ?? { type: 'string' } }))
  const noterParametres = (): void => { for (const p of parametres) racines.push({ parent: p, cle: 'schema' }) }
  const operation: Json = {
    operationId: e.operation,
    summary: e.resume,
    tags: [e.domaine],
    'x-cadre-nature': e.nature,
    'x-cadre-action': e.action,
    'x-cadre-roles': rolesDe(e.action),
  }
  if (e.methode === 'GET') {
    for (const [nom, schema] of Object.entries(proprietes)) if (!dansChemin.has(nom)) parametres.push({ name: nom, in: 'query', required: requis.has(nom), schema })
  } else if (e.entree !== undefined) {
    const corps = Object.fromEntries(Object.entries(proprietes).filter(([nom]) => !dansChemin.has(nom)))
    const contenu: Json = { schema: { ...entree, properties: corps, required: [...requis].filter((r) => !dansChemin.has(r)) } }
    racines.push({ parent: contenu, cle: 'schema' })
    operation['requestBody'] = { required: true, content: { 'application/json': contenu } }
  }
  if (parametres.length > 0) {
    noterParametres()
    operation['parameters'] = parametres
  }
  const sortie = e.sortie
  const reponse200: Json =
    sortie === 'fichier' ? { description: 'Fichier à télécharger.', content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } } }
    : sortie === 'flux' ? { description: 'Flux d\'évènements (text/event-stream).', content: { 'text/event-stream': { schema: { type: 'string' } } } }
    : { description: 'Succès.', ...(sortie === undefined ? {} : { content: { 'application/json': { schema: jsonSchema(sortie, 'output', global) } } }) }
  if (sortie !== undefined && sortie !== 'fichier' && sortie !== 'flux') racines.push({ parent: (reponse200['content'] as Json)['application/json'] as Json, cle: 'schema' })
  operation['responses'] = { '200': reponse200, ...Object.fromEntries(ERREURS.map(([code]) => [code, { $ref: `#/components/responses/erreur${code}` }])) }
  return operation
}

const SEUIL_DEDUPLICATION = 240

/**
 * Les mêmes schémas (fiches, listes, objets du référentiel) reviennent dans des centaines de routes, sous forme d'instances zod distinctes : on range une seule fois, par
 * empreinte de contenu, tout sous-schéma assez gros qui apparaît au moins deux fois, et on le cite par `$ref`.
 */
const dedupliquer = (doc: Json, racines: readonly Racine[], global: Definitions): void => {
  const empreintes = new WeakMap<object, { h: string; taille: number }>()
  const comptes = new Map<string, number>()
  const mesurer = (n: unknown): { h: string; taille: number } => {
    if (typeof n !== 'object' || n === null) { const t = JSON.stringify(n) ?? 'u'; return { h: t, taille: t.length } }
    const connu = empreintes.get(n)
    if (connu !== undefined) return connu
    const enfants = Array.isArray(n) ? n.map(mesurer) : Object.entries(n).map(([k, v]) => ({ k, ...mesurer(v) }))
    const brut = Array.isArray(n)
      ? `[${enfants.map((e) => e.h).join(',')}]`
      : `{${(enfants as unknown as { k: string; h: string }[]).map((e) => `${JSON.stringify(e.k)}:${e.h}`).join(',')}}`
    const taille = enfants.reduce((t, e) => t + e.taille, 2)
    const h = brut.length > 60 ? createHash('sha1').update(brut).digest('hex').slice(0, 16) : brut
    const r = { h, taille }
    empreintes.set(n, r)
    return r
  }
  const compter = (n: unknown): void => {
    if (typeof n !== 'object' || n === null) return
    const m = mesurer(n)
    if (!Array.isArray(n)) comptes.set(m.h, (comptes.get(m.h) ?? 0) + 1)
    for (const v of Array.isArray(n) ? n : Object.values(n)) compter(v)
  }
  for (const r of racines) compter(r.parent[r.cle])
  for (const v of global.values()) compter(v)

  const definitions = new Map<string, Json>(global)
  const dedoubler = (n: unknown, racine: boolean): unknown => {
    if (typeof n !== 'object' || n === null) return n
    if (Array.isArray(n)) return n.map((v) => dedoubler(v, false))
    const m = mesurer(n)
    if (!racine && m.taille >= SEUIL_DEDUPLICATION && (comptes.get(m.h) ?? 0) >= 2 && !('$ref' in n)) {
      const nom = `S_${createHash('sha1').update(m.h).digest('hex').slice(0, 16)}`
      if (!definitions.has(nom)) {
        definitions.set(nom, {})
        definitions.set(nom, Object.fromEntries(Object.entries(n).map(([k, v]) => [k, dedoubler(v, false)])))
      }
      return { $ref: `#/components/schemas/${nom}` }
    }
    return Object.fromEntries(Object.entries(n).map(([k, v]) => [k, dedoubler(v, false)]))
  }
  for (const r of racines) r.parent[r.cle] = dedoubler(r.parent[r.cle], false)
  for (const [nom, v] of [...global]) definitions.set(nom, dedoubler(v, true) as Json)
  ;((doc['components'] as Json)['schemas'] as Json) = Object.fromEntries([...definitions].sort(([a], [b]) => a.localeCompare(b)))
}

/** Document OpenAPI 3.1 du catalogue. Ordre stable (méthode et chemin) pour que la copie versionnée soit comparable. */
export const genererOpenApi = (catalogue: readonly EntreeCatalogue[]): Json => {
  const paths: Record<string, Json> = {}
  const global: Definitions = new Map()
  const racines: Racine[] = []
  const tries = [...catalogue].sort((a, b) => (a.chemin === b.chemin ? a.methode.localeCompare(b.methode) : a.chemin.localeCompare(b.chemin)))
  for (const e of tries) {
    const chemin = cheminOpenApi(e.chemin)
    paths[chemin] = { ...(paths[chemin] ?? {}), [e.methode.toLowerCase()]: operationDe(e, global, racines) }
  }
  const doc: Json = {
    openapi: '3.1.0',
    info: { title: 'API Cadre', version: '0.0.0', description: 'Catalogue des routes de l\'API Cadre, généré du code. Toutes les routes, sauf /sante, exigent un jeton ; les droits sont contrôlés par chaque cas d\'usage.' },
    security: [{ bearer: [] }],
    paths,
    components: {
      schemas: Object.fromEntries([...global].sort(([a], [b]) => a.localeCompare(b))),
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
      responses: Object.fromEntries(ERREURS.map(([code, description]) => [`erreur${code}`, { description, content: { 'application/json': { schema: { type: 'object', properties: { erreur: {} } } } } }])),
    },
  }
  dedupliquer(doc, racines, global)
  return doc
}

/** Annexe des droits, route par route, générée du catalogue (`docs/api/droits.md`). */
export const genererDroits = (catalogue: readonly EntreeCatalogue[]): string => {
  const lignes = [...catalogue]
    .sort((a, b) => (a.chemin === b.chemin ? a.methode.localeCompare(b.methode) : a.chemin.localeCompare(b.chemin)))
    .map((e) => `| ${e.methode} | \`${e.chemin}\` | ${e.nature} | ${e.action ?? '—'} | ${rolesDe(e.action)?.join(', ') ?? '—'} |`)
  return ['# Droits par route (généré du catalogue, ne pas modifier à la main)', '', '| Méthode | Chemin | Nature | Action | Rôles |', '| --- | --- | --- | --- | --- |', ...lignes, ''].join('\n')
}

/** Ressource cible d'un chemin : premier segment (deux pour `budget` et `chat`, dont les sous-ressources sont distinctes). */
const ressourceDe = (chemin: string): string => {
  const [premier = '', second = ''] = chemin.split('/').filter((x) => x !== '')
  return premier === 'budget' || premier === 'chat' ? `/${premier}/${second}` : `/${premier}`
}
const TYPES = ['Créer', 'Modifier', 'Retirer', 'Geste'] as const
const typeDeCommande = (e: EntreeCatalogue): (typeof TYPES)[number] => {
  if (e.methode === 'DELETE') return 'Retirer'
  if (e.methode === 'PATCH' || e.methode === 'PUT') return 'Modifier'
  const dernier = e.chemin.split('/').at(-1) ?? ''
  return /(er|ir|re|apercu|delete)$/.test(dernier.split('-')[0] ?? '') ? 'Geste' : 'Créer'
}

/** Table « ancienne → nouvelle » des chemins (`docs/api/chemins.md`), rangée par ressource cible puis par type (créer, modifier, retirer, gestes), les anciens chemins sont retirés (UX-E18-F11). */
export const genererChemins = (catalogue: readonly EntreeCatalogue[]): string => {
  const migrees = catalogue.filter((e) => estMigree(e.operation))
  const parRessource = new Map<string, EntreeCatalogue[]>()
  for (const e of migrees) parRessource.set(ressourceDe(e.chemin), [...(parRessource.get(ressourceDe(e.chemin)) ?? []), e])
  const sections = [...parRessource.entries()].sort(([a], [b]) => a.localeCompare(b)).flatMap(([ressource, entrees]) => {
    const lignes = [...entrees]
      .sort((a, b) => TYPES.indexOf(typeDeCommande(a)) - TYPES.indexOf(typeDeCommande(b)) || a.chemin.localeCompare(b.chemin) || a.methode.localeCompare(b.methode))
      .map((e) => `| ${typeDeCommande(e)} | ${e.methode} \`${cheminOpenApi(e.chemin)}\` | \`POST ${cheminAlias(e.operation)}\` | ${e.operation} |`)
    return [`## \`${ressource}\` (${String(entrees.length)})`, '', '| Type | Nouveau chemin | Ancien chemin | Opération |', '| --- | --- | --- | --- |', ...lignes, '']
  })
  return ['# Chemins des commandes par ressource', '', `Généré du catalogue (\`pnpm catalogue:api\`) : ${String(migrees.length)} commandes, rangées par ressource cible puis par type (créer, modifier, retirer, geste).`,
    'Chemins en anglais (les noms d\'opérations restent en français : dernière colonne). Un geste est le dernier segment du chemin, à l\'infinitif ; les ADR sont sous `/decisions/adr/{id}/…`. Les anciens chemins `/commandes/<nom>` (colonne « Ancien chemin ») sont retirés ; seules restent sur `/commandes/` les commandes de fichiers et de gros volumes.', '',
    '**Lire les paramètres de chemin** : `{id}` est l\'objet visé ; sinon le nom dit le rôle (`{source}`/`{cible}` d\'une dépendance, `{exercice}`, `{campagne}`…). Exception : `{a}`/`{b}` des adhérences sont les DEUX initiatives de la paire, sans ordre (le lien est rangé sous le plus petit identifiant) ; le sens d\'une dépendance est un champ du corps (`sens` : `a_depend_de_b` ou `b_depend_de_a`).', '', ...sections, '## Lectures et routes écrites à la main (ancien → nouveau chemin)', '', 'Les lectures `GET` et les routes écrites à la main sont aussi en anglais ; les noms d\'opérations restent en français. `/sante` (sonde) ne change pas.', '',
    '| Ancien chemin | Nouveau chemin |', '| --- | --- |', ...Object.entries(ANCIENS_CHEMINS).map(([a, n]) => `| \`${a}\` | \`${n}\` |`), ''].join('\n')
}

/**
 * Table des chemins des commandes pour le front (`app/api/genere/chemins-commandes.ts`, UX-E18-F13) : nom d'opération → verbe et chemin (sans barre initiale, `{param}` à remplacer).
 * Le transport du front envoie chaque commande sur son chemin par ressource ; une commande absente reste sur `commandes/<nom>`.
 */
export const genererCheminsFront = (catalogue: readonly EntreeCatalogue[]): string => {
  const lignes = catalogue
    .filter((e) => estMigree(e.operation))
    .sort((a, b) => a.operation.localeCompare(b.operation))
    .map((e) => `  ${e.operation}: ['${e.methode}', '${cheminOpenApi(e.chemin).replace(/^\//, '')}'],`)
  return ['// Généré par `pnpm catalogue:api` (packages/api) depuis le catalogue d\'API : ne pas modifier à la main.', '// nom d\'opération → [verbe, chemin]. UX-E18-F13.',
    "export const CHEMINS_COMMANDES: Readonly<Record<string, readonly ['POST' | 'PUT' | 'PATCH' | 'DELETE', string]>> = {", ...lignes, '}', '',
    '// Anciens chemins (lectures et routes écrites à la main) → chemins anglais : les clients écrivent l\'ancien nom, le transport envoie le nouveau.',
    'export const CHEMINS_ANCIENS: Readonly<Record<string, string>> = {', ...Object.entries(ANCIENS_CHEMINS).map(([a, n]) => `  '${a.replace(/^\//, '')}': '${n.replace(/^\//, '')}',`), '}', ''].join('\n')
}
