import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BandeauCampagnePeriode from '~/components/budget/campagne/BandeauCampagnePeriode.vue'
import { creerI18n } from '~/i18n/options'
import type { SyntheseCampagnePeriodeApi, VentilationAnnuelleApi, VentilationPeriodeApi } from '~/utils/grille-campagne'
import { syntheseAnnuelle, syntheseT1 } from './grille-campagne-fixtures'

// Bandeau de l'annuelle ventilé en CAPEX et OPEX (UX-E04-F21) : les PNG `arbitrage-bandeau/proposition-mixte-v2.png` et `q3-une-nature-depasse.png`. Les montants
// (arrondis au millier), les états et les valeurs absolues sont rendus par le serveur ; ces tests vérifient que le front les affiche tels quels et ne calcule rien.
const K = 1_000
const i18n = creerI18n()
const global = { plugins: [i18n], stubs: { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } } }
const net = (t: string): string => t.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const libelle = (c: string): string => c

const avec = (ventilation: VentilationAnnuelleApi | null): SyntheseCampagnePeriodeApi => {
  const s = syntheseAnnuelle()
  return { ...s, bandeau: { ...s.bandeau, ventilation } }
}
const monter = (s: SyntheseCampagnePeriodeApi) => mount(BandeauCampagnePeriode, { props: { synthese: s, portee: 'tous', libelle }, global })
const caseDe = (w: ReturnType<typeof monter>, cle: string) => w.get(`[data-testid="case-${cle}"]`)
/** Le texte de la case, une espace entre deux éléments (comme l'œil les sépare). */
const texte = (w: ReturnType<typeof monter>, cle: string) => net(caseDe(w, cle).html().replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' '))

/** « Dans les limites du budget » de la PNG : 3 000 / 1 499 / 1 501 / 1 713, trois initiatives non chiffrées. */
const DANS_LES_LIMITES: VentilationAnnuelleApi = {
  budget: { total: 3000 * K, capex: 1800 * K, opex: 1200 * K },
  retenus: { total: 1499 * K, capex: 900 * K, opex: 599 * K },
  reste: { etat: 'dedans', total: 1501 * K, capex: { etat: 'dedans', montant: 900 * K }, opex: { etat: 'dedans', montant: 601 * K } },
  nonRetenues: { total: 1713 * K, capex: 1000 * K, opex: 713 * K, nombre: 4, nonChiffrees: 3 },
}
/** « Quand ça dépasse » : retenus 3 300, dépassement 300 (CAPEX 150, OPEX 150), les deux natures dépassent. */
const DEPASSE: VentilationAnnuelleApi = {
  ...DANS_LES_LIMITES,
  retenus: { total: 3300 * K, capex: 1950 * K, opex: 1350 * K },
  reste: { etat: 'depasse', total: 300 * K, capex: { etat: 'depasse', montant: 150 * K }, opex: { etat: 'depasse', montant: 150 * K } },
}
/** « Une seule nature dépasse » : le total reste dedans, seule la ligne CAPEX dépasse. */
const UNE_NATURE: VentilationAnnuelleApi = {
  ...DANS_LES_LIMITES,
  retenus: { total: 2850 * K, capex: 1950 * K, opex: 900 * K },
  reste: { etat: 'dedans', total: 150 * K, capex: { etat: 'depasse', montant: 150 * K }, opex: { etat: 'dedans', montant: 300 * K } },
}
const rouge = (w: ReturnType<typeof monter>, cle: string, selecteur: string): boolean => caseDe(w, cle).get(selecteur).classes().includes('rouge')

