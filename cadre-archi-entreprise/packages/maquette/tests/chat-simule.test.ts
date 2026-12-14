import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Conv = { id: string; fichiers: { id: string; nom: string; retireLe: string | null; caracteres: number }[] }
const lire = (s: ReturnType<typeof creerFauxServeur>) => s.fetcher<Conv>('/api/chat/conversations/CNV-1')
const retirer = (s: ReturnType<typeof creerFauxServeur>, fichier: string) =>
  s.fetcher('/api/commandes/retirerFichierChat', { method: 'POST', body: { conversation: 'CNV-1', fichier } })

describe('assistant simulé : retrait d\'un fichier (§ 22)', () => {
  it('l\'assistant est actif et la conversation porte deux fichiers actifs et un retiré', async () => {
    const s = creerFauxServeur()
    expect(await s.fetcher<{ actif: boolean }>('/api/chat/etat')).toMatchObject({ actif: true })
    const c = await lire(s)
    expect(c.fichiers.map((f) => [f.id, f.retireLe === null])).toEqual([['F1', true], ['F2', true], ['F3', false]])
  })

  it('retire un fichier : le rang et le nom restent, le contenu disparaît ; idempotent', async () => {
    const s = creerFauxServeur()
    await retirer(s, 'F1')
    const premier = (await lire(s)).fichiers[0]
    expect(premier).toMatchObject({ id: 'F1', nom: 'parc-applicatif-2026.xlsx', caracteres: 0 })
    expect(premier?.retireLe).not.toBeNull()
    await retirer(s, 'F1')
    expect((await lire(s)).fichiers[0]?.retireLe).toBe(premier?.retireLe)
  })

  it('un rang retiré n\'est pas réutilisé et ne compte plus dans le plafond de 3 fichiers actifs', async () => {
    const s = creerFauxServeur()
    const deposer = (nom: string) => s.fetcher<{ id: string }>('/api/commandes/deposerFichierChat', { method: 'POST', body: { conversation: 'CNV-1', nom, contenuBase64: 'eA==' } })
    expect((await deposer('a.csv')).id).toBe('F4')
    await expect(deposer('b.csv')).rejects.toMatchObject({ statusCode: 400 })
    await retirer(s, 'F1')
    expect((await deposer('b.csv')).id).toBe('F5')
  })

  it('refuse un fichier inconnu (404) et un lecteur (403)', async () => {
    const s = creerFauxServeur()
    await expect(retirer(s, 'F9')).rejects.toMatchObject({ statusCode: 404 })
    s.definirRole('lecteur')
    await expect(retirer(s, 'F1')).rejects.toMatchObject({ statusCode: 403 })
  })
})
