import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import DialogueGraphe from '~/components/evaluation/DialogueGraphe.vue'
import OngletEvaluations from '~/components/evaluation/OngletEvaluations.vue'
import SourcesEvaluation from '~/components/evaluation/SourcesEvaluation.vue'
import PageEvaluation from '~/pages/evaluations/[id].vue'
import { lienFiche } from '~/utils/ids'
import * as F from './l5-fixtures'
import { api, ecrire, global, navigateTo, preparer, refus } from './l5-commun'

// UX-E10-F11 : écrans de l'évaluation d'architecture (maquettes 03, 04), sur les sorties du serveur.
const lecteur = (roles: string[]) => vi.stubGlobal('useSession', () => ({ aRole: (r: string) => roles.includes(r), etat: ref({ roles }) }))
const monter = async (id: string, lecture = id === 'EVA-001' ? F.evaluationGraphe : F.evaluationRegles, query: Record<string, string> = {}) => {
  preparer(query, { id })
  lecteur(['architecte'])
  // Une seule lecture : l'évaluation porte la note d'architecture et son geste (aucun appel à `applications/:id/architecture`).
  const lire = api(async (c) => (c.startsWith('references?') ? [{ id: 'REV-2026-12', type: 'instance', titre: 'Design authority du 17/12/2026', statut: 'planifiee' }] : lecture))
  const w = mount(PageEvaluation, { global: global() })
  await flushPromises()
  return { w, lire }
}
const bouton = (w: VueWrapper, texte: string) => w.findAll('button').find((b) => b.text().startsWith(texte))
beforeEach(() => preparer())
afterEach(() => vi.unstubAllGlobals())

describe('page 1 · sources et graphe', () => {
  it('dessine le C1 avec les modes d’échange ; « Valider le graphe » est désactivé tant qu’une contradiction est ouverte', async () => {
    const { w } = await monter('EVA-001')
    expect(w.find('svg.schema').exists()).toBe(true)
    expect(w.findAll('g.relation.mode--evenement').length).toBeGreaterThan(0)
    expect(w.find('[data-raison="contradictions"]').text()).toContain('Valider le graphe')
    expect(w.text()).toContain('Graphe non validé')
  })
  it('tranche une contradiction (trancherContradiction) puis relit ; un refus s’affiche', async () => {
    const { w, lire } = await monter('EVA-001')
    await w.find('[data-cle="k1"]').findAll('button')[1]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/trancherContradiction', 'POST', { id: 'EVA-001', cle: 'k1', issue: 'retenue', retenue: 1 })
    expect(lire.mock.calls.filter(([c]) => c === 'evaluations/EVA-001')).toHaveLength(2)

    ecrire.mockImplementation(async () => { throw refus('etat_incompatible') })
    await bouton(w, 'Ignorer')?.trigger('click')
    await flushPromises()
    expect(w.text()).toContain('L\'objet n\'est pas dans un état qui permet cette action.')
  })
  it('ajoute un élément : le graphe entier part à modifierGraphe avec une clé libre', async () => {
    const g = F.evaluationGraphe.evaluation.graphe
    const d = mount(DialogueGraphe, { props: { evaluation: 'EVA-001', graphe: g, nature: 'element', cle: null }, global: global() })
    await d.find('input[maxlength="200"]').setValue('Application mobile terrain')
    await d.find('form').trigger('submit')
    await flushPromises()
    const [, , corps] = ecrire.mock.calls[0] as [string, string, { graphe: typeof g }]
    expect(corps.graphe.elements).toHaveLength(g.elements.length + 1)
    expect(corps.graphe.elements.at(-1)).toMatchObject({ nom: 'Application mobile terrain', type: 'conteneur', application: null })
    expect(corps.graphe.echanges).toEqual(g.echanges)
  })
  it('importe un graphe en markdown déposé (importerGrapheMarkdown)', async () => {
    const w = mount(SourcesEvaluation, { props: { lecture: F.evaluationGraphe }, global: global() })
    const f = new File(['# Graphe'], 'graphe.md', { type: 'text/markdown' })
    w.findComponent({ name: 'ZoneDepot' }).vm.$emit('fichiers', [f])
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/importerGrapheMarkdown', 'POST', { id: 'EVA-001', markdown: '# Graphe' })
    expect(w.emitted('change')).toHaveLength(1)
  })
})

