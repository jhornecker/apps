import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import InfobulleTrimestre from '~/components/budget/roadmap/InfobulleTrimestre.vue'
import { creerI18n } from '~/i18n/options'
import type { InfobulleTrimestreApi } from '~/utils/roadmap-campagne'

const global = { plugins: [creerI18n()], stubs: { IdLink: { props: ['id', 'titre', 'enLigne'], template: '<a class="id">{{ id }} {{ titre }}</a>' } } }
const formater = (v: number): string => `${String(Math.round(v / 1000))} k€`
const noms: Record<string, string> = { socle: 'Socle', digital: 'Digital', finance: 'Finance' }
const nom = (c: string | null): string => (c === null ? 'Sans portefeuille' : (noms[c] ?? c))

/** T4 2027 de l'essai du porteur : Socle 845, Digital 258, Finance 0, run induit 30 (INI-003 23, INI-004 7). */
const essai: InfobulleTrimestreApi = {
  total: 1_133_000, reference: 1_050_000, ecart: 83_000, projete: null,
  groupes: [
    { portefeuille: 'socle', teinte: 1, valeur: 845_000, lignes: [{ initiative: 'INI-002', titre: 'Socle données', valeur: 845_000, reliquat: false, projetee: false, nature: null }] },
    { portefeuille: 'digital', teinte: 2, valeur: 258_000, lignes: [{ initiative: 'INI-001', titre: 'Parcours', valeur: 200_000, reliquat: false, projetee: false, nature: null }, { initiative: 'INI-009', titre: 'Reste', valeur: 58_000, reliquat: true, projetee: false, nature: null }] },
    { portefeuille: 'finance', teinte: 3, valeur: 0, lignes: [] },
  ],
  global: [
    { cle: 'run_induit', code: null, valeur: 30_000, compte: true, capacite: null, lignes: [
      { initiative: 'INI-003', titre: 'Hébergement', valeur: 23_000, reliquat: false, projetee: false, nature: 'tma' },
      { initiative: 'INI-004', titre: 'Facturation', valeur: 7_000, reliquat: false, projetee: false, nature: 'licences' },
    ] },
    { cle: 'accompagnement', code: null, valeur: 12_000, compte: false, capacite: null, lignes: [] },
  ],
}
const monter = (infobulle = essai, unite: 'budget' | 'etp' = 'budget') => mount(InfobulleTrimestre, { props: { libelle: 'T4 2027', infobulle, formater, nom, unite }, global })

describe('InfobulleTrimestre (L6, R4)', () => {
  it('en-tête, groupes dans l\'ordre servi, un groupe à 0 sans ligne, montants tels que servis', () => {
    const w = monter()
    const texte = w.text().replace(/\s+/g, ' ')
    expect(texte).toContain('T4 2027 · 1133 k€')
    expect(texte).toContain('repère 1050 k€')
    expect(w.findAll('[data-groupe]').map((g) => g.text().replace(/\s+/g, ' '))).toEqual(['Socle845 k€', 'Digital258 k€', 'Finance0 k€'])
    expect(w.findAll('.detail').filter((d) => d.text().includes('INI-002'))).toHaveLength(1)
    expect(w.findAll('.pastille.teinte-3')).toHaveLength(1)
    expect(w.findAll('.ligne.detail').filter((d) => d.text().includes('reliquat'))).toHaveLength(1)
  })

  it('le run induit est au global, détaillé par initiative avec sa nature ; l\'accompagnement est discret', () => {
    const w = monter()
    const run = w.get('[data-global="run_induit"]')
    expect(run.text()).toContain('Run induit')
    const lignes = w.findAll('.detail').map((d) => d.text().replace(/\s+/g, ' '))
    expect(lignes).toContain('INI-003 Hébergement · TMA23 k€')
    expect(lignes).toContain('INI-004 Facturation · licences7 k€')
    expect(w.get('[data-global="accompagnement"]').classes()).toContain('discret')
    expect(w.get('[data-global="accompagnement"]').text()).toContain('accompagnement de l\'externe')
    expect(w.findAll('[data-groupe]').some((g) => g.text().includes('INI-003'))).toBe(false)
  })

  it('écart = total − référence (M4) : positif, au-delà du repère, il est coloré ; une capacité remplace le repère en Capacitaire', () => {
    expect(monter().get('.audela').text()).toBe('83 k€')
    expect(monter({ ...essai, total: 900_000, ecart: -150_000 }).find('.audela').exists()).toBe(false)
    const w = monter({ ...essai, total: 24, reference: 22, ecart: 2, global: [{ cle: 'transverse', code: 'architecture', valeur: 1.2, compte: false, capacite: 2, lignes: [] }] }, 'etp')
    expect(w.text()).toContain('capacité')
    expect(w.text()).not.toContain('repère')
    expect(w.find('.audela').exists()).toBe(true)
  })

  it('F18 : « dont projeté » dans l\'annuelle, une projetée marquée ; initiatives ouvrables (boutons qui annoncent `ouvrir`)', async () => {
    const lignes = [{ initiative: 'INI-012', titre: 'Lac de données', valeur: 150_000, reliquat: false, projetee: true, nature: null }]
    const w = mount(InfobulleTrimestre, { props: { libelle: 'T2 2027', infobulle: { ...essai, projete: 150_000, groupes: [{ portefeuille: 'finance', teinte: 3, valeur: 150_000, lignes }] }, formater, nom, unite: 'budget', ouvrable: true }, global })
    expect(w.get('[data-projete]').text().replace(/\s+/g, ' ')).toContain('150 k€')
    expect(w.text()).toContain('· retenue')
    await w.get('[data-fiche="INI-012"]').trigger('click')
    expect(w.emitted('ouvrir')).toEqual([['INI-012']])
    expect(monter().find('[data-projete]').exists()).toBe(false)
  })

  it('sans référence : ni repère ni écart', () => {
    const w = monter({ ...essai, reference: null, ecart: null })
    expect(w.find('.ref').exists()).toBe(false)
  })
})
