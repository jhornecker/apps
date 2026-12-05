import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { CHAMPS_SUIVIS } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { ACTIONS_BUDGET } from '../src/historique/usecases.ts'

// Libellés de l'historique (UX-E04-F03) : chaque champ suivi et chaque action de l'extension Budget a son libellé dans `locales/fr` ; sans lui, l'écran
// afficherait le code neutre (« annotationArbitrage », « definirEtalement »).
const lire = (fichier: string): Record<string, Record<string, unknown>> => JSON.parse(readFileSync(fileURLToPath(new URL(`../../front/locales/fr/${fichier}`, import.meta.url)), 'utf8')) as Record<string, Record<string, unknown>>
const historique = lire('historique.json')
const fiche = lire('fiche.json')
// Champs structurés dont l'historique détaille les sous-champs (une ligne par portefeuille ou fonction) : leur libellé est celui des sous-champs.
const STRUCTURES = ['portefeuilles', 'transverses']

describe('libellés de l\'historique', () => {
  it('chaque champ suivi (initiative, exercice) a un libellé dans l\'historique ou la fiche', () => {
    const manquants = Object.entries(CHAMPS_SUIVIS).flatMap(([type, champs]) =>
      champs.filter((c) => !STRUCTURES.includes(c) && historique['champ']?.[c] === undefined && fiche['champ']?.[c] === undefined).map((c) => `${type}.${c}`))
    expect(manquants).toEqual([])
  })
  it('chaque action de l\'extension Budget a son libellé', () => {
    expect(ACTIONS_BUDGET.filter((a) => historique['action']?.[a] === undefined)).toEqual([])
  })
  it('les actions historisées hors extension Budget aussi', () => {
    for (const action of ['definirPriorite', 'restaurerVersion']) expect(historique['action']?.[action], action).toBeDefined()
  })
})
