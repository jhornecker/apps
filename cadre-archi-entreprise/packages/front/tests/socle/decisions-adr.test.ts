/* eslint-disable vue/one-component-per-file -- composants factices de test */
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import OngletDecisions from '~/components/fiches/OngletDecisions.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import MenuStatut from '~/components/socle/MenuStatut.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau from '~/components/socle/Tableau.vue'
import { creerI18n } from '~/i18n/options'
import { construireCorps } from '~/utils/actions'
import { configDecision, motifRequisPourStatut } from '~/utils/decision'
import { configTache } from '~/utils/taches'

const FormulaireFactice = defineComponent({ props: { action: { type: Object, required: true } }, setup: (p) => () => h('div', { class: 'formulaire-stub' }, String((p.action as { cle: string }).cle)) })

describe('formulaire de décision commun (séance et hors séance)', () => {
  const rapport = (issue: string, extra: Record<string, string> = {}) =>
    construireCorps(configDecision('REV-2026-09'), { issue, motif: 'Parce que', ...extra }, 'ADR-001')
  it('un report exige la première tâche, qui part en liste ; la revue est imposée', () => {
    expect(rapport('reporte').erreurs.map((e) => e.cle)).toEqual(['tache.libelle', 'tache.responsable', 'tache.echeance'])
    const r = rapport('reporte', { 'tache.libelle': 'Chiffrer', 'tache.responsable': 'm.martin', 'tache.echeance': '2027-01-15' })
    expect(r.erreurs).toEqual([])
    expect(r.corps).toEqual({ id: 'ADR-001', revue: 'REV-2026-09', issue: 'reporte', motif: 'Parce que', taches: [{ libelle: 'Chiffrer', responsable: 'm.martin', echeance: '2027-01-15' }] })
  })
  it('accepter : le motif est requis, la tâche et la date de revue ne comptent que si pertinentes', () => {
    expect(construireCorps(configDecision('REV-2026-09'), { issue: 'accepte' }, 'ADR-001').erreurs).toEqual([{ cle: 'motif', code: 'requis' }])
    const r = rapport('accepte', { 'tache.libelle': 'ignorée' })
    expect(r.erreurs).toEqual([])
    expect(r.corps).not.toHaveProperty('taches')
    expect(rapport('accepte', { dateRevue: '2027-06-30' }).corps).toMatchObject({ dateRevue: '2027-06-30' })
  })
  it('hors séance : pas de revue imposée, pas de report proposé', () => {
    const c = configDecision()
    expect(c.constantes).toBeUndefined()
    expect(c.champs[0]?.options).toEqual(['accepte', 'refuse', 'complement_demande'])
  })
  it('un statut d\'ADR qui défait une décision exige un motif', () => {
    expect(motifRequisPourStatut('adr', 'propose', 'brouillon')).toBe(true)
    expect(motifRequisPourStatut('adr', 'accepte', 'deprecie')).toBe(true)
    expect(motifRequisPourStatut('adr', 'brouillon', 'propose')).toBe(false)
    expect(motifRequisPourStatut('initiative', 'brouillon', 'en_qualification')).toBe(false)
  })
})