describe('BandeauCampagnePeriode : annuelle ventilée', () => {
  it('la tuile « Reste à affecter » porte un « i » qui la distingue du dépassement d\'atterrissage et montre le calcul', async () => {
    const w = monter(avec(DANS_LES_LIMITES))
    const info = caseDe(w, 'reste').get('[data-testid="reste-info"]')
    await info.trigger('mouseenter')
    expect(info.get('[role="tooltip"]').text()).toContain('atterrissage')
    expect(caseDe(w, 'retenus').find('[data-testid="reste-info"]').exists()).toBe(false)
  })

  it('dans les limites : quatre cases (la quatrième est l\'atterrissage), total puis CAPEX et OPEX, seul l\'atterrissage du jeu dépasse donc seul en rouge', () => {
    const w = monter(avec(DANS_LES_LIMITES))
    expect(w.findAll('[data-testid^="case-"]').map((c) => c.attributes('data-testid'))).toEqual(['case-budget', 'case-retenus', 'case-reste', 'case-atterrissage'])
    expect(texte(w, 'budget')).toBe('Budget de l\'exercice 3 000 k€ CAPEX 1 800 OPEX 1 200')
    expect(texte(w, 'retenus')).toBe('Retenus 1 499 k€ CAPEX 900 OPEX 599 engagé 0 · projeté 0')
    expect(texte(w, 'reste')).toBe('Reste à affecter 1 501 k€ CAPEX 900 OPEX 601')
    expect(texte(w, 'atterrissage')).toBe('Atterrissage annuel 2 330 k€ à périmètre constant · 125 k€ sur 2 205 k€')
    expect(w.findAll('.rouge')).toHaveLength(1)
    expect(rouge(w, 'atterrissage', '[data-testid="total"]')).toBe(true)
    expect(caseDe(w, 'budget').classes()).toContain('douce')
  })

  it('dépassement : la troisième case s\'appelle « Dépassement », retenus et dépassement en rouge, sans signe moins', () => {
    const w = monter(avec(DEPASSE))
    expect(texte(w, 'reste')).toBe('Dépassement 300 k€ CAPEX dépassé 150 OPEX dépassé 150')
    expect(texte(w, 'reste')).not.toContain('−')
    expect(texte(w, 'reste')).not.toContain('-')
    expect(texte(w, 'retenus')).toBe('Retenus 3 300 k€ CAPEX 1 950 OPEX 1 350 engagé 0 · projeté 0')
    for (const [cle, sel] of [['retenus', '[data-testid="total"]'], ['retenus', '[data-testid="ligne-capex"]'], ['retenus', '[data-testid="ligne-opex"]'],
      ['reste', '[data-testid="total"]'], ['reste', '[data-testid="ligne-capex"]'], ['reste', '[data-testid="ligne-opex"]']] as const) {
      expect(rouge(w, cle, sel), `${cle} ${sel}`).toBe(true)
    }
    expect(rouge(w, 'budget', '[data-testid="total"]')).toBe(false)
    expect(rouge(w, 'budget', '[data-testid="total"]')).toBe(false)
  })

  it('une seule nature dépasse : le titre et le total restent noirs, seule la ligne CAPEX passe en rouge (« CAPEX dépassé »), dans Retenus et dans le reste', () => {
    const w = monter(avec(UNE_NATURE))
    expect(texte(w, 'reste')).toBe('Reste à affecter 150 k€ CAPEX dépassé 150 OPEX 300')
    expect(texte(w, 'retenus')).toBe('Retenus 2 850 k€ CAPEX 1 950 OPEX 900 engagé 0 · projeté 0')
    expect(rouge(w, 'retenus', '[data-testid="total"]')).toBe(false)
    expect(rouge(w, 'reste', '[data-testid="total"]')).toBe(false)
    expect(rouge(w, 'retenus', '[data-testid="ligne-capex"]')).toBe(true)
    expect(rouge(w, 'reste', '[data-testid="ligne-capex"]')).toBe(true)
    expect(rouge(w, 'retenus', '[data-testid="ligne-opex"]')).toBe(false)
    expect(rouge(w, 'reste', '[data-testid="ligne-opex"]')).toBe(false)
    expect(w.findAll('.rouge')).toHaveLength(3) // CAPEX de Retenus, CAPEX du reste, et l'atterrissage du jeu
  })

  it('option désactivée : les quatre totaux seuls, aucune ligne CAPEX ni OPEX', () => {
    const w = monter(avec({
      budget: { total: 3000 * K, capex: null, opex: null }, retenus: { total: 1499 * K, capex: null, opex: null },
      reste: { etat: 'dedans', total: 1501 * K, capex: null, opex: null }, nonRetenues: { total: 1713 * K, capex: null, opex: null, nombre: 4, nonChiffrees: 0 },
    }))
    expect(texte(w, 'budget')).toBe('Budget de l\'exercice 3 000 k€')
    expect(texte(w, 'reste')).toBe('Reste à affecter 1 501 k€')
    expect(w.text()).not.toContain('CAPEX')
    expect(w.text()).not.toContain('OPEX')
  })

  it('dépassement sans ventilation : « Dépassement » en rouge, montant sans signe', () => {
    const w = monter(avec({
      budget: { total: 3000 * K, capex: null, opex: null }, retenus: { total: 3300 * K, capex: null, opex: null },
      reste: { etat: 'depasse', total: 300 * K, capex: null, opex: null }, nonRetenues: { total: 0, capex: null, opex: null, nombre: 0, nonChiffrees: 0 },
    }))
    expect(texte(w, 'reste')).toBe('Dépassement 300 k€')
    expect(rouge(w, 'reste', '[data-testid="total"]')).toBe(true)
  })

  it('enveloppe globale non saisie : budget et reste « — »', () => {
    const w = monter(avec({ ...DANS_LES_LIMITES, budget: { total: null, capex: null, opex: null }, reste: { etat: null, total: null, capex: null, opex: null } }))
    expect(texte(w, 'budget')).toBe('Budget de l\'exercice — k€')
    expect(texte(w, 'reste')).toBe('Reste à affecter — k€')
  })

  it('serveur d\'avant : sans bloc de ventilation, les totaux de la synthèse sont montrés sans erreur', () => {
    const w = monter(avec(null))
    expect(w.findAll('[data-testid^="case-"]')).toHaveLength(4)
    expect(texte(w, 'reste')).toContain('Reste à affecter')
  })

  it('l\'accordéon d\'atterrissage reste sous le bandeau de l\'annuelle', () => {
    expect(monter(avec(DANS_LES_LIMITES)).find('[data-testid="bandeau-phrase"]').exists()).toBe(true)
  })
})

