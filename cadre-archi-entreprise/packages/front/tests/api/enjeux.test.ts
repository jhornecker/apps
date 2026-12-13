import { describe, expect, it } from 'vitest'
import { creerApiEnjeux } from '~/api/enjeux'
import { transportMemoire } from '../socle/transport-memoire'

describe('client enjeux', () => {
  it('lit l’arbre, les enjeux servis (identifiant encodé) et la matrice des gaps avec ses critères', async () => {
    const t = transportMemoire()
    const api = creerApiEnjeux(t)
    await api.lireArbreEnjeux()
    await api.lireEnjeuxServis({ initiative: 'INI-001' })
    await api.lireEnjeuxServis({ initiative: 'a/b' })
    await api.lireMatriceGaps({ requete: '' })
    await api.lireMatriceGaps({ requete: 'colonnes=toutes&portee=non_traites' })
    expect(t.appels.map((a) => `${a.methode} ${a.chemin}`)).toEqual([
      'GET enjeux/arbre',
      'GET enjeux-servis?initiative=INI-001',
      'GET enjeux-servis?initiative=a%2Fb',
      'GET matrice-gaps',
      'GET matrice-gaps?colonnes=toutes&portee=non_traites',
    ])
  })

  it('envoie chaque commande en POST avec son corps tel quel', async () => {
    const t = transportMemoire()
    const api = creerApiEnjeux(t)
    const valeurs = { libelle: 'Taux', mode: 'saisi', unite: 'pourcentage', depart: 10, actuel: 20, cible: 90, calcul: null } as const
    await api.creerEnjeu({ niveau: 'strategique', titre: 'Cap 2030', horizon: 2030 })
    await api.creerEnjeu({ niveau: 'operationnel', strategique: 'ENJ-01', titre: 'Réduire la dette', porteur: { annuaire: 'u-ines' } })
    await api.creerGap({ titre: 'Écart', priorite: 'haute', etatActuel: 'a', etatCible: 'b', enjeu: 'ENJ-02', echeance: '2027-12-31' })
    await api.ajouterResultatCle({ enjeu: 'ENJ-02', ...valeurs })
    await api.modifierResultatCle({ enjeu: 'ENJ-02', resultat: 'KR-1', ...valeurs })
    expect(t.appels.map((a) => [a.methode, a.chemin, a.corps])).toEqual([
      ['POST', 'commandes/creerEnjeu', { niveau: 'strategique', titre: 'Cap 2030', horizon: 2030 }],
      ['POST', 'commandes/creerEnjeu', { niveau: 'operationnel', strategique: 'ENJ-01', titre: 'Réduire la dette', porteur: { annuaire: 'u-ines' } }],
      ['POST', 'commandes/creerGap', { titre: 'Écart', priorite: 'haute', etatActuel: 'a', etatCible: 'b', enjeu: 'ENJ-02', echeance: '2027-12-31' }],
      ['POST', 'commandes/ajouterResultatCle', { enjeu: 'ENJ-02', ...valeurs }],
      ['POST', 'commandes/modifierResultatCle', { enjeu: 'ENJ-02', resultat: 'KR-1', ...valeurs }],
    ])
  })
})
