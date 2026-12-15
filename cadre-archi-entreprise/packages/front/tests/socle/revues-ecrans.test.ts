import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import OptionsDecision from '~/components/fiches/OptionsDecision.vue'
import PanneauRendreDecision from '~/components/fiches/PanneauRendreDecision.vue'
import ProposerDecisionRevue from '~/components/validation/ProposerDecisionRevue.vue'
import VoletBudgetRevue from '~/components/validation/VoletBudgetRevue.vue'
import { creerI18n } from '~/i18n/options'
import { codeLot, couleurEtatRevue, estTranchee, listeDe, lotsDuPerimetre, statutDecisionRevue, eurosDepuisK } from '~/utils/revues-engagement'
import { decisionRevue, revueB, volet } from './revues-fixtures'

const i18n = creerI18n()
const global = { plugins: [i18n], stubs: { NuxtLink: { template: '<a><slot /></a>' }, Infobulle: { template: '<span><slot /></span>' } } }
const toutes = { portee: 'initiative' as const, lots: [] }

describe('affichage des revues : helpers', () => {
  it('lots en liste lisible, issue figée = revue tranchée, montants saisis en k€', () => {
    expect(codeLot('INI-001-L2')).toBe('L2')
    expect(listeDe(['L1', 'L2'], 'fr')).toBe('L1 et L2')
    expect(lotsDuPerimetre({ portee: 'lots', lots: [{ id: 'INI-001-L1', titre: 'a' }, { id: 'INI-001-L2', titre: 'b' }] }, 'fr')).toBe('L1 et L2')
    expect(lotsDuPerimetre(toutes, 'fr')).toBe('')
    expect(estTranchee({ issue: 'go' })).toBe(true)
    expect(estTranchee({ issue: null })).toBe(false)
    expect(couleurEtatRevue('inconnu')).toBe('brouillon')
    expect(statutDecisionRevue({ issue: 'go_reserves', decision: null })).toBe('partielle')
    expect(eurosDepuisK('1 100')).toBe(1_100_000)
    expect(eurosDepuisK('980,5')).toBe(980_500)
    expect(eurosDepuisK('abc')).toBeNull()
  })
})

describe('volet budgétaire : tout vient du serveur', () => {
  it('avant la séance : déjà validé + demande = budget après, décision du comité', () => {
    const w = mount(VoletBudgetRevue, { props: { volet: volet(), perimetre: toutes, issues: ['go', 'ajourne'] }, global })
    const t = w.text().replaceAll(/[\u202f\u00a0]/g, ' ')
    expect(t).toContain('Déjà validé')
    expect(t).toContain('1 200 k€')
    expect(t).toContain('300 k€')
    expect(t).toContain('1 500 k€')
    expect(w.find('input').exists()).toBe(false)
  })
  it('sans l\'extension Budget (montants absents) : seulement les durées, jamais de montant inventé', () => {
    const v = volet({ avant: { montant: null, dureeTrimestres: 4 }, demande: { ecart: { montant: null, dureeTrimestres: 2 }, nature: 'supplementaire' }, apres: { montant: null, dureeTrimestres: 6 } })
    const w = mount(VoletBudgetRevue, { props: { volet: v, perimetre: toutes }, global })
    expect(w.text()).not.toContain('k€')
    expect(w.text()).toContain('2 trimestres')
  })
  it('revue tranchée : volet figé, rien ne se saisit', () => {
    const v = volet({ decision: 'valide_en_partie', accorde: { ecart: { montant: 200_000, dureeTrimestres: 1 }, enTotalite: false } })
    const w = mount(VoletBudgetRevue, { props: { volet: v, figee: true, perimetre: toutes }, global })
    expect(w.text().replaceAll(/[\u202f\u00a0]/g, ' ')).toContain('200 k€')
    expect(w.findAll('input, select, button')).toHaveLength(0)
  })
  it('édition : changer la durée ou la nature envoie la modification, le serveur recalcule', async () => {
    const w = mount(VoletBudgetRevue, { props: { volet: volet(), perimetre: toutes, edition: { lots: [{ id: 'INI-001-L1', titre: 'Lot un' }], occupe: false } }, global })
    await w.find('select').setValue('3')
    expect(w.emitted('modifier')?.[0]).toEqual([{ duree: 3 }])
    await w.find('.bascule button:not(.actif)').trigger('click')
    expect(w.emitted('modifier')?.[1]).toEqual([{ nature: 'initiale' }])
    await w.find('input.saisie-montant').setValue('350')
    await w.find('input.saisie-montant').trigger('change')
    expect(w.emitted('modifier')?.[2]).toEqual([{ montant: 350_000 }])
  })
})

