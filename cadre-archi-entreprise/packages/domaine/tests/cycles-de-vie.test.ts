import { describe, expect, it } from 'vitest'
import { statutsDe, TRANSITIONS, transitionsPossibles, TYPES_OBJET, verifierTransition, type TypeObjet } from '../src/index.ts'

/** Statut initial de chaque type, pour vérifier que tous les statuts sont atteignables. */
const INITIAL: Record<TypeObjet, string> = {
  regle: 'brouillon', enjeu: 'propose', capacite: 'active', gap: 'ouvert', application: 'cible', initiative: 'brouillon', decision: 'brouillon', instance: 'planifiee', nc: 'ouverte', scenario: 'brouillon', exercice: 'ouvert', technologie: 'active', evaluation: 'brouillon',
}

const FINAUX: Record<TypeObjet, readonly string[]> = {
  regle: ['retiree'], enjeu: ['abandonne'], capacite: ['retiree'], gap: ['resorbe', 'abandonne'], application: ['decommissionnee'],
  initiative: ['cloturee', 'abandonnee'], decision: ['rejetee', 'remplacee', 'depreciee'], instance: ['close'], nc: ['levee'], scenario: ['archive'], exercice: ['clos'], technologie: [], evaluation: ['validee'],
}

describe.each(TYPES_OBJET)('cycle de vie : %s', (type) => {
  const statuts = statutsDe(type)

  it('la table couvre exactement les statuts du type', () => {
    expect(Object.keys(TRANSITIONS[type]).sort()).toEqual([...statuts].sort())
  })

  it('autorise ou refuse chacune des paires de statuts, avec le bon code d’erreur', () => {
    for (const de of statuts) {
      for (const vers of statuts) {
        const verdict = verifierTransition(type, de, vers)
        const attendu = de === vers || transitionsPossibles(type, de).includes(vers)
        expect(verdict.ok, `${type} ${de} → ${vers}`).toBe(attendu)
        if (!verdict.ok) expect(verdict.erreur).toEqual({ code: 'transition_interdite', type, de, vers })
      }
    }
  })

  it('les statuts finaux n’ont aucune issue ; les autres en ont au moins une', () => {
    for (const statut of statuts) {
      const issues = transitionsPossibles(type, statut)
      if (FINAUX[type].includes(statut)) expect(issues, statut).toEqual([])
      else expect(issues.length, statut).toBeGreaterThan(0)
    }
  })

  it('tous les statuts sont atteignables depuis le statut initial', () => {
    const atteints = new Set([INITIAL[type]])
    const file = [INITIAL[type]]
    while (file.length > 0) {
      const courant = file.shift() as string
      for (const suivant of transitionsPossibles(type, courant)) {
        if (!atteints.has(suivant)) {
          atteints.add(suivant)
          file.push(suivant)
        }
      }
    }
    expect([...atteints].sort()).toEqual([...statuts].sort())
  })

  it('refuse un statut inconnu, en entrée comme en sortie', () => {
    const premier = statuts[0] ?? ''
    expect(verifierTransition(type, premier, 'inexistant').ok).toBe(false)
    expect(verifierTransition(type, 'inexistant', premier).ok).toBe(false)
    expect(verifierTransition(type, 'inexistant', 'inexistant').ok).toBe(false)
  })

  it('rester sur le même statut n’est pas une transition', () => {
    for (const statut of statuts) expect(verifierTransition(type, statut, statut)).toEqual({ ok: true, valeur: statut })
  })
})

describe('transitions marquantes', () => {
  const refusees: ReadonlyArray<readonly [TypeObjet, string, string]> = [
    ['initiative', 'brouillon', 'decidee'],
    ['initiative', 'en_instruction', 'decidee'],
    ['initiative', 'decidee', 'en_instruction'],
    ['initiative', 'cloturee', 'en_realisation'],
    ['initiative', 'abandonnee', 'brouillon'],
    ['decision', 'brouillon', 'acceptee'],
    ['decision', 'acceptee', 'soumise'],
    ['decision', 'rejetee', 'acceptee'],
    ['decision', 'remplacee', 'acceptee'],
    ['nc', 'levee', 'ouverte'],
    ['nc', 'ouverte', 'ouverte2'],
    ['regle', 'retiree', 'active'],
    ['instance', 'close', 'tenue'],
    ['instance', 'planifiee', 'tenue'],
    ['gap', 'resorbe', 'ouvert'],
    ['enjeu', 'abandonne', 'valide'],
    ['application', 'decommissionnee', 'actuelle'],
  ]
  const acceptees: ReadonlyArray<readonly [TypeObjet, string, string]> = [
    ['initiative', 'en_arbitrage', 'decidee'],
    ['initiative', 'en_arbitrage', 'en_instruction'],
    ['initiative', 'en_realisation', 'abandonnee'],
    ['decision', 'soumise', 'acceptee'],
    ['decision', 'soumise', 'rejetee'],
    ['decision', 'acceptee', 'remplacee'],
    ['nc', 'acceptee', 'ouverte'],
    ['nc', 'en_remediation', 'levee'],
    ['instance', 'tenue', 'close'],
    ['application', 'a_decommissionner', 'decommissionnee'],
  ]
  it.each(refusees)('%s : %s → %s est refusé', (type, de, vers) => {
    expect(verifierTransition(type, de, vers).ok).toBe(false)
  })
  it.each(acceptees)('%s : %s → %s est autorisé', (type, de, vers) => {
    expect(verifierTransition(type, de, vers).ok).toBe(true)
  })
})
