import type { ContextePage } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { defautsContexte } from '../src/chat/creation/defauts-contexte.ts'
import { separerComplements } from '../src/chat/creation/complements.ts'

// UX-E13-L2, F05 (RG-CRE-02) : la page n'apporte un défaut que pour un champ absent ; fonctions pures.

const fiche = (objet: string, type: string): ContextePage => ({ page: 'fiche', objet, type, titre: 'T', statut: 's', onglet: null }) as ContextePage
const liste = (filtres: Record<string, string>): ContextePage => ({ page: 'liste', type: 'initiative', statut: null, filtres, nombre: 3, ignores: [] })

describe('defautsContexte : chaque ligne de RG-CRE-02', () => {
  it('fiche d\'initiative : NC rattachée (concerne), décision rattachée (initiative)', () => {
    expect(defautsContexte('nc', { titre: 'x' }, fiche('INI-004', 'initiative'))).toMatchObject({ champs: { titre: 'x', concerne: 'INI-004' }, poses: ['concerne'], infos: [{ code: 'valeur_du_contexte', parametres: { champ: 'concerne' } }] })
    expect(defautsContexte('decision', {}, fiche('INI-004', 'initiative')).champs).toEqual({ initiative: 'INI-004' })
  })
  it('fiche d\'application : NC rattachée ; fiche de règle : NC contre la règle', () => {
    expect(defautsContexte('nc', {}, fiche('APP-001', 'application')).champs).toEqual({ concerne: 'APP-001' })
    expect(defautsContexte('nc', {}, fiche('REG-SAAS-02', 'regle')).champs).toEqual({ regle: 'REG-SAAS-02' })
  })
  it('fiche de capacité : sous elle seulement si le niveau le permet', () => {
    expect(defautsContexte('capacite', { niveau: 'quartier' }, fiche('CAP-01', 'capacite'), { niveauParent: 'zone' }).champs).toMatchObject({ parent: 'CAP-01' })
    expect(defautsContexte('capacite', { niveau: 'capacite_metier' }, fiche('CAP-01', 'capacite'), { niveauParent: 'zone' }).poses).toEqual([])
    expect(defautsContexte('capacite', { niveau: 'quartier' }, fiche('CAP-01', 'capacite')).poses).toEqual([])
  })
  it('liste d\'initiatives filtrée : portefeuille et origine', () => {
    expect(defautsContexte('initiative', { titre: 'x' }, liste({ portefeuille: 'finance', origine: 'metier', categorie: 'evolution' })).champs).toEqual({ titre: 'x', portefeuille: 'finance', origine: 'metier' })
    expect(defautsContexte('nc', {}, liste({ portefeuille: 'finance' })).poses).toEqual([])
  })
  it('un champ déjà donné n\'est jamais écrasé ; page ignore, autre ou absente : aucun défaut', () => {
    expect(defautsContexte('nc', { concerne: 'APP-001' }, fiche('INI-004', 'initiative')).champs).toEqual({ concerne: 'APP-001' })
    expect(defautsContexte('initiative', { portefeuille: 'socle' }, liste({ portefeuille: 'finance' })).champs).toEqual({ portefeuille: 'socle' })
    for (const page of [{ page: 'ignore' }, { page: 'autre' }, null] as (ContextePage | null)[]) expect(defautsContexte('nc', {}, page).poses).toEqual([])
  })
  it('un lot ou un autre type de fiche n\'apporte rien', () => {
    expect(defautsContexte('nc', {}, fiche('INI-009-L1', 'lot')).poses).toEqual([])
    expect(defautsContexte('nc', {}, fiche('G-03', 'gap')).poses).toEqual([])
  })
})

describe('separerComplements : priorité et démarrage sortent de la création', () => {
  it('initiative : les deux champs deviennent des changements ; les autres types ne changent pas', () => {
    expect(separerComplements('initiative', { titre: 'x', priorite: 'p1', demarrage: '2027-T2' })).toEqual({ champs: { titre: 'x' }, complements: [{ champ: 'priorite', valeur: 'p1' }, { champ: 'demarrage', valeur: '2027-T2' }] })
    expect(separerComplements('gap', { priorite: 'haute' })).toEqual({ champs: { priorite: 'haute' }, complements: [] })
  })
})
