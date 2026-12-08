import { describe, expect, it } from 'vitest'
import { choixFiltre, estInterrompue, phaseMasse, cleEtatMasse } from '~/utils/masse'
import * as f from './masse-fixtures'

// UX-E13-L4 : la phase d'une masse se lit sur ce que sert le serveur (statut, erreur), jamais sur un calcul du front.

describe('phaseMasse', () => {
  it('aperçu, application, interrompue, bilan, fermée', () => {
    expect(phaseMasse(f.enAttente)).toBe('apercu')
    expect(phaseMasse(f.enCours)).toBe('application')
    expect(phaseMasse(f.interrompue)).toBe('interrompue')
    expect(phaseMasse(f.executee)).toBe('bilan')
    expect(phaseMasse(f.annulee)).toBe('close')
    expect(phaseMasse(f.expiree)).toBe('close')
  })
  it('une erreur autre que masse_interrompue est un bilan, pas une interruption', () => {
    expect(estInterrompue({ ...f.interrompue, erreur: { code: 'autre' } })).toBe(false)
    expect(estInterrompue(f.interrompue)).toBe(true)
  })
  it('chaque phase a sa clé d\'état', () => {
    for (const p of [f.enAttente, f.enCours, f.interrompue, f.executee, f.annulee, f.expiree]) expect(cleEtatMasse(p)).toMatch(/^chat\.masse\./)
  })
})

describe('choixFiltre', () => {
  const fmt = { t: (c: string) => c, n: (v: number) => String(v) } as unknown as Parameters<typeof choixFiltre>[2]
  const cles = (p: typeof f.enAttente, phase: Parameters<typeof choixFiltre>[1]) => (p.masse === null ? [] : choixFiltre(p.masse, phase, fmt).map((c) => c.cle))
  it('l\'aperçu ne propose ni échec ni non tentées ; la fin les propose quand l\'effectif n\'est pas nul', () => {
    expect(cles(f.enAttente, 'apercu')).toEqual(['toutes', 'modifiee', 'inchangee', 'refusee'])
    const fin = cles(f.interrompue, 'interrompue')
    expect(fin).toContain('echec')
    expect(fin).toContain('non_tentee')
  })
})
