import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Fetcher = ReturnType<typeof creerFauxServeur>['fetcher']
const ecrire = (s: { fetcher: Fetcher }, nom: string, corps: unknown) => s.fetcher(`/api/commandes/${nom}`, { method: 'POST', body: corps })

describe('faux serveur : rôles de la session fictive', () => {
  it('la session et /moi suivent le rôle choisi', async () => {
    const s = creerFauxServeur()
    s.definirRole('lecteur')
    expect(await s.fetcher('/api/moi')).toEqual({ id: expect.any(String), roles: ['lecteur'] })
    expect(await s.fetcher('/auth/session')).toMatchObject({ utilisateur: { nom: 'Lecteur (maquette)' } })
    s.reinitialiser()
    expect(s.roleCourant()).toBe('architecte')
  })
  it('un lecteur lit mais n’écrit pas (non_autorise, comme le vrai back) et ne reçoit aucun droit de modification', async () => {
    const s = creerFauxServeur('lecteur')
    const fiche = await s.fetcher<{ modifiable: string[]; liensGerables: unknown[]; statutsAtteignables: string[] }>('/api/objets/APP-001')
    expect(fiche.modifiable).toEqual([])
    expect(fiche.statutsAtteignables).toEqual([])
    await expect(ecrire(s, 'mettreAJourApplication', { id: 'APP-001', version: '1' })).rejects.toMatchObject({ statusCode: 403, data: { erreur: { code: 'non_autorise' } } })
    await expect(ecrire(s, 'ajouterCommentaire', { id: 'APP-001', texte: 'x' })).rejects.toMatchObject({ statusCode: 403 })
    await expect(s.fetcher('/api/commandes/modifierPortefeuille', { method: 'POST', body: { code: 'data', libelle: 'X', proprietaire: null, instance: null, plafondP1: 1 } })).rejects.toMatchObject({ statusCode: 403 })
    await expect(ecrire(s, 'creerPortefeuille', { code: 'essai', libelle: 'Essai' })).rejects.toMatchObject({ statusCode: 403 })
  })
})