describe('MenuStatut : motif exigé', () => {
  let ecrire: ReturnType<typeof vi.fn>
  beforeEach(() => {
    ecrire = vi.fn(async () => ({}))
    vi.stubGlobal('useApi', () => ({ ecrire }))
    vi.stubGlobal('useI18nStatut', () => ({ libelleStatut: (_t: string, s: string) => s }))
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const global = { plugins: [creerI18n()], components: { Pill }, stubs: { FormulaireCommande: FormulaireFactice } }
  it('retour en brouillon : un dialogue demande le motif, rien n\'est envoyé avant', async () => {
    const w = mount(MenuStatut, { props: { id: 'ADR-001', type: 'adr', statut: 'propose', atteignables: ['brouillon'] }, global, attachTo: document.body })
    await w.find('button.declencheur').trigger('click')
    await w.find('[role="menuitem"]').trigger('click')
    expect(w.find('.formulaire-stub').text()).toBe('motif_statut')
    expect(ecrire).not.toHaveBeenCalled()
    w.unmount()
  })
  it('proposer (sans motif exigé) : appel direct', async () => {
    const w = mount(MenuStatut, { props: { id: 'ADR-001', type: 'adr', statut: 'brouillon', atteignables: ['propose'] }, global, attachTo: document.body })
    await w.find('button.declencheur').trigger('click')
    await w.find('[role="menuitem"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/changerStatut', 'POST', { id: 'ADR-001', vers: 'propose' })
    w.unmount()
  })
})

describe('onglet Décisions d\'un ADR', () => {
  let ecrire: ReturnType<typeof vi.fn>
  beforeEach(() => {
    ecrire = vi.fn(async () => ({}))
    vi.stubGlobal('useApi', () => ({ ecrire }))
    vi.stubGlobal('useFormat', () => ({ date: (d: string) => d }))
    vi.stubGlobal('useSession', () => ({ aRole: () => true }))
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('ref', ref)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const global = { plugins: [creerI18n()], components: { Carte, EtatVide, Tableau }, stubs: { FormulaireCommande: FormulaireFactice } }
  const fiche = {
    id: 'ADR-002', type: 'adr', statut: 'propose', titre: 'x', sections: [], onglets: [],
    brut: {
      validePar: 'c.bernard',
      trace: [
        { date: '2026-10-20', auteur: 'c.bernard', nature: 'issue', issue: 'complement_demande', de: 'propose', vers: 'propose', revue: null, motif: 'Chiffrage manquant' },
        { date: '2026-11-02', auteur: 'a.durand', nature: 'transition', issue: null, de: 'propose', vers: 'brouillon', revue: null, motif: 'Texte à reprendre' },
      ],
      taches: [
        { id: 'T-01', libelle: 'Chiffrer', responsable: 'k.leroy', echeance: '2026-12-01', statut: 'todo', revue: null, issue: 'complement_demande', creeLe: '2026-10-20', creePar: 'c.bernard', clotureLe: null, cloturePar: null, motif: '' },
        { id: 'T-02', libelle: 'Comparer', responsable: 'k.leroy', echeance: '2026-11-30', statut: 'abandonnee', revue: 'REV-2026-09', issue: 'reporte', creeLe: '2026-10-22', creePar: 'a.durand', clotureLe: '2026-11-05', cloturePar: 'a.durand', motif: 'Déjà écartée' },
      ],
    },
  } as never

  it('la trace montre chaque issue et transition, la plus récente d\'abord, avec motif et origine « hors séance »', () => {
    const w = mount(OngletDecisions, { props: { fiche }, global })
    const lignes = w.findAll('table')[0]?.findAll('tbody tr') ?? []
    expect(lignes).toHaveLength(2)
    expect(lignes[0]?.text()).toContain('Texte à reprendre')
    expect(lignes[0]?.text()).toContain('Transition')
    expect(lignes[1]?.text()).toContain('Hors séance')
    expect(lignes[1]?.text()).toContain('Chiffrage manquant')
    expect(w.text()).toContain('Décision validée par c.bernard')
  })
  it('les tâches disent leur origine (hors séance ou revue) et le suivi d\'une tâche abandonnée', () => {
    const w = mount(OngletDecisions, { props: { fiche }, global })
    const lignes = w.findAll('table')[1]?.findAll('tbody tr') ?? []
    expect(lignes).toHaveLength(2)
    expect(lignes[0]?.text()).toContain('Hors séance')
    expect(lignes[1]?.text()).toContain('Séance REV-2026-09')
    expect(lignes[1]?.text()).toContain('Motif : Déjà écartée')
  })
  it('« fait » se choisit sur place ; « abandonnée » demande le motif ; « + » ouvre le formulaire d\'ajout', async () => {
    const w = mount(OngletDecisions, { props: { fiche }, global })
    await w.find('select[aria-label="Statut de la tâche T-01"]').setValue('done')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/gererTacheAdr', 'POST', { adr: 'ADR-002', operation: 'statut', id: 'T-01', statut: 'done' })
    ecrire.mockClear()
    await w.find('select[aria-label="Statut de la tâche T-01"]').setValue('abandonnee')
    expect(w.find('.formulaire-stub').text()).toBe('abandonner_tache')
    expect(ecrire).not.toHaveBeenCalled()
    await w.find('[aria-label="Ajouter une tâche"]').trigger('click')
    expect(w.find('.formulaire-stub').text()).toBe('ajouter_tache')
  })
  it('formulaires de tâche : abandon avec motif obligatoire, correction pré-remplie', () => {
    const t = (fiche as { brut: { taches: never[] } }).brut.taches[0]
    expect(construireCorps(configTache('abandonner', t), {}, 'ADR-002').erreurs).toEqual([{ cle: 'motif', code: 'requis' }])
    expect(construireCorps(configTache('abandonner', t), { motif: 'x' }, 'ADR-002').corps).toEqual({ adr: 'ADR-002', operation: 'statut', id: 'T-01', statut: 'abandonnee', motif: 'x' })
    expect(configTache('modifier', t).champs.map((c) => c.defaut)).toEqual(['Chiffrer', 'k.leroy', '2026-12-01'])
  })
})