describe('page 2 · évaluation', () => {
  it('s’ouvre sur les règles d’une évaluation au graphe validé ; crée la NC d’un écart', async () => {
    const { w } = await monter('EVA-002')
    expect(w.text()).toContain('Règles applicables groupées par famille')
    expect(w.text()).toContain('REG-SAAS-01')
    await bouton(w, 'Créer la NC')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerNcDepuisEvaluation', 'POST', { id: 'EVA-002', regles: ['REG-INT-01'] })
  })
  it('conteste un verdict (enregistrerVerdict) ; rédige l’ADR inscrite à la prochaine séance ; valide l’évaluation', async () => {
    const { w } = await monter('EVA-002')
    await bouton(w, 'Contester')?.trigger('click')
    const d = w.find('.dialogue form, form.dialogue')
    await d.find('select').setValue('ecart')
    await d.trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/enregistrerVerdict', 'POST', expect.objectContaining({ id: 'EVA-002', regle: 'REG-DON-02', statut: 'ecart', gravite: 'moyenne' }))

    expect(bouton(w, 'Rédiger l\'ADR')?.text()).toContain(`(${String(F.evaluationRegles.creations.points)})`)
    await bouton(w, 'Rédiger l\'ADR')?.trigger('click')
    await flushPromises()
    const adr = w.findAll('form.dialogue').at(-1)
    await adr?.find('input').setValue('Comité d\'architecture')
    await adr?.trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/redigerAdrEvaluation', 'POST', { id: 'EVA-002', decideur: 'Comité d\'architecture', seance: 'REV-2026-12' })

    await bouton(w, 'Valider l\'évaluation')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/validerEvaluation', 'POST', { id: 'EVA-002' })
  })
  it('lecteur : gestes désactivés avec leur raison ; la note d’architecture suit le geste du serveur, sans autre lecture', async () => {
    const { w, lire } = await monter('EVA-002', F.evaluationLecteur)
    expect(w.findAll('[data-raison="role"]').length).toBeGreaterThan(3)
    expect(bouton(w, 'Créer la NC')?.attributes('aria-disabled')).toBe('true')
    expect(F.evaluationLecteur.gestes.noterArchitecture.permis).toBe(false)
    expect(w.find('[data-testid="note-compte"]').exists()).toBe(true)
    expect(lire.mock.calls.map(([c]) => c)).toEqual(['evaluations/EVA-002'])
    const familles = async (l: typeof F.evaluationRegles): Promise<number> => {
      const x = await monter('EVA-002', l)
      await x.w.findAll('[role="radio"]').find((b) => b.text() === 'Par principe ou famille')?.trigger('click')
      return x.w.findAll('button.declencheur').length
    }
    expect(await familles(F.evaluationLecteur)).toBe(0)
    expect(await familles(F.evaluationRegles)).toBeGreaterThan(0)
  })
  it('sans l’extension Architecture : aucune trace des NC (gestes masqués, libellés neutres)', async () => {
    const { w } = await monter('EVA-002', F.evaluationSansArchitecture)
    expect(F.evaluationSansArchitecture.gestes.creerNc).toBeNull()
    expect(bouton(w, 'Créer la NC')).toBeUndefined()
    expect(bouton(w, 'Créer les')).toBeUndefined()
    expect(w.text()).not.toContain('NC proposées')
    expect(w.text()).toContain('écarts')
    expect(w.text()).not.toMatch(/\bNC\b/)
    await w.vm.$nextTick()
  })
  it('sources (page 1) : liste et nombre rendus par le serveur ; sans l’extension, la fiche ne cite pas les NC', async () => {
    const a = mount(SourcesEvaluation, { props: { lecture: F.evaluationGraphe }, global: global() })
    expect(a.text()).toContain(`(qualification, capacités servies, NC)`)
    expect(a.text()).toContain(String(F.evaluationGraphe.sources.nombre))
    const b = mount(SourcesEvaluation, { props: { lecture: F.evaluationSansArchitecture }, global: global() })
    expect(b.text()).not.toMatch(/\bNC\b/)
  })
})

describe('onglet Évaluations de la fiche application', () => {
  it('liste les évaluations ; « Nouvelle évaluation » lance puis ouvre l’évaluation créée', async () => {
    api(async () => F.ongletEvaluations)
    ecrire.mockImplementation(async () => ({ id: 'EVA-003' }))
    const w = mount(OngletEvaluations, { props: { id: 'APP-002' }, global: global() })
    await flushPromises()
    expect(w.findAll('tbody tr')).toHaveLength(F.ongletEvaluations.evaluations.length)
    await bouton(w, 'Nouvelle évaluation')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/lancerEvaluation', 'POST', { application: 'APP-002' })
    expect(navigateTo).toHaveBeenCalledWith('/evaluations/EVA-003')
    expect(lienFiche('EVA-001')).toBe('/evaluations/EVA-001')
  })
  it('lecteur : « Nouvelle évaluation » désactivé avec sa raison', async () => {
    api(async () => F.ongletEvaluationsLecteur)
    const w = mount(OngletEvaluations, { props: { id: 'APP-002' }, global: global() })
    await flushPromises()
    expect(w.find('[data-raison="role"]').text()).toContain('Nouvelle évaluation')
  })
})
