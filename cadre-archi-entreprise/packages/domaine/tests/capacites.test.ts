import { describe, expect, it } from 'vitest'
import { CapId, champsModifiables, classementLePlusSevere, couvertureCapacite, critiqueARisque, erreurParent, estModifiable, lienGerable, servantes } from '../src/index.ts'

const parent = (niveau: 'domaine' | 'capacite' | 'sous_capacite', statut: 'active' | 'retiree' = 'active') => ({ id: 'CAP-01' as CapId, niveau, statut })
const validation = (detail: string) => ({ code: 'validation', chemin: 'parent', detail })

describe('CapId', () => {
  it.each(['CAP-01', 'CAP-123'])('accepte %s', (v) => expect(CapId.safeParse(v).success).toBe(true))
  it.each(['CAP-1', 'CAP-01/../x', 'cap-01', 'CAP-0a'])('refuse %s', (v) => expect(CapId.safeParse(v).success).toBe(false))
})

describe('arborescence des capacités', () => {
  it('un domaine n’a pas de parent', () => {
    expect(erreurParent('domaine', null)).toBeNull()
    expect(erreurParent('domaine', parent('domaine'))).toEqual(validation('parent_interdit'))
  })
  it('une capacité a un domaine pour parent', () => {
    expect(erreurParent('capacite', parent('domaine'))).toBeNull()
    expect(erreurParent('capacite', null)).toEqual(validation('parent_requis'))
    expect(erreurParent('capacite', parent('capacite'))).toEqual(validation('parent_niveau'))
  })
  it('une sous-capacité a une capacité pour parent', () => {
    expect(erreurParent('sous_capacite', parent('capacite'))).toBeNull()
    expect(erreurParent('sous_capacite', parent('domaine'))).toEqual(validation('parent_niveau'))
    expect(erreurParent('sous_capacite', parent('sous_capacite'))).toEqual(validation('parent_niveau'))
  })
  it('un parent retiré est refusé', () => {
    expect(erreurParent('capacite', parent('domaine', 'retiree'))).toEqual({ code: 'etat_incompatible', id: 'CAP-01', statut: 'retiree' })
  })
})

describe('capacité : modification et liens à la main', () => {
  it('ni le niveau ni le parent ne se modifient', () => {
    expect(champsModifiables('capacite')).not.toContain('parent')
    expect(champsModifiables('capacite')).not.toContain('niveau')
    expect(champsModifiables('capacite')).not.toContain('statut')
  })
  it('active se modifie, retirée non', () => {
    expect(estModifiable('capacite', 'active')).toBe(true)
    expect(estModifiable('capacite', 'retiree')).toBe(false)
  })
  it('les trois liens se gèrent depuis leur source', () => {
    expect(lienGerable('enjeu', 'vise', 'capacite')).toBe(true)
    expect(lienGerable('gap', 'porte_sur', 'capacite')).toBe(true)
    expect(lienGerable('application', 'sert', 'capacite')).toBe(true)
    expect(lienGerable('capacite', 'sert', 'capacite')).toBe(false)
  })
})

describe('couverture et risque d’une capacité', () => {
  const app = (couverture: 'totale' | 'partielle' | null, time: 'tolerate' | 'invest' | 'migrate' | 'eliminate' | null = null, statut: 'actuelle' | 'decommissionnee' = 'actuelle') => ({ statut, time, couverture })
  it('sans application, partielle, redondante, couverte', () => {
    expect(couvertureCapacite([])).toBe('sans_application')
    expect(couvertureCapacite([app('partielle')])).toBe('partielle')
    expect(couvertureCapacite([app(null)])).toBe('partielle')
    expect(couvertureCapacite([app('partielle'), app('partielle')])).toBe('partielle')
    expect(couvertureCapacite([app('totale'), app('partielle')])).toBe('redondante')
    expect(couvertureCapacite([app('totale'), app('totale')])).toBe('redondante')
    expect(couvertureCapacite([app('totale')])).toBe('couverte')
  })
  it('une application décommissionnée ne sert plus', () => {
    expect(servantes([app('totale', null, 'decommissionnee'), app('totale')])).toHaveLength(1)
  })
  it('classement le plus sévère', () => {
    expect(classementLePlusSevere([])).toBeNull()
    expect(classementLePlusSevere([app('totale')])).toBeNull()
    expect(classementLePlusSevere([app('totale', 'invest'), app('totale', 'migrate')])).toBe('migrate')
    expect(classementLePlusSevere([app('totale', 'tolerate'), app('totale', 'eliminate')])).toBe('eliminate')
  })
  it('critique à risque : haute, servie, et uniquement par des applications à éliminer', () => {
    expect(critiqueARisque('haute', [app('totale', 'eliminate')])).toBe(true)
    expect(critiqueARisque('haute', [app('totale', 'eliminate'), app('totale', 'invest')])).toBe(false)
    expect(critiqueARisque('haute', [])).toBe(false)
    expect(critiqueARisque('moyenne', [app('totale', 'eliminate')])).toBe(false)
    expect(critiqueARisque(null, [app('totale', 'eliminate')])).toBe(false)
  })
})
