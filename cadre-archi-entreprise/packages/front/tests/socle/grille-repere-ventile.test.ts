import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import GrilleCampagneRepere from '~/components/budget/campagne/GrilleCampagneRepere.vue'
import { creerI18n } from '~/i18n/options'
import type { BlocGrilleCampagneApi, GrilleCampagneApi, VentilationPeriodeApi } from '~/utils/grille-campagne'

// En-tête de portefeuille de la grille, version A (UX-E04-F21) : Enveloppe / Retenu / Reste, CAPEX et OPEX sous chaque chiffre, montants du serveur.
const K = 1_000
const global = { plugins: [creerI18n()] }
const net = (t: string): string => t.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const ventilation: VentilationPeriodeApi = {
  base: { total: 700 * K, capex: 500 * K, opex: 200 * K }, retenu: { total: 687 * K, capex: 600 * K, opex: 87 * K },
  ecart: { etat: 'dedans', total: 13 * K, capex: { etat: 'depasse', montant: 100 * K }, opex: { etat: 'dedans', montant: 113 * K } },
}
const monter = (v: VentilationPeriodeApi | null) => {
  const bloc = { portefeuille: 'digital', base: 700 * K, retenu: 687 * K, ecart: -13 * K, ventilation: v, groupes: [], ligneBase: null } as unknown as BlocGrilleCampagneApi
  return mount(GrilleCampagneRepere, {
    props: { repere: { genre: 'bloc', bloc } as never, grille: { nature: 'annuelle' } as unknown as GrilleCampagneApi, court: 'T2', portefeuilles: ['digital'], libelle: (c: string) => c },
    global,
  })
}

describe('GrilleCampagneRepere : bloc ventilé', () => {
  it('trois colonnes ; la nature qui dépasse est en rouge, le total reste dans les limites', () => {
    const w = monter(ventilation)
    const texte = net(w.text())
    expect(texte).toContain('Enveloppe 700')
    expect(texte).toContain('Retenu 687')
    expect(texte).toContain('Reste 13')
    expect(texte).toContain('CAPEX dépassé 100')
    expect(texte).toContain('OPEX reste 113')
    expect(w.get('[data-testid="bloc-digital-reste"]').findAll('.rouge').map((e) => net(e.text()))).toEqual(['CAPEX dépassé 100'])
    expect(w.get('[data-testid="bloc-digital-reste"] b').classes()).not.toContain('rouge')
  })
  it('total qui dépasse : « Dépassement » en rouge', () => {
    const w = monter({ ...ventilation, ecart: { etat: 'depasse', total: 20 * K, capex: { etat: 'depasse', montant: 10 * K }, opex: { etat: 'depasse', montant: 10 * K } } })
    expect(net(w.text())).toContain('Dépassement 20')
    expect(w.get('[data-testid="bloc-digital-reste"] b').classes()).toContain('rouge')
  })
  it('sans ventilation (option désactivée) : l\'ancien texte, sans colonnes', () => {
    const w = monter(null)
    expect(w.find('.colonne').exists()).toBe(false)
    expect(net(w.text())).toContain('700')
  })
})

describe('GrilleCampagneRepere : ligne « Disponible de l\'exercice »', () => {
  const base = (reste: number | null) => mount(GrilleCampagneRepere, {
    props: { repere: { genre: 'base', bloc: { portefeuille: null, base: 884 * K }, reste } as never, grille: { nature: 'annuelle' } as unknown as GrilleCampagneApi, court: 'T2', portefeuilles: [], libelle: (c: string) => c },
    global,
  })
  it('reste négatif : « dépassement 167 K€ » en rouge, sans signe moins', () => {
    const w = base(-167 * K)
    expect(net(w.text())).toContain('Disponible de l\'exercice : 884 K€ · dépassement 167 K€')
    expect(net(w.text())).not.toContain('reste')
    expect(net(w.get('[data-testid="repere-depassement"]').text())).toBe('dépassement 167 K€')
  })
  it('reste positif : inchangé, rien en rouge', () => {
    const w = base(50 * K)
    expect(net(w.text())).toContain('reste 50 K€')
    expect(w.find('[data-testid="repere-depassement"]').exists()).toBe(false)
  })
})
