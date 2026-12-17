import { describe, expect, it } from 'vitest'
import { CLES_BUDGET_INITIATIVE, type Initiative } from '@cadre/domaine'
import { budgetActif, champsSansBudgetInactive, exigerBudget, initiativeSansBudget } from '../src/index.ts'
import { objets } from './outils.ts'

describe('extension Budget (UX-E04)', () => {
  it('est inactive par défaut : extension_inactive pour budget', () => {
    expect(budgetActif({})).toBe(false)
    expect(exigerBudget({})).toEqual({ ok: false, erreur: { code: 'extension_inactive', extension: 'budget' } })
    expect(exigerBudget({ extensions: ['architecture', 'capacite'] }).ok).toBe(false)
  })

  it('est active quand la liste la contient', () => {
    expect(budgetActif({ extensions: ['architecture', 'budget'] })).toBe(true)
    expect(exigerBudget({ extensions: ['budget'] })).toEqual({ ok: true, valeur: true })
  })

  it('retire les champs budget des champs modifiables quand elle est inactive', () => {
    const champs = ['titre', 'demarrage', 'statutBudget', 'corps']
    // UX-E12-F01 : le démarrage n'est plus une clé budget, il reste modifiable sans l'extension.
    expect(champsSansBudgetInactive({}, champs)).toEqual(['titre', 'demarrage', 'corps'])
    expect(champsSansBudgetInactive({ extensions: ['budget'] }, champs)).toEqual(champs)
  })

  it('initiativeSansBudget vide chacune des clés budget, campagneRetenue et resteAFaire comprises (dérivé du schéma)', () => {
    const pleine = objets.initiative({
      sousEnveloppes: [{ montant: 1_000, nature: 'capex', source: 'interne' }], coutTotalAlloue: 900, run: { annuel: 10, debut: 'livraison', nature: 'tma' }, demarrage: '2027-T1',
      etalement: { exercice: 'EXE-2027', build: 500 }, statutBudget: 'qualifiee', transversesPct: { pmo: 5 }, annotationArbitrage: 'Note', campagneRetenue: 'EXE-2027-T1',
      resteAFaire: { exercice: 'EXE-2027', arrete: '2027-T1', passe: [{ trimestre: '2027-T1', montant: 300 }] },
      consomme: [{ trimestre: '2027-T1', euros: 40, jours: null, source: 'saisie', le: '2027-04-02', par: 'Inès Roux' }], modulation: [{ trimestre: '2027-T2', montant: 10 }],
    }) as Initiative
    const vide = objets.initiative() as Initiative
    const sans = initiativeSansBudget(pleine)
    for (const cle of CLES_BUDGET_INITIATIVE) expect(sans[cle], cle).toEqual(vide[cle])
    for (const cle of CLES_BUDGET_INITIATIVE) expect(pleine[cle], cle).not.toEqual(vide[cle])
    expect(sans.titre).toBe(pleine.titre)
  })
})
