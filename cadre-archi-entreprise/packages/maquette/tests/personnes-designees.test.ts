import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

// Annuaire partout (LLD annuaire-partout § 4) : la recherche d'une personne à désigner passe par le faux serveur, avec la vraie logique. Données fictives.
type Resultat = { personnes: { id: string; nom: string; direction: string | null }[]; annuaireActif: boolean }

describe('maquette : personnes désignées', () => {
  it('recherche dans l\'annuaire de la maquette : sans casse ni accents, nom et direction seulement', async () => {
    const s = creerFauxServeur()
    const r = await s.fetcher<Resultat>('/api/personnes/recherche?q=ines')
    expect(r).toEqual({ personnes: [{ id: 'u-ines', nom: 'Inès Roux', direction: null }], annuaireActif: true })
    const lef = await s.fetcher<Resultat>('/api/personnes/recherche?q=LEF%C3%88VRE')
    expect(lef.personnes).toEqual([{ id: 'c.lefevre', nom: 'Chloé Lefèvre', direction: 'Direction commerciale' }])
    expect(JSON.stringify(await s.fetcher('/api/personnes/recherche?q=mar'))).not.toMatch(/@|adresse|"role"/)
  })
  it('refuse une recherche trop courte (400) ; au plus 10 résultats', async () => {
    const s = creerFauxServeur()
    await expect(s.fetcher('/api/personnes/recherche?q=a')).rejects.toMatchObject({ statusCode: 400 })
    expect((await s.fetcher<Resultat>('/api/personnes/recherche?q=an')).personnes.length).toBeLessThanOrEqual(10)
  })
  it('désigner un porteur de l\'annuaire : la fiche rend la forme annuaire et le nom, la liste le nom', async () => {
    const s = creerFauxServeur()
    await s.fetcher('/api/commandes/modifierObjet', { method: 'POST', body: { id: 'ENJ-01', champs: { porteur: { annuaire: 'u-ines' } } } })
    const fiche = await s.fetcher<{ objet: { porteur: unknown }; noms: Record<string, { nom: string }> }>('/api/objets/ENJ-01')
    expect(fiche.objet.porteur).toEqual({ annuaire: 'u-ines' })
    expect(fiche.noms['u-ines']?.nom).toBe('Inès Roux')
    const liste = await s.fetcher<{ id: string; extrait: Record<string, unknown>; designees: Record<string, string> }[]>('/api/objets?type=enjeu')
    const ligne = liste.find((l) => l.id === 'ENJ-01')
    expect(ligne?.extrait['porteur']).toBe('Inès Roux')
    expect(ligne?.designees).toEqual({ porteur: 'u-ines' })
    // Les personnes du jeu sont en forme annuaire (nom en clair dans la liste) ; une direction du jeu reste un texte libre.
    expect(liste.find((l) => l.id === 'ENJ-02')?.designees).toEqual({ porteur: 'k.leroy' })
    expect(liste.find((l) => l.id === 'ENJ-02')?.extrait['porteur']).toBe('Karine Leroy')
  })
})
