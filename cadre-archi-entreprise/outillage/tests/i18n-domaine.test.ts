import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { StatutDecision, StatutApplication, StatutCapacite, StatutEnjeu, StatutGap, StatutInitiative, StatutNc, StatutRegle, StatutInstance, StatutExercice, StatutTechnologie, StatutEvaluation, TYPES_OBJET, type TypeObjet } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'

/**
 * Garde-fou entre le domaine et le front : le front n'a pas le droit d'importer le domaine,
 * donc c'est ici que l'on vérifie que chaque code neutre de statut a son libellé français (et rien de plus).
 */
const STATUTS = {
  regle: StatutRegle,
  enjeu: StatutEnjeu,
  capacite: StatutCapacite,
  gap: StatutGap,
  application: StatutApplication,
  initiative: StatutInitiative,
  decision: StatutDecision,
  instance: StatutInstance,
  exercice: StatutExercice,
  nc: StatutNc,
  technologie: StatutTechnologie,
  evaluation: StatutEvaluation,
} as const satisfies Record<TypeObjet, { readonly options: readonly string[] }>

const libelles = JSON.parse(
  readFileSync(fileURLToPath(new URL('../../packages/front/locales/fr/statut.json', import.meta.url)), 'utf8'),
) as Record<string, Record<string, string>>

describe('libellés de statut ↔ énumérations du domaine', () => {
  it('couvre exactement les types d’objet', () => {
    // `scenario` : type retiré du domaine par UX-E12-L3 (back) ; son libellé part avec les pages du front (commit 6 du LLD).
    expect(Object.keys(libelles).filter((t) => t !== 'scenario').sort()).toEqual([...TYPES_OBJET].sort())
  })

  it.each(TYPES_OBJET)('%s : un libellé non vide par code, et aucun libellé orphelin', (type) => {
    const codes = STATUTS[type].options
    const traduits = libelles[type] ?? {}
    for (const code of codes) expect(traduits[code], `statut.${type}.${code}`).toMatch(/\S/)
    expect(Object.keys(traduits).sort()).toEqual([...codes].sort())
  })
})
