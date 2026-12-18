import type { DecisionId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { definirOptionsDecision } from '../src/commandes/revues-options.ts'
import { monde, objets } from './outils.ts'

const ADR = 'ADR-001' as DecisionId
const deps = (m: ReturnType<typeof monde>) => m.deps as never

describe('ajout d\'une option depuis le geste de décision', () => {
  it('accepte la liste telle que le front la renvoie, avec une option de plus', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.adr({
      typeDecision: 'arbitrage', statut: 'soumise', corps: 'x', compteurOptions: 2,
      options: [
        { id: 'O1', titre: 'Décaler', resume: '', recommandee: true, effet: { code: 'decaler', initiative: 'INI-001', jours: null, trimestres: 2 }, accepte: 'Un trimestre de plus', origine: 'calcul' },
        { id: 'O2', titre: 'Absorber', resume: '', recommandee: false, effet: { code: 'libre', initiative: null, jours: null, trimestres: null }, accepte: '', origine: 'personne' },
      ],
    }))
    const liste = [
      { id: 'O1', titre: 'Décaler', resume: '', recommandee: true, effet: { code: 'decaler', initiative: 'INI-001', jours: null, trimestres: 2 }, accepte: 'Un trimestre de plus', origine: 'calcul' },
      { id: 'O2', titre: 'Absorber', resume: '', recommandee: false, effet: { code: 'libre', initiative: null, jours: null, trimestres: null }, accepte: '', origine: 'personne' },
      { titre: 'Nouvelle option', origine: 'personne' },
    ]
    const r = await definirOptionsDecision(deps(m))({ decision: ADR, options: liste as never })
    expect(r).toMatchObject({ ok: true })
  })
})

describe('première option d\'une décision sans option', () => {
  it.each(['brouillon', 'soumise'] as const)('(%s) accepte une première option puis une deuxième', async (statut) => {
    const m = monde(['architecte'])
    await m.poser(objets.adr({ typeDecision: 'adr', statut, corps: 'x', options: [], compteurOptions: 0 }))
    const un = await definirOptionsDecision(deps(m))({ decision: ADR, options: [{ titre: 'Première', origine: 'personne' }] })
    expect(un).toMatchObject({ ok: true })
    const deux = await definirOptionsDecision(deps(m))({ decision: ADR, options: [{ id: 'O1' as never, titre: 'Première' }, { titre: 'Seconde', origine: 'personne' }] })
    expect(deux).toMatchObject({ ok: true })
  })
})
