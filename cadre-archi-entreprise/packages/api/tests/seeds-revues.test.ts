import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { DepotFichiers } from '@cadre/adaptateur-fichiers'
import { lotsCouverts, revueFranchie, type Decision, type Initiative, type Instance } from '@cadre/domaine'

/**
 * UX-E21, R3 : les seeds portent leurs portes et revues au modèle des revues d'engagement, relus par le schéma strict du domaine (le dépôt de fichiers refuse un fichier invalide).
 */
const SEEDS = fileURLToPath(new URL('../../../seeds/referentiel', import.meta.url))
const depot = new DepotFichiers(SEEDS, { maintenant: () => '2026-11-29T10:00:00.000Z', aujourdhui: () => '2026-11-29' })
const initiatives = (await depot.lister('initiative')).filter((o): o is Initiative => o.type === 'initiative')
const decisions = (await depot.lister('decision')).filter((o): o is Decision => o.type === 'decision')
const seances = (await depot.lister('instance')).filter((o): o is Instance => o.type === 'instance')
const ini = (id: string): Initiative => {
  const i = initiatives.find((x) => x.id === id)
  if (i === undefined) throw new Error(`${id} absente`)
  return i
}
const revuesDe = (id: string) => ini(id).revues

describe('seeds : revues d\'engagement', () => {
  it('chaque revue tranchée a son instantané, sa date de séance du Comité d\'investissement et un compteur à jour', () => {
    for (const i of initiatives) {
      expect(i.compteurRevues, i.id).toBeGreaterThanOrEqual(i.revues.length)
      for (const r of i.revues) {
        const seance = seances.find((s) => s.id === r.seance)
        expect(seance?.typeInstance, `${r.id} : séance`).toBe('comite_investissement')
        expect(seance?.portefeuille, r.id).toBeNull()
        if (r.issue !== null) {
          expect(r.instantane, r.id).not.toBeNull()
          expect(r.trancheeLe, r.id).toBe(seance?.date)
        } else expect(r.instantane, r.id).toBeNull()
      }
    }
  })

  it('les décisions de porte pointent leur revue, et l\'avis d\'architecture la sienne', () => {
    const ids = new Set(initiatives.flatMap((i) => i.revues.map((r) => r.id)))
    const franchit = decisions.flatMap((d) => d.liens.filter((l) => l.type === 'franchit').map((l) => ({ d, l })))
    expect(franchit.length).toBe(3)
    for (const { d, l } of franchit) {
      expect(l.revue !== undefined && ids.has(l.revue), d.id).toBe(true)
      expect(l.porte, d.id).toBeUndefined()
      expect(d.typeInstance, d.id).toBe('comite_investissement')
      expect(typeof d.decideur, d.id).toBe('object')
    }
    const avis = decisions.flatMap((d) => d.liens.filter((l) => l.type === 'avis_sur'))
    expect(avis.map((l) => l.revue)).toEqual(['INI-004-E2'])
  })

  it('INI-004 : porte B validée en partie sur L1 et L2 (80 + 210 = 290 k€), puis revue intermédiaire sur L4 (290 + 540 = 830 k€)', () => {
    const [a, b, c] = revuesDe('INI-004')
    expect(a?.instantane?.volet?.apres.montant).toBe(80_000)
    expect(b).toMatchObject({ type: 'b', issue: 'go_partiel', decision: 'DEC-016', avisArchi: 'DEC-017', perimetre: { portee: 'lots', lots: ['INI-004-L1', 'INI-004-L2'] } })
    expect(b?.instantane?.volet).toMatchObject({ avant: { montant: 80_000 }, accorde: { ecart: { montant: 210_000 } }, apres: { montant: 290_000 }, decision: 'valide_en_partie' })
    expect(c).toMatchObject({ type: 'intermediaire', issue: 'confirme', motif: 'perimetre', perimetre: { portee: 'lots', lots: ['INI-004-L4'] } })
    expect(c?.instantane?.volet?.apres.montant).toBe(830_000)
    expect(lotsCouverts(ini('INI-004')).lots).toEqual(['INI-004-L1', 'INI-004-L2', 'INI-004-L4'])
    expect(ini('INI-004').lots.map((l) => l.id)).toContain('INI-004-L4')
  })

  it('INI-003 : porte A non passée, porte B franchie à écart nul, revue intermédiaire en cours (arbitrage)', () => {
    const revues = revuesDe('INI-003')
    expect(ini('INI-003').validation).toBe('en_realisation')
    expect(revues.some((r) => r.type === 'a')).toBe(false)
    const b = revues.find((r) => r.type === 'b')
    expect(b !== undefined && revueFranchie(b)).toBe(true)
    expect(b?.budgetPropose?.ecart).toEqual({ montant: 0, dureeTrimestres: 0 })
    expect(revues.find((r) => r.type === 'intermediaire')).toMatchObject({ motif: 'arbitrage', issue: null, instantane: null })
  })

  it('INI-001 : porte A franchie, porte B préparée au prochain comité d\'investissement', () => {
    const [a, b] = revuesDe('INI-001')
    expect(a).toMatchObject({ type: 'a', issue: 'go', decision: 'DEC-014' })
    expect(b).toMatchObject({ type: 'b', issue: null, seance: 'INS-04' })
    expect(seances.find((s) => s.id === 'INS-04')).toMatchObject({ typeInstance: 'comite_investissement', statut: 'planifiee' })
  })
})
