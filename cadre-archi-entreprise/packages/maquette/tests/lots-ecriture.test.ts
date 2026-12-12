import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Lot = { id: string; modifieLe: string; statut: string; simulation: { statut: string; code: string | null }[]; resultats: { statut: string }[] }

describe('faux serveur : lots d\'écriture (vraies commandes)', () => {
  it('porte un lot à valider dont une ligne est refusée ; la validation puis l\'application écrivent les lignes prêtes', async () => {
    const s = creerFauxServeur()
    const lots = await s.fetcher<Lot[]>('/api/lots-ecriture')
    expect(lots).toHaveLength(1)
    expect(lots[0]?.simulation.map((l) => l.statut)).toEqual(['ok', 'ok', 'ok', 'refuse'])
    const id = lots[0]?.id ?? ''
    await s.fetcher('/api/commandes/validerLot', { method: 'POST', body: { id, vu: { modifieLe: lots[0]?.modifieLe, operations: 4 } } })
    const fini = await s.fetcher<Lot>('/api/commandes/appliquerLot', { method: 'POST', body: { id } })
    expect(fini.statut).toBe('applique_partiel')
    expect(fini.resultats.map((r) => r.statut)).toEqual(['applique', 'applique', 'applique'])
  })

  it('un lecteur n\'a aucun lot', async () => {
    const s = creerFauxServeur()
    s.definirRole('lecteur')
    await expect(s.fetcher('/api/lots-ecriture')).rejects.toBeDefined()
  })
})
