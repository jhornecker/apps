import { randomUUID } from 'node:crypto'
import { link, lstat, mkdir, readdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { err, ok, type Result } from '@cadre/domaine'
import { ID_DOCUMENT_FIGE, type DepotDocumentsFiges, type ErreurFige, type SchemaDocument } from '@cadre/application'
import { parse, stringify } from 'yaml'
import { versCamelCase, versSnakeCase } from './casse.ts'
import { sousRacine } from './chemins.ts'

const DELIMITEUR = '---\n'
/** Un document figé est court (une roadmap) : au-delà, le fichier n'est pas lu. */
const TAILLE_MAX = 8 * 1024 * 1024

/** Valeurs par défaut des champs d'un snapshot (UX-E04-F04) : omises du fichier d'un cliché de roadmap seule, qui reste celui d'avant. */
const DEFAUTS_CLICHE: Readonly<Record<string, unknown>> = { horodatage: null, nature: 'manuel', officiel: false, restaure: null, budget: null }
const estObjet = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)
/**
 * Clés du contenu budget omises tant qu'elles sont nulles (un snapshot d'avant reste identique) : `campagne_retenue` (UX-E04-F12) et `reste_a_faire` (F15) d'une
 * initiative figée, `campagne` du cliché (F15 : clôture de campagne).
 */
const OMISES_SI_NULLES = new Set(['campagneRetenue', 'resteAFaire'])
const sansRetenueNulle = (budget: unknown): unknown => {
  if (!estObjet(budget) || !Array.isArray(budget['initiatives'])) return budget
  const compact = Object.fromEntries(Object.entries(budget).filter(([k, v]) => !(k === 'campagne' && v === null)))
  return { ...compact, initiatives: budget['initiatives'].map((i: unknown) => (estObjet(i) ? Object.fromEntries(Object.entries(i).filter(([k, v]) => !(OMISES_SI_NULLES.has(k) && v === null))) : i)) }
}
const sansDefautsCliche = (valeur: unknown): unknown =>
  estObjet(valeur)
    ? Object.fromEntries(Object.entries(valeur).filter(([cle, v]) => !(cle in DEFAUTS_CLICHE && DEFAUTS_CLICHE[cle] === v)).map(([cle, v]) => [cle, cle === 'budget' ? sansRetenueNulle(v) : v]))
    : valeur

/**
 * Documents écrits une fois (`compositions/`, `cliches/`) : en-tête YAML `snake_case`, rien d'autre. Écriture **exclusive** (fichier
 * temporaire puis `link`, qui échoue si la cible existe : jamais d'écrasement, même en concurrence). Jamais modifiés, jamais supprimés,
 * jamais vus par l'observateur ni par l'index : un cliché n'est pas source de vérité (RG-SCN-04). Le chemin dérive d'un ID validé par son
 * motif ; un lien symbolique n'est jamais suivi ; un fichier illisible n'est ni servi ni réparé.
 */
export class DepotDocumentsFigesFichiers<T extends { readonly id: string }> implements DepotDocumentsFiges<T> {
  readonly #racine: string
  readonly #dossier: 'compositions' | 'cliches'
  readonly #schema: SchemaDocument<T>

  constructor(racine: string, dossier: 'compositions' | 'cliches', schema: SchemaDocument<T>) {
    this.#racine = racine
    this.#dossier = dossier
    this.#schema = schema
  }

  #chemin(id: string): string | null {
    return ID_DOCUMENT_FIGE.test(id) ? sousRacine(this.#racine, this.#dossier, `${id}.md`) : null
  }

  async #lireFichier(id: string): Promise<T | undefined> {
    const chemin = this.#chemin(id)
    if (chemin === null) return undefined
    try {
      const stat = await lstat(chemin)
      if (!stat.isFile() || stat.size > TAILLE_MAX) return undefined
      const texte = (await readFile(chemin, 'utf8')).replaceAll('\r\n', '\n')
      if (!texte.startsWith(DELIMITEUR)) return undefined
      const fin = texte.indexOf(`\n${DELIMITEUR}`, DELIMITEUR.length - 1)
      if (fin === -1) return undefined
      const brut: unknown = parse(texte.slice(DELIMITEUR.length, fin + 1), { schema: 'core' })
      const lu = this.#schema.safeParse(versCamelCase(brut))
      return lu.success && lu.data.id === id ? lu.data : undefined
    } catch {
      return undefined
    }
  }

  async lire(id: string): Promise<T | undefined> {
    return this.#lireFichier(id)
  }

  async lister(): Promise<readonly T[]> {
    const dossier = sousRacine(this.#racine, this.#dossier)
    if (dossier === null) return []
    const noms = (await readdir(dossier).catch(() => [] as string[])).filter((n) => n.endsWith('.md')).map((n) => n.slice(0, -3)).filter((id) => ID_DOCUMENT_FIGE.test(id)).sort((x, y) => Number(x > y) - Number(x < y))
    const documents: T[] = []
    for (const id of noms) {
      const d = await this.#lireFichier(id)
      if (d !== undefined) documents.push(d)
    }
    return documents
  }

  async ajouter(document: T): Promise<Result<T, ErreurFige>> {
    const chemin = this.#chemin(document.id)
    const dossier = sousRacine(this.#racine, this.#dossier)
    if (chemin === null || dossier === null) return err({ code: 'chemin_hors_racine', id: document.id })
    const valide = this.#schema.safeParse(document)
    if (!valide.success) return err({ code: 'fichier_invalide', id: document.id, detail: 'schema_invalide' })
    await mkdir(dossier, { recursive: true })
    const temporaire = `${chemin}.${randomUUID()}.tmp`
    await writeFile(temporaire, `${DELIMITEUR}${stringify(versSnakeCase(this.#dossier === 'cliches' ? sansDefautsCliche(valide.data) : valide.data), { schema: 'core', lineWidth: 0 })}${DELIMITEUR}`, { encoding: 'utf8', flag: 'wx' })
    try {
      await link(temporaire, chemin)
    } catch (e) {
      if ((e as { code?: string }).code === 'EEXIST') return err({ code: 'objet_deja_existant', id: document.id })
      throw e
    } finally {
      await unlink(temporaire).catch(() => undefined)
    }
    return ok(valide.data)
  }
}