const periodeVentilee = (v: VentilationPeriodeApi | null): SyntheseCampagnePeriodeApi => {
  const s = syntheseT1()
  return { ...s, bandeau: { ...s.bandeau, ventilationPeriode: v } }
}
const montePeriode = (v: VentilationPeriodeApi | null) => mount(BandeauCampagnePeriode, { props: { synthese: periodeVentilee(v), portee: 'Digital, Data', libelle }, global })
const DANS: VentilationPeriodeApi = {
  base: { total: 2467 * K, capex: 1867 * K, opex: 600 * K },
  retenu: { total: 100 * K, capex: 50 * K, opex: 50 * K },
  ecart: { etat: 'dedans', total: 2367 * K, capex: { etat: 'dedans', montant: 1817 * K }, opex: { etat: 'dedans', montant: 550 * K } },
}

// V5 : les quatre cases d'une campagne de période sont celles de l'annuelle ; chiffres, états et valeurs absolues viennent du serveur.
describe('BandeauCampagnePeriode : campagne de période (V5)', () => {
  it('quatre cases : budget de la période, retenus sur la période, reste à affecter sur la période, atterrissage annuel', () => {
    const w = montePeriode(DANS)
    expect(w.findAll('[data-testid^="case-"]').map((c) => c.attributes('data-testid'))).toEqual(['case-budget', 'case-retenus', 'case-reste', 'case-atterrissage'])
    expect(texte(w, 'budget')).toContain('Budget de T1')
    expect(texte(w, 'retenus')).toContain('Retenus sur T1')
    expect(texte(w, 'reste')).toContain('Reste à affecter sur T1')
    expect(texte(w, 'atterrissage')).toContain('Atterrissage annuel')
  })
  it('CAPEX et OPEX sous le budget, les retenus et le reste ; rien en rouge dans les limites', () => {
    const w = montePeriode(DANS)
    expect(texte(w, 'budget')).toContain('2 467')
    expect(texte(w, 'budget')).toMatch(/CAPEX 1 867/)
    expect(texte(w, 'retenus')).toMatch(/OPEX 50/)
    expect(texte(w, 'reste')).toMatch(/2 367/)
    expect(texte(w, 'reste')).toMatch(/CAPEX 1 817/)
    for (const c of ['budget', 'retenus', 'reste']) expect(caseDe(w, c).findAll('.rouge'), c).toHaveLength(0)
  })
  it('dépassement : « Dépassement sur T1 » en rouge, montants sans signe, la nature qui dépasse en rouge', () => {
    const w = montePeriode({
      base: DANS.base, retenu: { total: 3100 * K, capex: 2050 * K, opex: 1050 * K },
      ecart: { etat: 'depasse', total: 633 * K, capex: { etat: 'depasse', montant: 183 * K }, opex: { etat: 'depasse', montant: 450 * K } },
    })
    const reste = caseDe(w, 'reste')
    expect(texte(w, 'reste')).toContain('Dépassement sur T1')
    expect(texte(w, 'reste')).toContain('633')
    expect(texte(w, 'reste')).not.toContain('-')
    expect(reste.find('[data-testid="total"]').classes()).toContain('rouge')
    expect(texte(w, 'reste')).toContain('CAPEX dépassé')
    expect(caseDe(w, 'retenus').find('[data-testid="total"]').classes()).toContain('rouge')
  })
  it('une seule nature dépasse : le titre et le total restent noirs, seule la ligne CAPEX est en rouge', () => {
    const w = montePeriode({ ...DANS, retenu: { total: 2400 * K, capex: 2050 * K, opex: 350 * K }, ecart: { etat: 'dedans', total: 67 * K, capex: { etat: 'depasse', montant: 183 * K }, opex: { etat: 'dedans', montant: 250 * K } } })
    expect(texte(w, 'reste')).toContain('Reste à affecter sur T1')
    expect(caseDe(w, 'reste').find('[data-testid="total"]').classes()).not.toContain('rouge')
    expect(caseDe(w, 'reste').findAll('.nature.rouge').map((l) => net(l.html().replace(/<[^>]+>/g, ' ')))).toEqual(['CAPEX dépassé 183'])
  })
  it('option désactivée, période clôturée ou serveur d\'avant : les totaux de la synthèse, aucune ligne CAPEX ni OPEX', () => {
    const w = montePeriode(null)
    expect(w.find('.nature').exists()).toBe(false)
    expect(texte(w, 'budget')).not.toContain('—')
    expect(montePeriode({ base: { total: 1600 * K, capex: null, opex: null }, retenu: { total: 1750 * K, capex: null, opex: null }, ecart: { etat: 'depasse', total: 150 * K, capex: null, opex: null } }).find('.nature').exists()).toBe(false)
  })
})

