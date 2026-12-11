import { appendFile, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { z } from 'zod'

/**
 * Journal du hub : `<racine>/journal/hub.jsonl`, en AJOUT SEUL (une ligne JSON par événement : quand, qui, client, action,
 * détail). Aucune route ne modifie ni n'efface une ligne. Jamais de valeur de secret : seuls des noms et des états.
 */

export const schemaEntree = z.strictObject({
  quand: z.iso.datetime(),
  qui: z.strictObject({ type: z.enum(['operateur', 'cadre', 'planificateur', 'hub']), id: z.string().max(200), nom: z.string().max(200).optional() }),
  client: z.string().max(60),
  action: z.string().max(60),
  detail: z.string().max(1000),
})
export type EntreeJournal = z.output<typeof schemaEntree>

export type Journal = {
  readonly ajouter: (e: Omit<EntreeJournal, 'quand'>) => Promise<void>
  readonly lire: () => Promise<readonly EntreeJournal[]>
}

export const fichierJournal = (racine: string): string => join(racine, 'journal', 'hub.jsonl')

/** Une ligne = un événement : retours à la ligne neutralisés pour que le fichier reste lisible ligne par ligne. */
const nettoyer = (t: string): string => t.replace(/[\r\n]+/g, ' ').slice(0, 1000)

export const journalFichier = (racine: string, maintenant: () => Date): Journal => ({
  ajouter: async (e) => {
    const entree: EntreeJournal = { quand: maintenant().toISOString(), qui: e.qui, client: e.client, action: e.action, detail: nettoyer(e.detail) }
    await mkdir(join(racine, 'journal'), { recursive: true, mode: 0o750 })
    // flag « a » : ajout seul, jamais de réécriture.
    await appendFile(fichierJournal(racine), `${JSON.stringify(entree)}\n`, { mode: 0o640, flag: 'a' })
  },
  lire: async () => {
    let texte: string
    try {
      texte = await readFile(fichierJournal(racine), 'utf8')
    } catch {
      return []
    }
    const sortie: EntreeJournal[] = []
    for (const ligne of texte.split('\n')) {
      if (ligne.trim() === '') continue
      try {
        const r = schemaEntree.safeParse(JSON.parse(ligne))
        if (r.success) sortie.push(r.data)
      } catch {
        // ligne corrompue : ignorée à l'affichage, jamais réécrite
      }
    }
    return sortie
  },
})

/** Adresse masquée partiellement pour le journal : `so***@acme.exemple`. */
export const masquerAdresse = (adresse: string): string => {
  const [local = '', domaine = ''] = adresse.split('@')
  if (domaine === '') return '***'
  return `${local.slice(0, Math.min(2, Math.max(1, local.length - 1)))}***@${domaine}`
}
