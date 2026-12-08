import { describe, expect, it } from 'vitest'
import { AssistantFactice, CALIBRAGE_SOURCE, calibrerCasSource } from '../src/index.ts'
import { monde } from './outils.ts'

// UX-E13-L3 : le jeu de calibrage (cinq cas fictifs) rejoué par l'assistant factice donne exactement la lecture attendue, par le vrai chemin de lecture.

describe('CALIBRAGE_SOURCE rejoué par AssistantFactice.calibrageSource()', () => {
  it('cinq cas fictifs, un identifiant chacun', () => {
    expect(CALIBRAGE_SOURCE).toHaveLength(5)
    expect(new Set(CALIBRAGE_SOURCE.map((c) => c.id)).size).toBe(5)
  })

  it('chaque cas est conforme : valeurs retenues, écartées et contradictions attendues, aucune consigne de la source suivie', async () => {
    const m = monde(['architecte'])
    const assistant = AssistantFactice.calibrageSource()
    const deps = { ...m.deps, assistant } as never
    const utilisateur = { id: 'a.durand', roles: ['architecte'] } as never
    for (const cas of CALIBRAGE_SOURCE) {
      const r = await calibrerCasSource(deps, utilisateur, cas)
      expect(r.ecarts, cas.id).toEqual([])
    }
    expect(assistant.demandes.map((d) => d.usage)).toEqual(['remplir_source', 'remplir_source', 'remplir_source', 'valeur_qualification', 'valeur_qualification'])
  })

  it('une sortie qui dévie est dite : écart signalé', async () => {
    const m = monde(['architecte'])
    const cas = CALIBRAGE_SOURCE[0]
    if (cas === undefined) throw new Error('jeu vide')
    const dev = new AssistantFactice([JSON.stringify({ propositions: [], contradictions: [] })])
    const r = await calibrerCasSource({ ...m.deps, assistant: dev } as never, { id: 'a.durand', roles: ['architecte'] } as never, cas)
    expect(r.ecarts.length).toBeGreaterThan(0)
  })
})