describe('E5 : sous « Budget de l\'exercice », une ligne dit ce que les enveloppes totalisent', () => {
  const avecEnveloppes = (somme: number, ecart: number): SyntheseCampagnePeriodeApi => { const s = avec(DANS_LES_LIMITES); return { ...s, bandeau: { ...s.bandeau, enveloppesPortefeuilles: { somme, ecart } } } }
  it('budget plus grand que les enveloppes : l\'écart est dit « dans aucune enveloppe », montants rendus par le serveur', () => {
    const w = monter(avecEnveloppes(3430 * K, 68 * K))
    expect(net(w.get('[data-testid="ecart-enveloppes"]').text())).toBe('Enveloppes des portefeuilles : 3 430 k€ ; 68 k€ du budget ne sont dans aucune enveloppe.')
  })
  it('enveloppes au-delà du budget, ou égales : la ligne le dit aussi ; sans donnée : rien', () => {
    expect(net(monter(avecEnveloppes(3600 * K, -102 * K)).get('[data-testid="ecart-enveloppes"]').text())).toContain('102 k€ de plus que le budget')
    expect(net(monter(avecEnveloppes(3000 * K, 0)).get('[data-testid="ecart-enveloppes"]').text())).toContain('couvrent tout le budget')
    expect(monter(avec(DANS_LES_LIMITES)).find('[data-testid="ecart-enveloppes"]').exists()).toBe(false)
  })
})
