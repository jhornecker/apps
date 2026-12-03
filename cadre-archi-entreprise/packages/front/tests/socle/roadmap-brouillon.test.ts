import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import RoadmapBrouillon from '~/components/roadmap/RoadmapBrouillon.vue'
import { creerI18n } from '~/i18n/options'
import { apresGeste, colonne, decaler, ecartDePeriodes, fenetre, largeur, type LigneBrouillonApi } from '~/utils/brouillon-roadmap'

const ligne = (surcharge: Partial<LigneBrouillonApi> = {}): LigneBrouillonApi => ({
  initiative: 'INI-001', titre: 'Portail', portefeuille: 'digital', vigueur: { debut: '2027-T1', fin: '2027-T4' }, brouillon: { debut: '2027-T1', fin: '2027-T4' }, annulee: false, modifiee: false, notes: 0, ...surcharge,
})
const monter = (lignes: LigneBrouillonApi[], modifiable = true) => mount(RoadmapBrouillon, { props: { lignes, modifiable, notes: true }, global: { plugins: [creerI18n()] } })

describe('utilitaires du brouillon', () => {
  it('décale au trimestre, à cheval sur les années', () => {
    expect(decaler('2027-T4', 1)).toBe('2028-T1')
    expect(decaler('2027-T1', -1)).toBe('2026-T4')
  })
  it('déplacer garde la durée ; redimensionner garde une durée d\'un trimestre au moins', () => {
    const p = { debut: '2027-T1', fin: '2027-T4' }
    expect(apresGeste(p, 'deplacer', 2)).toEqual({ debut: '2027-T3', fin: '2028-T2' })
    expect(apresGeste(p, 'fin', -10)).toEqual({ debut: '2027-T1', fin: '2027-T1' })
    expect(apresGeste(p, 'debut', 10)).toEqual({ debut: '2027-T4', fin: '2027-T4' })
  })
  it('fenêtre : deux trimestres de marge ; colonne et largeur', () => {
    const f = fenetre([ligne()])
    expect(f[0]).toBe('2026-T3')
    expect(f.at(-1)).toBe('2028-T2')
    expect(colonne(f, '2027-T1')).toBe(3)
    expect(largeur({ debut: '2027-T1', fin: '2027-T4' })).toBe(4)
    expect(fenetre([])).toEqual([])
  })
  it('écart entre deux périodes', () => {
    expect(ecartDePeriodes({ debut: '2027-T1', fin: '2027-T4' }, { debut: '2027-T3', fin: '2028-T2' })).toEqual({ decalage: 2, duree: 0 })
  })
})

describe('RoadmapBrouillon', () => {
  it('affiche une ligne par initiative et un message quand la roadmap est vide', () => {
    expect(monter([ligne(), ligne({ initiative: 'INI-002', titre: 'Autre' })]).findAll('.ligne')).toHaveLength(2)
    expect(monter([]).text()).toContain('Aucune initiative')
  })
  it('les flèches déplacent, Maj redimensionne la fin, Alt le début', async () => {
    const w = monter([ligne()])
    const barre = w.find('.barre.active')
    await barre.trigger('keydown', { key: 'ArrowRight' })
    await barre.trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    await barre.trigger('keydown', { key: 'ArrowLeft', altKey: true })
    expect(w.emitted('geste')).toEqual([
      [{ initiative: 'INI-001', debut: '2027-T2', fin: '2028-T1' }],
      [{ initiative: 'INI-001', debut: '2027-T1', fin: '2028-T1' }],
      [{ initiative: 'INI-001', debut: '2026-T4', fin: '2027-T4' }],
    ])
  })
  it('en lecture seule : ni geste, ni poignées, ni bouton d\'annulation', async () => {
    const w = monter([ligne()], false)
    await w.find('.barre.active').trigger('keydown', { key: 'ArrowRight' })
    expect(w.emitted('geste')).toBeUndefined()
    expect(w.find('.poignee').exists()).toBe(false)
    expect(w.find('button.lien').exists()).toBe(false)
  })
  it('une barre modifiée garde la position en vigueur en pointillé ; une annulée est grisée, étiquetée', () => {
    const w = monter([ligne({ modifiee: true, brouillon: { debut: '2028-T1', fin: '2028-T4' } }), ligne({ initiative: 'INI-002', annulee: true, modifiee: true, brouillon: null })])
    expect(w.findAll('.barre.vigueur')).toHaveLength(2)
    expect(w.find('.barre.grisee').text()).toContain('annulée en codir')
    expect(w.find('.ligne.annulee').exists()).toBe(true)
  })
  it('annuler / garder une initiative émet le bon état ; la note s\'ouvre depuis son indicateur', async () => {
    const w = monter([ligne({ notes: 2 })])
    await w.find('button.lien').trigger('click')
    expect(w.emitted('annulee')).toEqual([[{ initiative: 'INI-001', annulee: true }]])
    await w.find('.indicateur-note').trigger('click')
    expect(w.emitted('note')).toEqual([['INI-001']])
  })
  it('aucun style en ligne, aucune couleur en dur', () => {
    const source = monter([ligne()]).html()
    expect(source).not.toMatch(/ style="(?!.*--(debut|largeur|n))/)
  })
})
