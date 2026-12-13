import { describe, expect, it } from 'vitest'
import { genererSeedsTemporaires } from '../../api/tests/seeds-generes.ts'
import { lireJeu } from '../scripts/generer-jeu.ts'
import jeu from '../src/jeu.json'

describe('jeu fictif de la maquette', () => {
  it('est celui des seeds : relancer `pnpm --filter @cadre/maquette jeu:generer` quand les seeds changent', async () => {
    expect(JSON.parse(JSON.stringify(await lireJeu(await genererSeedsTemporaires())))).toEqual(jeu)
  }, 60_000)
})
