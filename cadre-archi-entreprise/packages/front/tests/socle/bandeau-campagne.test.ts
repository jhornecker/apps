import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import BandeauCampagnePeriode from '~/components/budget/campagne/BandeauCampagnePeriode.vue'
import { creerI18n } from '~/i18n/options'
import type { SyntheseCampagnePeriodeApi, VentilationAnnuelleApi } from '~/utils/grille-campagne'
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
  it('dans les limites : quatre cases, total puis CAPEX et OPEX, rien en rouge, trois non chiffrées', () => {
    const w = monter(avec(DANS_LES_LIMITES))
    expect(w.findAll('[data-testid^="case-"]').map((c) => c.attributes('data-testid'))).toEqual(['case-budget', 'case-retenus', 'case-reste', 'case-non_retenues'])
    expect(texte(w, 'budget')).toBe('Budget de l\'exercice 3 000 K€ CAPEX 1 800 OPEX 1 200')
    expect(texte(w, 'retenus')).toBe('Retenus 1 499 K€ CAPEX 900 OPEX 599')
    expect(texte(w, 'reste')).toBe('Reste à affecter 1 501 K€ CAPEX 900 OPEX 601')
    expect(texte(w, 'non_retenues')).toBe('Initiatives non retenues 1 713 K€ CAPEX 1 000 OPEX 713 3 non chiffrées, non comptées')
    expect(w.findAll('.rouge')).toHaveLength(0)
    expect(caseDe(w, 'budget').classes()).toContain('douce')
  })

  it('dépassement : la troisième case s\'appelle « Dépassement », retenus et dépassement en rouge, sans signe moins', () => {
    const w = monter(avec(DEPASSE))
    expect(texte(w, 'reste')).toBe('Dépassement 300 K€ CAPEX dépassé 150 OPEX dépassé 150')
    expect(texte(w, 'reste')).not.toContain('−')
    expect(texte(w, 'reste')).not.toContain('-')
    expect(texte(w, 'retenus')).toBe('Retenus 3 300 K€ CAPEX 1 950 OPEX 1 350')
    for (const [cle, sel] of [['retenus', '[data-testid="total"]'], ['retenus', '[data-testid="ligne-capex"]'], ['retenus', '[data-testid="ligne-opex"]'],
      ['reste', '[data-testid="total"]'], ['reste', '[data-testid="ligne-capex"]'], ['reste', '[data-testid="ligne-opex"]']] as const) {
      expect(rouge(w, cle, sel), `${cle} ${sel}`).toBe(true)
    }
    expect(rouge(w, 'budget', '[data-testid="total"]')).toBe(false)
    expect(rouge(w, 'non_retenues', '[data-testid="total"]')).toBe(false)
  })

  it('une seule nature dépasse : le titre et le total restent noirs, seule la ligne CAPEX passe en rouge (« CAPEX dépassé »), dans Retenus et dans le reste', () => {
    const w = monter(avec(UNE_NATURE))
    expect(texte(w, 'reste')).toBe('Reste à affecter 150 K€ CAPEX dépassé 150 OPEX 300')
    expect(texte(w, 'retenus')).toBe('Retenus 2 850 K€ CAPEX 1 950 OPEX 900')
    expect(rouge(w, 'retenus', '[data-testid="total"]')).toBe(false)
    expect(rouge(w, 'reste', '[data-testid="total"]')).toBe(false)
    expect(rouge(w, 'retenus', '[data-testid="ligne-capex"]')).toBe(true)
    expect(rouge(w, 'reste', '[data-testid="ligne-capex"]')).toBe(true)
    expect(rouge(w, 'retenus', '[data-testid="ligne-opex"]')).toBe(false)
    expect(rouge(w, 'reste', '[data-testid="ligne-opex"]')).toBe(false)
    expect(w.findAll('.rouge')).toHaveLength(2)
  })

  it('option désactivée : les quatre totaux seuls, aucune ligne CAPEX ni OPEX', () => {
    const w = monter(avec({
      budget: { total: 3000 * K, capex: null, opex: null }, retenus: { total: 1499 * K, capex: null, opex: null },
      reste: { etat: 'dedans', total: 1501 * K, capex: null, opex: null }, nonRetenues: { total: 1713 * K, capex: null, opex: null, nombre: 4, nonChiffrees: 0 },
    }))
    expect(texte(w, 'budget')).toBe('Budget de l\'exercice 3 000 K€')
    expect(texte(w, 'reste')).toBe('Reste à affecter 1 501 K€')
    expect(w.text()).not.toContain('CAPEX')
    expect(w.text()).not.toContain('OPEX')
  })

  it('dépassement sans ventilation : « Dépassement » en rouge, montant sans signe', () => {
    const w = monter(avec({
      budget: { total: 3000 * K, capex: null, opex: null }, retenus: { total: 3300 * K, capex: null, opex: null },
      reste: { etat: 'depasse', total: 300 * K, capex: null, opex: null }, nonRetenues: { total: 0, capex: null, opex: null, nombre: 0, nonChiffrees: 0 },
    }))
    expect(texte(w, 'reste')).toBe('Dépassement 300 K€')
    expect(rouge(w, 'reste', '[data-testid="total"]')).toBe(true)
  })

  it('non chiffrées : singulier pour une, rien pour zéro', () => {
    const une = monter(avec({ ...DANS_LES_LIMITES, nonRetenues: { ...DANS_LES_LIMITES.nonRetenues, nonChiffrees: 1 } }))
    expect(texte(une, 'non_retenues')).toContain('1 non chiffrée, non comptée')
    const zero = monter(avec({ ...DANS_LES_LIMITES, nonRetenues: { ...DANS_LES_LIMITES.nonRetenues, nonChiffrees: 0 } }))
    expect(zero.find('[data-testid="non-chiffrees"]').exists()).toBe(false)
  })

  it('enveloppe globale non saisie : budget et reste « — »', () => {
    const w = monter(avec({ ...DANS_LES_LIMITES, budget: { total: null, capex: null, opex: null }, reste: { etat: null, total: null, capex: null, opex: null } }))
    expect(texte(w, 'budget')).toBe('Budget de l\'exercice — K€')
    expect(texte(w, 'reste')).toBe('Reste à affecter — K€')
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

describe('BandeauCampagnePeriode : campagne de période (inchangée)', () => {
  it('garde ses quatre cases base, retenu, écart, atterrissage', () => {
    const w = mount(BandeauCampagnePeriode, { props: { synthese: syntheseT1(), portee: 'Digital, Data', libelle }, global })
    expect(w.find('[data-testid^="case-"]').exists()).toBe(false)
    expect(net(w.text())).toContain('+20')
  })
})
