import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BlocJurisprudence from '~/components/fiches/BlocJurisprudence.vue'
import Carte from '~/components/socle/Carte.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau from '~/components/socle/Tableau.vue'
import { creerI18n } from '~/i18n/options'

const DECISION = { adr: 'ADR-010', titre: 'Écart accepté <img src=x onerror=alert(1)>', statut: 'acceptee', dateDecision: '2026-06-01', relation: 'accepte_ecart', initiative: 'INI-002', evaluation: 'ecart' }
const REGLE = { cible: { type: 'regle', id: 'REG-SAAS-02' }, regles: [{ regle: 'REG-SAAS-02', titre: 'Réversibilité', decisions: [DECISION], total: 1 }], comparables: [] }
const INI = {
  cible: { type: 'initiative', id: 'INI-001' },
  regles: [{ regle: 'REG-SAAS-02', titre: 'Réversibilité', decisions: [], total: 0 }],
  comparables: [{ adr: 'ADR-010', titre: 'Écart accepté', statut: 'acceptee', dateDecision: '2026-06-01', initiative: 'INI-002', score: 6, raisons: [{ code: 'regle_ecart', ref: 'REG-SAAS-02' }, { code: 'categorie', ref: 'evolution' }] }],
}
const appels: string[] = []
let reponses: Record<string, unknown> = {}
let roles = ['architecte']
beforeEach(() => {
  appels.length = 0
  roles = ['architecte']
  reponses = {}
  vi.stubGlobal('useApi', () => ({
    lire: async (c: string) => {
      const r = reponses[c]
      if (r === undefined || r instanceof Error) throw r ?? new Error('absent')
      return r
    },
    ecrire: async (c: string) => {
      appels.push(c)
      const r = reponses[c]
      if (r instanceof Error) throw r
      return r
    },
  }))
  vi.stubGlobal('useSession', () => ({ aRole: (...r: string[]) => r.some((x) => roles.includes(x)) }))
  vi.stubGlobal('useFormat', () => ({ date: (d: string | null) => d ?? '' }))
})
const monter = (id: string) =>
  mount(BlocJurisprudence, { props: { id }, global: { plugins: [creerI18n()], components: { Carte, IdLink, Pill, Tableau }, stubs: { NuxtLink: { template: '<a><slot /></a>' } } } })

describe('BlocJurisprudence', () => {
  it('règle : décision avec relation, statut, date, évaluation ; titre affiché comme texte', async () => {
    reponses['jurisprudence/REG-SAAS-02'] = REGLE
    const w = monter('REG-SAAS-02')
    await flushPromises()
    expect(w.text()).toContain('Accepte un écart')
    expect(w.text()).toContain('2026-06-01')
    expect(w.text()).toContain('Écart')
    expect(w.find('img').exists()).toBe(false)
    expect(w.text()).not.toContain('Proposer avec l')
  })

  it('règle sans décision : état vide ; erreur de chargement', async () => {
    reponses['jurisprudence/REG-SAAS-02'] = { ...REGLE, regles: [{ ...REGLE.regles[0], decisions: [], total: 0 }] }
    const w = monter('REG-SAAS-02')
    await flushPromises()
    expect(w.text()).toContain('Aucune décision rendue')
    const e = monter('REG-AUTRE-01')
    await flushPromises()
    expect(e.find('[role=alert]').text()).toContain("n'ont pas pu être chargées")
  })

  it('initiative : comparables avec raisons ; l\'architecte propose, suggestion non enregistrée', async () => {
    reponses['jurisprudence/INI-001'] = INI
    reponses['commandes/proposerDecisionsComparables'] = { degrade: false, propositions: [{ adr: 'ADR-010', titre: 'Écart accepté', statut: 'acceptee', dateDecision: '2026-06-01', motif: 'Même écart <b>SaaS</b>.' }] }
    const w = monter('INI-001')
    await flushPromises()
    expect(w.text()).toContain('Règle en écart commune (REG-SAAS-02) · Même catégorie')
    await w.find('button.proposer').trigger('click')
    await flushPromises()
    expect(appels).toEqual(['commandes/proposerDecisionsComparables'])
    expect(w.text()).toContain('Même écart <b>SaaS</b>.')
    expect(w.find('b').exists()).toBe(false)
  })

  it('mode dégradé, et bouton absent hors architecte', async () => {
    reponses['jurisprudence/INI-001'] = INI
    reponses['commandes/proposerDecisionsComparables'] = { degrade: true, propositions: [] }
    const w = monter('INI-001')
    await flushPromises()
    await w.find('button.proposer').trigger('click')
    await flushPromises()
    expect(w.text()).toContain("L'assistant n'est pas disponible")
    roles = ['lecteur']
    const l = monter('INI-001')
    await flushPromises()
    expect(l.find('button.proposer').exists()).toBe(false)
  })
})
