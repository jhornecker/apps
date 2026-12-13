/* eslint-disable vue/one-component-per-file -- composants factices de test */
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref } from 'vue'
import BandeauVerdictsAssistant from '~/components/evaluation/BandeauVerdictsAssistant.vue'
import NoteArchitectureEvaluation from '~/components/evaluation/NoteArchitectureEvaluation.vue'
import ReglesEvaluation from '~/components/evaluation/ReglesEvaluation.vue'
import VerdictProposeAssistant from '~/components/evaluation/VerdictProposeAssistant.vue'
import CelluleNote from '~/components/notation/CelluleNote.vue'
import DialogueImportNotation from '~/components/notation/DialogueImportNotation.vue'
import GestesParc from '~/components/notation/GestesParc.vue'
import OngletNotation from '~/components/notation/OngletAdequation.vue'
import SyntheseNotation from '~/components/notation/SyntheseNotation.vue'
import ZoneDepot from '~/components/socle/ZoneDepot.vue'
import { creerI18n } from '~/i18n/options'
import type { ApercuImportNotationApi, LigneParc } from '~/utils/notation'
import * as F from './assistant-fixtures'
import * as N from './notation-fixtures'

// UX-E10-L6 : gestes d'écriture de l'assistant et de l'import (retenir, rejeter, tout retenir, demander, aperçu puis application,
// refus). Données générées par packages/application/tests/assistant-fixtures.test.ts.

const socle = Object.fromEntries(Object.entries(import.meta.glob<{ default: object }>('../../app/components/socle/*.vue', { eager: true })).map(([c, m]) => [c.split('/').pop()?.replace('.vue', '') ?? c, m.default]))
const NuxtLink = defineComponent({ props: { to: { type: [String, Object], default: '#' } }, setup: (p, { slots }) => () => h('a', { href: typeof p.to === 'string' ? p.to : '#' }, slots['default']?.()) })
const Dialogue = defineComponent({
  props: { titre: { type: String, default: '' } },
  emits: ['ferme', 'soumet'],
  setup: (p, { slots }) => () => h('div', { class: 'dialogue', 'data-titre': p.titre }, [slots['default']?.(), h('div', { class: 'pied' }, slots['pied']?.())]),
})
const global = () => ({ plugins: [creerI18n()], components: { ...socle, NuxtLink, Dialogue }, stubs: { Dialogue } })
const ecrire = vi.fn<(...args: unknown[]) => Promise<unknown>>(async () => ({}))
const lire = vi.fn<(c: string) => Promise<unknown>>(async () => ({}))
const refus = () => Object.assign(new Error('refus'), { statusCode: 403, data: { code: 'non_autorise' } })

