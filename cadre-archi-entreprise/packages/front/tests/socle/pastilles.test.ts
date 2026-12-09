// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { pastilleModifiable } from '~/utils/edition'
import { construireFiche } from '~/utils/fiches/construire'

const objet = { id: 'INI-007', type: 'initiative', titre: 'Entrepôt', statut: 'en_instruction', categorie: 'nouveau_produit', classement: 'cible' } as never

describe('pastilles de bandeau modifiables', () => {
  it('un champ à choix annoncé modifiable se change d\'un clic, par la commande de modification du type', () => {
    const p = pastilleModifiable('initiative', 'categorie', ['titre', 'categorie'], true)
    expect(p?.options).toEqual(['nouveau_produit', 'evolution', 'remplacement', 'tactique'])
    expect(p?.ecrire(objet, 'evolution', 'e1')).toEqual({ commande: 'modifierObjet', corps: { id: 'INI-007', champs: { categorie: 'evolution' }, empreinte: 'e1' } })
  })
  it('champ non annoncé modifiable (rôle, état) : simple pastille', () => {
    expect(pastilleModifiable('initiative', 'categorie', [], true)).toBeUndefined()
    expect(pastilleModifiable('initiative', 'completude', ['categorie'], true)).toBeUndefined()
  })
  it('classement : commande dédiée, architecte seulement', () => {
    const p = pastilleModifiable('initiative', 'classement', ['categorie'], true)
    expect(p?.ecrire(objet, 'tactique', null)).toEqual({ commande: 'classerInitiative', corps: { id: 'INI-007', classement: 'tactique' } })
    expect(pastilleModifiable('initiative', 'classement', ['categorie'], false)).toBeUndefined()
    expect(pastilleModifiable('initiative', 'classement', [], true)).toBeUndefined()
  })
  it('priorité : commande dédiée, seulement quand le serveur annonce `priorite` modifiable (sans contrôle de rôle côté front)', () => {
    const p = pastilleModifiable('initiative', 'priorite', ['categorie', 'priorite'], false)
    expect(p?.options).toEqual(['p1', 'p2', 'p3'])
    expect(p?.ecrire(objet, 'p2', null)).toEqual({ commande: 'definirPriorite', corps: { id: 'INI-007', priorite: 'p2' } })
    expect(pastilleModifiable('initiative', 'priorite', ['categorie'], true)).toBeUndefined()
    expect(pastilleModifiable('initiative', 'priorite', [], true)).toBeUndefined()
  })
  it('règle : niveau et force par la commande dédiée (champs à plat)', () => {
    const p = pastilleModifiable('regle', 'force', ['force'], true)
    expect(p?.ecrire({ id: 'REG-SAAS-02', type: 'regle' } as never, 'recommandee', null)).toEqual({ commande: 'modifierRegle', corps: { id: 'REG-SAAS-02', force: 'recommandee' } })
  })
  it('les lignes de liens portent les statuts atteignables de leur cible', () => {
    const f = construireFiche({
      objet: { id: 'ADR-001', type: 'decision', titre: 'x', statut: 'soumise' },
      sortants: [{ lien: { type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' }, cible: { id: 'REG-SAAS-02', type: 'regle', titre: 'R', statut: 'brouillon', statutsAtteignables: ['active', 'retiree'] } }],
      entrants: [],
    })
    expect(f.sections.find((s) => s.cle === 'sortant_agit_sur')?.lignes[0]?.atteignables).toEqual(['active', 'retiree'])
  })
})
