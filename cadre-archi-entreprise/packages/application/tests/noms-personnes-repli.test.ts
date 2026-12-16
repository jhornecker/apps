import { describe, expect, it } from 'vitest'
import { nomDepuisIdentifiant } from '@cadre/domaine'
import { NomsPersonnesAvecSecours, NomsPersonnesRepli, NomsPersonnesSessions } from '../src/index.ts'

describe('noms de repli sans annuaire', () => {
  it('lit le nom dans un identifiant nominatif', () => {
    expect(nomDepuisIdentifiant('dr.lacroix')).toBe('Dr Lacroix')
    expect(nomDepuisIdentifiant('a.durand')).toBe('A. Durand')
    expect(nomDepuisIdentifiant('jean-marc.petit')).toBe('Jean Marc Petit')
  })

  it('laisse les identifiants opaques tels quels', () => {
    expect(nomDepuisIdentifiant('systeme')).toBeUndefined()
    expect(nomDepuisIdentifiant('b5c1-0f3a')).toBeUndefined()
    expect(nomDepuisIdentifiant('u.1')).toBeUndefined()
  })

  it('rend « Cadre » pour l’acteur technique et omet les inconnus', async () => {
    const r = await new NomsPersonnesRepli().noms(['dr.lacroix', 'systeme', 'opaque'])
    expect(r).toEqual({ 'dr.lacroix': { nom: 'Dr Lacroix', direction: null }, systeme: { nom: 'Cadre', direction: null } })
  })

  it('nomme la personne connectée par le nom de son jeton quand l’identifiant est opaque', async () => {
    const sessions = new NomsPersonnesSessions()
    sessions.retenir({ id: 'nmVg0hBrZC0_cOGe', roles: [], nom: 'Jean Hornecker' })
    sessions.retenir({ id: 'b5c1-0f3a', roles: [] })
    const r = await new NomsPersonnesAvecSecours(new NomsPersonnesRepli(), sessions).noms(['nmVg0hBrZC0_cOGe', 'b5c1-0f3a', 'dr.lacroix'])
    expect(r).toEqual({ 'nmVg0hBrZC0_cOGe': { nom: 'Jean Hornecker', direction: null }, 'dr.lacroix': { nom: 'Dr Lacroix', direction: null } })
  })
})