beforeEach(() => {
  ecrire.mockReset()
  ecrire.mockImplementation(async () => ({}))
  lire.mockReset()
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('navigateTo', vi.fn())
  vi.stubGlobal('useApi', () => ({ lire, ecrire }))
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const monterOnglet = async (onglet = F.onglet, volet: 'technique' | 'fonctionnelle' = 'technique') => {
  lire.mockImplementation(async (c) => {
    if (c.endsWith('/adequation/technique')) return { ...N.adequationTechnique, application: { ...N.adequationTechnique.application, id: 'APP-001' } }
    if (c.endsWith('/adequation/fonctionnelle')) return { ...N.adequationFonctionnelle, application: { ...N.adequationFonctionnelle.application, id: 'APP-001' } }
    return c.endsWith('/onglet') ? onglet : { ...F.apercu }
  })
  const w = mount(OngletNotation, { props: { id: 'APP-001', volet }, global: global() })
  await flushPromises()
  return w
}

describe('UX-E10-F12 : propositions dans l’onglet Notation', () => {
  it('affiche chaque proposition, sa preuve et son effet ; « Retenir » puis « Rejeter » écrivent et relisent la fiche', async () => {
    const w = await monterOnglet()
    const lignes = w.findAll('.propose')
    expect(lignes).toHaveLength(2)
    expect(lignes[0]?.text()).toContain('propose forte : Module de tarification sans tests.')
    expect(lignes[0]?.text()).toContain('Santé technique proposée : 1')
    expect(lignes[0]?.find('.preuve').text()).toBe('Preuve')
    expect(lignes[0]?.findComponent({ name: 'Infobulle' }).props('liste')).toEqual(['Initiative INI-004 · Refonte du portail : « aucun test automatisé »'])
    const lectures = lire.mock.calls.filter(([c]) => c.endsWith('/onglet')).length
    await lignes[0]?.findAll('button').find((b) => b.text() === 'Retenir')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/retenirPropositionsNotation', 'POST', { id: 'APP-001', criteres: ['dette'] })
    expect(lire.mock.calls.filter(([c]) => c.endsWith('/onglet')).length).toBe(lectures + 1)
    const fonctionnelle = await monterOnglet(F.onglet, 'fonctionnelle')
    await fonctionnelle.findAll('.propose')[0]?.findAll('button').find((b) => b.text() === 'Rejeter')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/ecarterPropositionNotation', 'POST', { id: 'APP-001', critere: 'contournements' })
  })

  it('synthèse de la fiche : chaque proposition en attente sous son axe, avec son effet ; « 3 propositions de l’assistant attendent »', async () => {
    lire.mockImplementation(async (c) => (c.endsWith('/adequation/synthese') ? N.syntheseAdequation : F.synthese))
    const w = mount(SyntheseNotation, { props: { id: 'APP-001' }, global: global() })
    await flushPromises()
    const lignes = w.findAll('.propositions-synthese li').map((l) => l.text())
    expect(lignes).toContain('L\'assistant propose « forte » en dette et vulnérabilités : la note proposée passerait à 1.')
    expect(lignes).toHaveLength(3)
    expect(w.text()).toContain('3 propositions de l\'assistant attendent.')
  })

  it('bandeau : « Tout retenir (3) » et « Redemander à l’assistant », avec le compte rendu du serveur', async () => {
    const w = await monterOnglet()
    expect(w.find('.assistant .titre').text()).toBe('3 propositions de l\'assistant')
    expect(w.find('.assistant small').text()).toContain('depuis la fiche et l\'initiative INI-004, demandées le')
    await w.findAll('.assistant button').find((b) => b.text() === 'Tout retenir (3)')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/retenirPropositionsNotation', 'POST', { id: 'APP-001' })
    ecrire.mockImplementation(async () => ({ degrade: false, resultats: [{ application: 'APP-001', statut: 'propose', propositions: 2, ecartees: 1 }], propositions: 2 }))
    await w.findAll('.assistant button').find((b) => b.text() === 'Redemander à l\'assistant')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/demanderPropositionsNotation', 'POST', { applications: ['APP-001'] })
    expect(w.find('.assistant [role="status"]').text()).toContain('L\'assistant propose 2 valeurs. 1 proposition est écartée')
  })

  it('refus : un lecteur voit les propositions sans geste permis (raison « rôle »), rien n’est écrit ; un refus du serveur s’affiche', async () => {
    const lecteur = await monterOnglet(F.ongletLecteur)
    expect(lecteur.findAll('.propose [data-raison="role"]')).toHaveLength(4)
    await lecteur.find('.propose [data-raison="role"]').trigger('click')
    expect(ecrire).not.toHaveBeenCalled()
    ecrire.mockImplementation(async () => { throw refus() })
    const w = await monterOnglet()
    await w.findAll('.propose')[0]?.findAll('button').find((b) => b.text() === 'Retenir')?.trigger('click')
    await flushPromises()
    expect(w.find('.propose [role="alert"]').text()).not.toBe('')
  })
})

describe('UX-E10-F12, F14 : parc', () => {
  const ligne = F.parc.lignes.find((l) => l.application === 'APP-001') as LigneParc

  it('case de l’assistant « 1 ? ✓ » : ✓ retient l’axe en une écriture', async () => {
    const w = mount(CelluleNote, { props: { ligne, axe: 'sante', geste: F.parc.gestes.propositions }, global: global() })
    expect(w.find('.ia').text()).toContain('1 ?')
    await w.find('.ok-mini').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/retenirPropositionsNotation', 'POST', { id: 'APP-001', axe: 'sante' })
    expect(w.emitted('change')).toHaveLength(1)
    const sans = mount(CelluleNote, { props: { ligne, axe: 'sante', geste: { permis: false, raison: 'role' } }, global: global() })
    expect(sans.find('.ok-mini').exists()).toBe(false)
  })

  it('demander à l’assistant pour les applications sans note ; exporter télécharge le classeur', async () => {
    const creer = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x')
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined)
    const w = mount(GestesParc, { props: { gestes: F.parc.gestes }, global: global() })
    // Le total vient du serveur (audit m6) : le front ne somme rien.
    ecrire.mockImplementation(async () => ({ degrade: false, resultats: [{ application: 'APP-002', statut: 'propose', propositions: 2, ecartees: 0 }], propositions: 5 }))
    await w.findAll('button').find((b) => b.text().startsWith('Demander à l\'assistant'))?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/demanderPropositionsNotation', 'POST', { sansNote: true })
    expect(w.emitted('change')).toHaveLength(1)
    expect(w.find('[role="status"]').text()).toContain('5 valeurs proposées')
    ecrire.mockImplementation(async () => ({ nom: 'notation-parc.xlsx', type: 'application/x', contenuBase64: 'AAE=', taille: 2, lignes: 2 }))
    await w.findAll('button').find((b) => b.text() === 'Exporter en xlsx')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/exporterNotationParc', 'POST', {})
    expect(creer).toHaveBeenCalledOnce()
    expect(w.find('[role="status"]').text()).toContain('notation-parc.xlsx')
  })

  const APERCU: ApercuImportNotationApi = {
    lignes: [
      { ligne: 3, application: 'APP-001', titre: 'Gestion des contrats', changements: [{ champ: 'dette', avant: 'moyenne', apres: 'forte' }], sante: { avant: 3, apres: 1 }, adequation: { avant: null, apres: null }, erreurs: [] },
      { ligne: 4, application: 'APP-002', titre: 'CRM', changements: [{ champ: 'criticite', avant: 'haute', apres: 'basse' }], sante: { avant: null, apres: null }, adequation: { avant: null, apres: null }, erreurs: [] },
      { ligne: 5, application: 'APP-009', titre: null, changements: [], sante: { avant: null, apres: null }, adequation: { avant: null, apres: null }, erreurs: [{ colonne: 'id', code: 'id_inconnu' }] },
    ],
    inchangees: 1,
    erreurs: 1,
    aAppliquer: 2,
  }
  const deposer = async (w: ReturnType<typeof mount>) => {
    w.findComponent(ZoneDepot).vm.$emit('fichiers', [new File([new Uint8Array([1, 2])], 'notation.xlsx')])
    await flushPromises()
  }

  it('import : aperçu (rien n’est écrit), lignes en erreur non retenables, puis « Appliquer » avec les seules lignes cochées', async () => {
    ecrire.mockImplementation(async () => APERCU)
    const w = mount(DialogueImportNotation, { global: global() })
    await deposer(w)
    expect(ecrire).toHaveBeenCalledWith('commandes/previsualiserImportNotation', 'POST', { nom: 'notation.xlsx', contenuBase64: 'AQI=' })
    expect(w.text()).toContain('2 lignes à appliquer, 1 inchangée, 1 ligne en erreur')
    expect(w.text()).toContain('dette : moyenne → forte')
    expect(w.text()).toContain('Santé technique : 3 → 1')
    expect(w.text()).toContain('identifiant : application inconnue ou décommissionnée')
    const cases = w.findAll('input[type="checkbox"]')
    expect(cases.map((c) => (c.element as HTMLInputElement).checked)).toEqual([true, true, false])
    expect(cases[2]?.attributes('disabled')).toBeDefined()
    await cases[1]?.setValue(false)
    ecrire.mockImplementation(async () => ({ appliquees: 1, ecartees: 2, applications: ['APP-001'], echecs: [{ application: 'APP-002', code: 'fichier_invalide' }] }))
    await w.findAll('.pied button').find((b) => b.text() === 'Appliquer 1 ligne')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/appliquerImportNotation', 'POST', { nom: 'notation.xlsx', contenuBase64: 'AQI=', retenus: ['APP-001'] })
    expect(w.find('[role="status"]').text()).toBe('1 application mise à jour. L\'écriture de APP-002 a échoué : réimportez le classeur.')
    expect(w.emitted('applique')).toHaveLength(1)
  })

  it('import refusé (structure, rôle) : le refus s’affiche, aucun aperçu, rien d’appliqué', async () => {
    ecrire.mockImplementation(async () => { throw Object.assign(new Error('refus'), { statusCode: 400, data: { code: 'import_refuse', raison: 'structure' } }) })
    const w = mount(DialogueImportNotation, { global: global() })
    await deposer(w)
    expect(w.find('[role="alert"]').text()).not.toBe('')
    expect(w.find('table').exists()).toBe(false)
    expect(ecrire.mock.calls.map((c) => c[0])).toEqual(['commandes/previsualiserImportNotation'])
    const lecteur = mount(GestesParc, { props: { gestes: F.parcLecteur.gestes }, global: global() })
    expect(lecteur.find('[data-raison="role"]').text()).toContain('Importer un xlsx rempli')
  })
})

describe('UX-E10-F13 : verdicts proposés', () => {
  const regles = F.evaluation.familles.flatMap((f) => f.regles)

  it('« Retenir » et « Rejeter » un verdict proposé ; « Tout retenir (2) » rend le compte du serveur', async () => {
    const p = regles.find((r) => r.id === 'REG-INT-02')?.proposition ?? null
    if (p === null) throw new Error('proposition absente')
    // Extension Architecture active : « NC proposée · gravité Moyenne », « Créer la NC » retient le verdict puis crée sa NC.
    const avecNc = mount(VerdictProposeAssistant, { props: { evaluation: 'EVA-001', proposition: p, gestes: F.evaluation.gestes }, global: global() })
    expect(avecNc.text()).toContain('NC proposée · gravité Moyenne')
    expect(avecNc.text()).toContain('Export nocturne par fichier plat.')
    await avecNc.findAll('button').find((b) => b.text() === 'Créer la NC')?.trigger('click')
    await flushPromises()
    expect(ecrire.mock.calls.slice(-2)).toEqual([
      ['commandes/retenirVerdictsProposes', 'POST', { id: 'EVA-001', regles: ['REG-INT-02'] }], ['commandes/creerNcDepuisEvaluation', 'POST', { id: 'EVA-001', regles: ['REG-INT-02'] }],
    ])
    const w = mount(VerdictProposeAssistant, { props: { evaluation: 'EVA-001', proposition: p, gestes: { ...F.evaluation.gestes, creerNcPropose: null } }, global: global() })
    expect(w.text()).toContain('Écart proposé · gravité Moyenne')
    await w.findAll('button').find((b) => b.text() === 'Retenir')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/retenirVerdictsProposes', 'POST', { id: 'EVA-001', regles: ['REG-INT-02'] })
    await w.findAll('button').find((b) => b.text() === 'Rejeter')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/ecarterVerdictPropose', 'POST', { id: 'EVA-001', regle: 'REG-INT-02' })
    const b = mount(BandeauVerdictsAssistant, { props: { lecture: F.evaluation }, global: global() })
    expect(b.find('.titre').text()).toBe('2 verdicts proposés par l\'assistant')
    ecrire.mockImplementation(async () => ({ evaluation: {}, retenues: ['REG-INT-02'], ignorees: ['REG-INT-01'] }))
    await b.findAll('button').find((x) => x.text() === 'Tout retenir (2)')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/retenirVerdictsProposes', 'POST', { id: 'EVA-001' })
    expect(b.find('[role="status"]').text()).toBe('1 verdict retenu. 1 règle déjà tranchée n\'a pas été touchée.')
  })

  it('règles : verdicts proposés comptés et filtrés à leur statut, preuve nommée par sa source ; note d\'architecture proposée avec ses sources', async () => {
    const w = mount(ReglesEvaluation, { props: { lecture: F.evaluation }, global: global() })
    expect(w.find('.kpis .ia').text()).toBe('2 proposés par l\'assistant, à retenir')
    expect(w.find('.kpis .ko b').text()).toBe(String(F.evaluation.compteursAffiches.ecarts))
    expect(w.text()).toContain('NC proposée · gravité Moyenne')
    expect(w.text()).not.toContain('Non évaluée')
    expect(w.text()).toContain('Initiative INI-004 · Refonte du portail')
    await w.findAll('.filtres button').find((b) => b.text() === 'Indéterminées')?.trigger('click')
    expect(w.text()).toContain('Le contrat d\'API est-il écrit ?')
    expect(w.text()).not.toContain('NC proposée · gravité Moyenne')
    expect(F.evaluation.propositionArchitecture).toMatchObject({ critere: 'architecture', valeur: 3, etat: 'propose' })
    const architecture = F.evaluation.architecture
    if (architecture === null) throw new Error('note d\'architecture absente')
    const note = mount(NoteArchitectureEvaluation, { props: { lecture: F.evaluation, architecture }, global: global() })
    expect(note.find('.propose').text()).toContain('Retenir 3')
    expect(note.find('.propose a.sources').attributes('href')).toBe('/evaluations/EVA-001?etape=graphe')
  })

  it('mode dégradé : « Demander à l’assistant » désactivé avec sa raison, aucune écriture', async () => {
    const lecture = { ...F.evaluation, gestes: { ...F.evaluation.gestes, assistant: { permis: false, raison: 'assistant_inactif' as const } } }
    const b = mount(BandeauVerdictsAssistant, { props: { lecture }, global: global() })
    const bouton = b.find('[data-raison="assistant_inactif"]')
    expect(bouton.text()).toContain('L\'assistant n\'est pas configuré')
    await bouton.trigger('click')
    expect(ecrire).not.toHaveBeenCalled()
  })
})
