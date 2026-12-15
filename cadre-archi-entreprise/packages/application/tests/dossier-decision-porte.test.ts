import { RevueIniId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { lireGesteDecision, lireSeanceGeste } from '../src/index.ts'
import { modifierRevue, preparerRevue } from '../src/commandes/revues-gestion.ts'
import { proposerDecisionRevue } from '../src/commandes/revues-decision.ts'
import { commeAdmin, INI, mondeRevues, SEANCE } from './revues-outils.ts'

// UX-E35-P1 : le dossier d'une décision de porte suit la règle de sa revue (LLD § 2.2), la même dans le geste et dans la séance.

const E1 = RevueIniId.parse('INI-001-E1')
const DUREE = { ecart: { dureeTrimestres: 2 } }

const porteB = async (seance: string | null = SEANCE) => {
  const m = await mondeRevues()
  const a = commeAdmin(m)
  const r = await preparerRevue(a)({ id: INI, type: 'b', ...(seance === null ? {} : { seance }), budgetPropose: DUREE })
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  const d = await proposerDecisionRevue(a)({ revue: E1, issue: 'go' })
  if (!d.ok) throw new Error(JSON.stringify(d.erreur))
  return { m, id: d.valeur.id }
}

describe('dossier d\'une porte B dans le geste (UX-E35 § 2.2)', () => {
  it('compte les pièces du recueil, la séance, le scénario O1 et la Design Authority ; nomme ce qui manque', async () => {
    const { m, id } = await porteB()
    const r = await lireGesteDecision(m.deps)({ id })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.valeur.dossier.complet).toBe(false)
    expect(r.valeur.dossier.manquants).toEqual(expect.arrayContaining(['hld', 'analyse_secu', 'design_authority']))
    expect(r.valeur.dossier.manquants).not.toContain('seance')
    expect(r.valeur.dossier.manquants).not.toContain('scenario')
    expect(r.valeur.dossier.manquants).not.toContain('decideur')
    expect(r.valeur.dossier.attendus).toBe(10)
  })

  it('sans séance planifiée, la séance manque ; une fois planifiée par modifierRevue, elle ne manque plus', async () => {
    const { m, id } = await porteB(null)
    const avant = await lireGesteDecision(m.deps)({ id })
    expect(avant.ok && avant.valeur.dossier.manquants).toContain('seance')
    expect((await modifierRevue(commeAdmin(m))({ revue: E1, seance: SEANCE })).ok).toBe(true)
    const apres = await lireGesteDecision(m.deps)({ id })
    expect(apres.ok && apres.valeur.dossier.manquants).not.toContain('seance')
    expect(apres.ok && apres.valeur.dossier.presents).toBeGreaterThan(avant.ok ? avant.valeur.dossier.presents : 99)
  })

  it('la séance sert la même valeur que le geste (une seule source)', async () => {
    const { m, id } = await porteB()
    const geste = await lireGesteDecision(m.deps)({ id })
    const seance = await lireSeanceGeste(m.deps)({ id: SEANCE })
    expect(geste.ok && seance.ok && seance.valeur.points[0]?.dossier).toEqual(geste.ok ? geste.valeur.dossier : null)
  })
})
