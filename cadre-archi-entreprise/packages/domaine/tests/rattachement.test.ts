import { describe, expect, it } from 'vitest'
import { distanceEdition, etatRattachement, lireListeProduits, propositionProduit, rechercherProduits, suiviCoherent, vouliezVousDire } from '../src/index.ts'

// UX-E10-F15 : rattachement à endoflife.date. Liste de produits fictive.
const LISTE = ['apache-tomcat', 'node-red', 'nodejs', 'postgresql', 'redis', 'windows-server']

describe('UX-E10-F15 : état de rattachement', () => {
  it('calculé : produit → rattachée ; manuel → manuel ; rien → non rattachée', () => {
    expect(etatRattachement({ produitEndoflife: 'nodejs', suiviEndoflife: null })).toBe('rattachee')
    expect(etatRattachement({ produitEndoflife: null, suiviEndoflife: 'manuel' })).toBe('manuel')
    expect(etatRattachement({ produitEndoflife: null, suiviEndoflife: null })).toBe('non_rattachee')
  })
  it('produit et manuel s’excluent', () => {
    expect(suiviCoherent('nodejs', 'manuel')).toBe(false)
    expect(suiviCoherent('nodejs', null)).toBe(true)
    expect(suiviCoherent(null, 'manuel')).toBe(true)
  })
})

describe('UX-E10-F15 : liste officielle', () => {
  it('lit all.json, dédoublonne et trie ; un nom invalide rejette la liste entière', () => {
    expect(lireListeProduits(['redis', 'nodejs', 'redis'])).toEqual({ ok: true, valeur: ['nodejs', 'redis'] })
    expect(lireListeProduits(['nodejs', '../secret'])).toEqual({ ok: false, erreur: 'reponse_invalide' })
    expect(lireListeProduits({ produits: [] })).toEqual({ ok: false, erreur: 'reponse_invalide' })
    expect(lireListeProduits(Array.from({ length: 2001 }, (_, i) => `p${String(i)}`))).toEqual({ ok: false, erreur: 'reponse_invalide' })
  })
  it('distance d’édition', () => {
    expect(distanceEdition('nodejs', 'nodejs')).toBe(0)
    expect(distanceEdition('nodejsx', 'nodejs')).toBe(1)
    expect(distanceEdition('', 'abc')).toBe(3)
    expect(distanceEdition('kitten', 'sitting')).toBe(3)
  })
  it('recherche : préfixes puis contenus ; vide : rien', () => {
    expect(rechercherProduits(LISTE, 'node')).toEqual(['node-red', 'nodejs'])
    expect(rechercherProduits(LISTE, 'SERVER')).toEqual(['windows-server'])
    expect(rechercherProduits(LISTE, '  ')).toEqual([])
    expect(rechercherProduits(LISTE, 'e', 2)).toHaveLength(2)
  })
  it('« Vouliez-vous dire » : les plus proches d’une saisie inconnue, jamais pour un nom connu', () => {
    expect(vouliezVousDire(LISTE, 'nodejsx')).toEqual(['nodejs'])
    expect(vouliezVousDire(LISTE, 'postgres')).toEqual(['postgresql'])
    expect(vouliezVousDire(LISTE, 'nodejs')).toEqual([])
    expect(vouliezVousDire(LISTE, 'zzzzzzzz')).toEqual([])
  })
  it('proposition : vérifiée si dans la liste, sinon la plus proche ; liste absente : non vérifiée', () => {
    expect(propositionProduit('Node.js', LISTE)).toEqual({ produit: 'nodejs', verifie: true })
    expect(propositionProduit('Apache Tomcat', LISTE)).toEqual({ produit: 'apache-tomcat', verifie: true })
    expect(propositionProduit('PostgreSQ', LISTE)).toEqual({ produit: 'postgresql', verifie: true })
    expect(propositionProduit('Taurus', LISTE)).toBeNull()
    expect(propositionProduit('GED documentaire', null)).toEqual({ produit: 'ged-documentaire', verifie: false })
    expect(propositionProduit('—', null)).toBeNull()
  })
})
