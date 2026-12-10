import { describe, expect, it } from 'vitest'
import { composer } from '../src/composition.ts'

const architecte = { utilisateur: () => ({ id: 'a.durand', roles: ['architecte'] as const }) }

describe('maquette : équipes avec coût et période, écart avec la capacité fixée', () => {
  it('les trois états cohabitent : Digital tout saisi, Finance coût partiel, Data et Socle sans coût', async () => {
    const m = await composer()
    const lire = async (trimestre: string) => (await m.routeur.appeler('GET', `/equipes/ecart?trimestre=${trimestre}`, undefined, architecte))?.corps as { portefeuilles: { portefeuille: string; statut: string; coutTrimestre: number | null; capaciteTrimestre: number | null }[]; horsTrimestre: string[] }
    const t2 = await lire('2027-T2')
    const par = Object.fromEntries(t2.portefeuilles.map((p) => [p.portefeuille, p]))
    expect(par['digital']).toMatchObject({ coutTrimestre: 75_000 }) // Portail démarre T3
    expect(par['digital']).toMatchObject({ statut: 'disponible' })
    expect(par['finance']?.statut).toBe('cout_non_renseigne') // Facturation sans coût
    expect(par['data']?.statut).toBe('cout_non_renseigne') // équipe Data sans coût
    expect(t2.horsTrimestre).toContain('portail')
    expect((await lire('2027-T3')).portefeuilles.find((p) => p.portefeuille === 'digital')?.coutTrimestre).toBe(195_000)
    expect((await lire('2027-T3')).portefeuilles.find((p) => p.portefeuille === 'digital')?.statut).toBe('depassement')
  })
})
