import { describe, expect, it } from 'vitest'
import { messages } from '~/i18n/messages'

/**
 * Codes neutres de statut, recopiés des « Schémas YAML du MVP » (docs/spec.md).
 * À rebrancher sur les énumérations zod du domaine dès MVP-E02-F02 (via les contrats d'API).
 */
const CODES = {
  regle: ['brouillon', 'active', 'retiree'],
  enjeu: ['propose', 'valide', 'abandonne'],
  gap: ['ouvert', 'couvert', 'resorbe', 'abandonne'],
  application: ['actuelle', 'cible', 'a_decommissionner', 'decommissionnee'],
  initiative: ['brouillon', 'en_qualification', 'en_instruction', 'en_arbitrage', 'decidee', 'en_realisation', 'cloturee', 'abandonnee'],
  adr: ['brouillon', 'propose', 'accepte', 'refuse', 'remplace', 'deprecie'],
  revue: ['planifiee', 'ordre_du_jour_valide', 'tenue', 'close'],
  nc: ['ouverte', 'acceptee', 'en_remediation', 'levee'],
} as const

describe('libellés des statuts', () => {
  const statut = messages['fr']?.['statut']

  it.each(Object.entries(CODES))('chaque code de %s a un libellé non vide en français', (type, codes) => {
    expect(typeof statut).toBe('object')
    const libelles = (statut as Record<string, Record<string, string>>)[type] ?? {}
    for (const code of codes) expect(libelles[code], `statut.${type}.${code}`).toMatch(/\S/)
    expect(Object.keys(libelles).sort()).toEqual([...codes].sort())
  })
})