describe('options et document de la décision', () => {
  const ecrire = vi.fn(async () => ({}))
  beforeEach(() => {
    ecrire.mockClear()
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const monter = (vue = decisionRevue()) => mount(OptionsDecision, { props: { vue, lots: [], pieces: [] }, global })

  it('options du serveur : recommandée signalée, lot qui repasse en revue ; « Recommander » renvoie la liste entière', async () => {
    const w = monter()
    expect(w.find('[data-testid="option-O2"]').text()).toContain('Phase 1 seulement')
    expect(w.find('[data-testid="option-O2"]').text()).toContain('L3')
    await w.find('[data-testid="option-O1"] button.petit:not(.stylo)').trigger('click')
    await flushPromises()
    const [chemin, , corps] = ecrire.mock.calls[0] as unknown as [string, string, { decision: string; options: { id: string; recommandee: boolean }[] }]
    expect(chemin).toBe('commandes/definirOptionsDecision')
    expect(corps.decision).toBe('DEC-037')
    expect(corps.options.map((o) => [o.id, o.recommandee])).toEqual([['O1', true], ['O2', false]])
  })
  it('sans geste du serveur : aucun bouton de modification', () => {
    const v = decisionRevue()
    const w = monter({ ...v, gestes: { ...v.gestes, modifierOptions: { permis: false, raison: 'role' }, definirDocument: { permis: false, raison: 'role' } } })
    expect(w.find('button').exists()).toBe(false)
  })
})

describe('panneau « Rendre la décision »', () => {
  const ecrire = vi.fn(async () => ({}))
  beforeEach(() => {
    ecrire.mockClear()
    vi.stubGlobal('useApi', () => ({ lire: vi.fn(), ecrire }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })

  it('prérempli par le serveur ; seuls les choix permis sont proposés ; l\'enregistrement envoie ce qui est saisi', async () => {
    const w = mount(PanneauRendreDecision, { props: { vue: decisionRevue() }, global })
    const groupes = w.findAll('[role="group"]')
    expect(groupes[0]?.find('button[aria-pressed="true"]').text()).toContain('Phase 1 seulement')
    expect(groupes[1]?.findAll('button').map((b) => b.text())).toHaveLength(3)
    expect(groupes[1]?.find('button[aria-pressed="true"]').text()).toBe('Validé en partie')
    await w.find('[data-testid="enregistrer-decision"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/rendreDecisionRevue', 'POST', expect.objectContaining({ decision: 'DEC-037', optionRetenue: 'O2', choix: 'valide_en_partie', dureeAccordee: 1 }))
    expect(w.emitted('rendue')).toHaveLength(1)
  })
  it('« Refusé » n\'envoie ni montant ni durée ; « Suspendu » repart du budget actuel du projet, jamais de l\'écart demandé', async () => {
    const w = mount(PanneauRendreDecision, { props: { vue: decisionRevue() }, global })
    const boutons = w.findAll('[role="group"]')[1]?.findAll('button') ?? []
    await boutons.find((b) => b.text() === 'Refusé')?.trigger('click')
    expect(w.find('input[inputmode="numeric"]').exists()).toBe(false)
    await w.find('[data-testid="enregistrer-decision"]').trigger('click')
    await flushPromises()
    const envoye = (ecrire.mock.calls.at(-1) as unknown[] | undefined)?.[2] as Record<string, unknown>
    expect(envoye).toMatchObject({ choix: 'refuse' })
    expect(envoye).not.toHaveProperty('montantAccorde')
    expect(envoye).not.toHaveProperty('dureeAccordee')

    const vue = decisionRevue()
    const suspendu = mount(PanneauRendreDecision, {
      props: { vue: { ...vue, revue: { ...vue.revue, type: 'intermediaire' }, choix: [{ choix: 'suspendu', issue: 'suspendu', geste: { permis: true, raison: null } }] } }, global,
    })
    await suspendu.findAll('[role="group"]')[1]?.find('button').trigger('click')
    const champs = suspendu.findAll('input[inputmode="numeric"]').map((i) => (i.element as HTMLInputElement).value)
    expect(champs).toEqual(['1200000', '4'])
  })
  it('un refus du serveur s\'affiche et le panneau reste ouvert', async () => {
    ecrire.mockRejectedValueOnce({ data: { code: 'validation', detail: 'chiffre_manquant' }, statusCode: 400 })
    const w = mount(PanneauRendreDecision, { props: { vue: decisionRevue() }, global })
    await w.find('[data-testid="enregistrer-decision"]').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.emitted('rendue')).toBeUndefined()
  })
})

describe('« Proposer la décision ▾ » au clavier', () => {
  it('le focus va au premier article à l\'ouverture, les flèches le déplacent, Échap ferme et rend le focus au bouton', async () => {
    const w = mount(ProposerDecisionRevue, { props: { revue: revueB(), occupe: false, avecMontant: false }, global, attachTo: document.body })
    const bouton = w.find('button[aria-haspopup="menu"]')
    await bouton.trigger('click')
    await flushPromises()
    const articles = w.findAll('[role="menuitem"]')
    expect(document.activeElement).toBe(articles[0]?.element)
    await w.find('[role="menu"]').trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(articles[1]?.element)
    await w.find('[role="menu"]').trigger('keydown', { key: 'ArrowUp' })
    await w.find('[role="menu"]').trigger('keydown', { key: 'ArrowUp' })
    expect(document.activeElement).toBe(articles.at(-1)?.element)
    await w.find('[role="menu"]').trigger('keydown', { key: 'Escape' })
    expect(w.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(bouton.element)
    w.unmount()
  })
})
