import { describe, expect, it } from 'vitest'
import { modifierRevue, preparerRevue } from '../src/commandes/revues-gestion.ts'
import { lireRevues } from '../src/requetes/revues-vue.ts'
import { INI, mondeBudget, revuesDe } from './revues-outils.ts'

// UX-E32-F04 : la demande de la porte B reprise du chiffrage, trace posée par le serveur.
const monde = () => mondeBudget(['architecte'], 'a.durand', { validation: 'avant_projet', coutTotalAlloue: null, sousEnveloppes: [{ libelle: null, montant: 400_000, nature: 'capex', source: 'interne' }] })

describe('demande reprise du chiffrage', () => {
  it('la lecture d\'une porte B sans demande propose le chiffrage ; « déjà validé » vaut 0 (Q2)', async () => {
    const m = await monde()
    await preparerRevue(m.deps)({ id: INI, type: 'b' })
    const lues = await lireRevues(m.deps)({ id: INI })
    const b = lues.ok ? lues.valeur.revues[0] : undefined
    expect(b?.demandeProposee).toMatchObject({ total: { montant: 400_000 }, ecart: { montant: 400_000 }, mention: null })
    expect(b?.voletBudget?.avant.montant).toBe(0)
  })

  it('enregistrer la demande proposée pose la trace « chiffrage » ; une autre valeur, « personne » ; la proposition disparaît', async () => {
    const m = await monde()
    await preparerRevue(m.deps)({ id: INI, type: 'b' })
    const e = await modifierRevue(m.deps)({ id: INI, revue: 'INI-001-E1', budgetPropose: { ecart: { montant: 400_000, dureeTrimestres: 6 } } })
    expect(e.ok).toBe(true)
    const proposee = (await revuesDe(m))?.revues[0]?.budgetPropose
    expect(proposee?.trace).toMatchObject({ par: 'a.durand', origine: expect.stringMatching(/chiffrage|personne/) })
    const lues = await lireRevues(m.deps)({ id: INI })
    expect(lues.ok && lues.valeur.revues[0]?.demandeProposee).toBeNull()
    await modifierRevue(m.deps)({ id: INI, revue: 'INI-001-E1', budgetPropose: { ecart: { montant: 123_000, dureeTrimestres: 6 } } })
    expect((await revuesDe(m))?.revues[0]?.budgetPropose?.trace?.origine).toBe('personne')
  })

  it('une écriture sans changement ne touche pas la trace', async () => {
    const m = await monde()
    await preparerRevue(m.deps)({ id: INI, type: 'b', budgetPropose: { ecart: { montant: 150_000, dureeTrimestres: 2 } } })
    const avant = (await revuesDe(m))?.revues[0]?.budgetPropose?.trace
    await modifierRevue(m.deps)({ id: INI, revue: 'INI-001-E1', budgetPropose: { ecart: { montant: 150_000, dureeTrimestres: 2 } } })
    expect((await revuesDe(m))?.revues[0]?.budgetPropose?.trace).toEqual(avant)
  })
})
