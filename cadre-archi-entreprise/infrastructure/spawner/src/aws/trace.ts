import type { PortAws } from './port.ts'

/**
 * Enveloppe le port AWS pour journaliser CHAQUE appel, étape par étape : début, fin avec durée, ou erreur complète
 * (nom, message, code et statut AWS). Seuls les arguments texte (code client, noms) sont journalisés : jamais les
 * objets, qui peuvent porter des secrets ou des définitions entières.
 */
const detailErreur = (e: unknown): string => {
  if (!(e instanceof Error)) return 'erreur inconnue'
  const meta = (e as { $metadata?: { httpStatusCode?: number; requestId?: string } }).$metadata
  const code = (e as { Code?: string; code?: string }).Code ?? (e as { code?: string }).code
  return [e.name, e.message.slice(0, 600), code !== undefined ? `code=${code}` : '', meta?.httpStatusCode !== undefined ? `http=${String(meta.httpStatusCode)}` : '', meta?.requestId !== undefined ? `requete=${meta.requestId}` : '']
    .filter((p) => p !== '')
    .join(' | ')
}

export const tracerPort = (port: PortAws, ecrire: (ligne: string) => void, ecrireErreur: (ligne: string) => void, maintenant: () => number = Date.now): PortAws => {
  const entrees = Object.entries(port) as [string, (...args: unknown[]) => Promise<unknown>][]
  const enveloppe = entrees.map(([nom, f]) => {
    const g = async (...args: unknown[]): Promise<unknown> => {
      const lisibles = args.filter((a): a is string => typeof a === 'string').join(' ')
      const debut = maintenant()
      ecrire(`[aws] ${nom}${lisibles !== '' ? ` ${lisibles}` : ''} : début`)
      try {
        const r = await f(...args)
        ecrire(`[aws] ${nom}${lisibles !== '' ? ` ${lisibles}` : ''} : ok en ${String(maintenant() - debut)} ms`)
        return r
      } catch (e) {
        ecrireErreur(`[aws] ${nom}${lisibles !== '' ? ` ${lisibles}` : ''} : ÉCHEC en ${String(maintenant() - debut)} ms : ${detailErreur(e)}`)
        throw e
      }
    }
    return [nom, g] as const
  })
  return Object.fromEntries(enveloppe) as unknown as PortAws
}
