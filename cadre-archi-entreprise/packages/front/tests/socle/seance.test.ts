/* eslint-disable vue/one-component-per-file -- composants factices de test */
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, h, ref, watch } from 'vue'
import OngletSeance from '~/components/fiches/OngletSeance.vue'
import Carte from '~/components/socle/Carte.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau from '~/components/socle/Tableau.vue'
import { creerI18n } from '~/i18n/options'
import { configActionRevue, corpsRetraitAction } from '~/utils/revues'
import { actionsVisibles, construireCorps, type ActionConfig } from '~/utils/actions'
import { construireFiche } from '~/utils/fiches/construire'
import { LISTES_INVERSES } from '~/utils/liens'
import type { ObjetApi } from '~/utils/fiches/types'

const NuxtLink = defineComponent({ props: { to: { type: String, required: true } }, setup: (p, { slots }) => () => h('a', { href: p.to }, slots['default']?.()) })
const MarkdownFactice = defineComponent({ props: { source: { type: String, default: '' } }, setup: (p) => () => h('div', { class: 'md' }, p.source) })
const global = { plugins: [creerI18n()], stubs: { NuxtLink }, components: { Carte, EtatVide, IdLink, Pill, Tableau } }

describe('revue : listes « + » (initiatives traitées, ADR inscrits)', () => {
  it('plus de bouton « Inscrire un ADR » en tête de fiche : l\'inscription passe par le « + » de la liste', () => {
    const revue = { id: 'REV-2026-09', type: 'instance', titre: 'DA', statut: 'planifiee' } as ObjetApi
    expect(actionsVisibles('instance', revue, ['architecte']).map((a) => a.cle)).not.toContain('inscrire_adr')
  })
  it('« ADR inscrits » : recherche d\'ADR proposés, revue imposée par la fiche ; retrait côté ADR, sans que l\'utilisateur le sache', () => {
    const l = LISTES_INVERSES['entrant_inscrit_a_decision']
    expect(l?.ajout.champs[0]).toMatchObject({ cle: 'id', kind: 'reference', types: ['decision'], statuts: ['soumise'], requis: true })
    expect(construireCorps(l?.ajout as ActionConfig, { id: 'adr-002' }, 'REV-2026-09').corps).toEqual({ id: 'ADR-002', revue: 'REV-2026-09' })
    expect(l?.commandeRetrait).toBe('desinscrireAdr')
    expect(l?.corpsRetrait('REV-2026-09', 'ADR-002')).toEqual({ revue: 'REV-2026-09', id: 'ADR-002' })
  })
  it('la liste est gérable sur la fiche d\'une revue dès que le serveur annonce des liens gérables, sans passer par « Modifier »', () => {
    const api = (liensGerables: { lien: string; cibles: ['initiative'] }[]) => construireFiche({ objet: { id: 'REV-2026-09', type: 'instance', titre: 'DA', statut: 'planifiee', date: '2026-12-03' }, sortants: [], entrants: [], liensGerables })
    const sections = (f: ReturnType<typeof api>) => Object.fromEntries(f.sections.map((s) => [s.cle, s.gerable]))
    const ouvert = sections(api([{ lien: 'traite', cibles: ['initiative'] }]))
    expect(ouvert['sortant_traite']).toEqual({ lien: 'traite', cibles: ['initiative'] })
    expect(ouvert['entrant_inscrit_a_decision']).toMatchObject({ inverse: true })
    const ferme = sections(api([]))
    expect(ferme['sortant_traite']).toBeUndefined()
    expect(ferme['entrant_inscrit_a_decision']).toBeUndefined()
  })
})

describe('séance : ajouter un sujet par recherche', () => {
  const inscrire = vi.fn(async () => ({}))
  beforeEach(() => {
    inscrire.mockClear()
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('useSession', () => ({ aRole: (r: string) => r === 'architecte' }))
    vi.stubGlobal('useFormat', () => ({ date: (d: string) => d }))
    vi.stubGlobal('useApi', () => ({
      lire: async () => [{ id: 'ADR-002', type: 'decision', titre: 'Remplacer l\'ERP', statut: 'soumise' }],
      ecrire: inscrire,
    }))
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('ref', ref)
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })
  const fiche = { id: 'REV-2026-09', type: 'instance', statut: 'planifiee', titre: 'DA', brut: {}, sections: [], onglets: [] } as never

  it('« Inscrire une décision » ouvre la recherche de décisions ; un clic inscrit la décision à la séance', async () => {
    vi.useFakeTimers()
    const w = mount(OngletSeance, { props: { fiche }, global, attachTo: document.body })
    await w.findAll('button').find((b) => b.text().includes('Inscrire une décision'))?.trigger('click')
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    const resultat = document.querySelector('.resultats li')
    expect(resultat?.textContent).toContain('ADR-002')
    expect(resultat?.textContent).toContain('Remplacer l\'ERP')
    ;(document.querySelector('.resultats button') as HTMLButtonElement).click()
    await flushPromises()
    expect(w.text()).not.toContain('Valider l\'ordre du jour')
    // Un seul point est inscrit (`inscrireDecision`) : ni la liste entière, ni la validation de l'ordre du jour.
    expect(inscrire).toHaveBeenCalledTimes(1)
    expect(inscrire).toHaveBeenCalledWith('commandes/inscrireDecision', 'POST', { revue: 'REV-2026-09', decision: 'ADR-002' })
    expect(w.emitted('change')).toHaveLength(1)
    w.unmount()
  })
})

describe('séance : non tenue (E22)', () => {
  beforeEach(() => {
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('useSession', () => ({ aRole: (r: string) => r === 'architecte' }))
    vi.stubGlobal('useFormat', () => ({ date: (d: string) => d }))
    vi.stubGlobal('useApi', () => ({ lire: async () => [], ecrire: vi.fn(async () => ({})) }))
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('ref', ref)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const avec = (statut: string, date: string) => ({ id: 'REV-2026-09', type: 'instance', statut, titre: 'DA', brut: { date }, sections: [], onglets: [] }) as never
  it('une séance planifiée dont la date est passée dit « non tenue » ; datée à venir ou close, non', () => {
    expect(mount(OngletSeance, { props: { fiche: avec('planifiee', '2020-01-01') }, global }).find('[data-testid="seance-non-tenue"]').exists()).toBe(true)
    expect(mount(OngletSeance, { props: { fiche: avec('planifiee', '2099-01-01') }, global }).find('[data-testid="seance-non-tenue"]').exists()).toBe(false)
    expect(mount(OngletSeance, { props: { fiche: avec('close', '2020-01-01') }, global }).find('[data-testid="seance-non-tenue"]').exists()).toBe(false)
  })
})

describe('séance : refus nommé et actions de suivi', () => {
  let ecrire: ReturnType<typeof vi.fn>
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
    ecrire = vi.fn(async () => ({}))
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('useSession', () => ({ aRole: (r: string) => r === 'architecte' }))
    vi.stubGlobal('useFormat', () => ({ date: (d: string) => d }))
    const dossier = { complet: true, presents: 0, attendus: 0, manquants: [] }
    const point = (decision: string, categorie = 'autres') => ({ decision, titre: `Titre ${decision}`, statut: 'soumise', categorie, ordre: 1, dureeMin: 15, issue: null, optionRetenue: null, dossier, options: [], application: null })
    const seance = { revue: 'REV-2026-09', titre: 'DA', statut: 'planifiee', date: '2026-12-20', demarreeLe: null, dureeMin: 60, animateur: null, points: [point('ADR-002')], avancement: { rendus: 0, total: 1 }, dureePoints: 15, depassement: null, peutDemarrer: false, peutRendre: false, aVenir: false }
    vi.stubGlobal('useApi', () => ({ lire: async (chemin: string) => (chemin.endsWith('/seance') ? seance : []), ecrire }))
    vi.stubGlobal('useI18nStatut', () => ({ libelleStatut: (_t: string, s: string) => s }))
    vi.stubGlobal('watch', watch)
    vi.stubGlobal('ref', ref)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const fiche = (actions: unknown[], statut = 'close') => ({ id: 'REV-2026-09', type: 'instance', statut, titre: 'DA', brut: { actions }, sections: [], onglets: [] }) as never

  it('le formulaire d\'action : ajout vide, modification pré-remplie et désignée par son rang', () => {
    const ajout = configActionRevue('ajouter')
    expect(construireCorps(ajout, { 'action.libelle': 'Note', 'action.responsable': 'm.martin', 'action.echeance': '2027-01-15', 'action.statut': 'a_faire' }, 'REV-2026-09').corps).toEqual({
      revue: 'REV-2026-09', operation: 'ajouter', action: { libelle: 'Note', responsable: 'm.martin', echeance: '2027-01-15', statut: 'a_faire' },
    })
    const modif = configActionRevue('modifier', { libelle: 'Note', responsable: 'm.martin', echeance: '2027-01-15', statut: 'a_faire' }, 2)
    expect(modif.champs.map((c) => c.defaut)).toEqual(['Note', 'm.martin', '2027-01-15', 'a_faire'])
    expect(modif.constantes).toEqual({ operation: 'modifier', index: 2 })
    expect(corpsRetraitAction('REV-2026-09', 1)).toEqual({ revue: 'REV-2026-09', operation: 'retirer', index: 1 })
  })
  it('chaque action a ses boutons Modifier et Supprimer, même sur une revue close ; supprimer appelle la commande', async () => {
    const w = mount(OngletSeance, { props: { fiche: fiche([{ libelle: 'Note', responsable: 'm.martin', echeance: '2027-01-15', statut: 'a_faire' }]) }, global, attachTo: document.body })
    expect(w.text()).toContain('Note')
    expect((w.find('select[aria-label^="Statut"]').element as HTMLSelectElement).value).toBe('a_faire')
    expect(w.find('[aria-label="Modifier l\'action Note"]').exists()).toBe(true)
    await w.find('[aria-label="Supprimer l\'action Note"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/gererActionRevue', 'POST', { revue: 'REV-2026-09', operation: 'retirer', index: 0 })
    expect(w.emitted('change')).toHaveLength(1)
    w.unmount()
  })
  it('le statut d\'une action se change sur place, sans dialogue', async () => {
    const w = mount(OngletSeance, { props: { fiche: fiche([{ libelle: 'Note', responsable: 'm.martin', echeance: '2027-01-15', statut: 'a_faire' }]) }, global, attachTo: document.body })
    await w.find('select[aria-label="Statut de l\'action Note"]').setValue('fait')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/gererActionRevue', 'POST', { revue: 'REV-2026-09', operation: 'modifier', index: 0, action: { libelle: 'Note', responsable: 'm.martin', echeance: '2027-01-15', statut: 'fait' } })
    w.unmount()
  })
  it('compte rendu : rendu en markdown, « Modifier » ouvre la zone écrire/aperçu, « Enregistrer » appelle la commande', async () => {
    const f = { ...(fiche([]) as object), corps: '## Décisions\n- ok' } as never
    const w = mount(OngletSeance, { props: { fiche: f }, global: { ...global, components: { ...global.components, Markdown: MarkdownFactice } }, attachTo: document.body })
    expect(w.find('.md').text()).toContain('Décisions')
    await w.findAll('button').find((b) => b.text() === 'Modifier')?.trigger('click')
    const zone = w.find('#compte-rendu')
    expect((zone.element as HTMLTextAreaElement).value).toBe('## Décisions\n- ok')
    await zone.setValue('## Décisions\n- ok\n- suite')
    await w.findAll('button').find((b) => b.text() === 'Enregistrer')?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/redigerCompteRendu', 'POST', { revue: 'REV-2026-09', compteRendu: '## Décisions\n- ok\n- suite' })
    w.unmount()
  })
  it('ordre du jour en tableau : ordre, ID, titre, statut, issue ; « Retirer de la séance » désinscrit la décision (sans issue posée)', async () => {
    const ligne = (id: string, issue: string | null) => ({ id, type: 'decision', titre: `Titre ${id}`, statut: 'soumise', champs: [{ cle: 'ordre', format: 'nombre', valeur: 1 }, { cle: 'issue', format: 'code', code: 'lien_issue', valeur: issue }] })
    const f = { id: 'REV-2026-09', type: 'instance', statut: 'planifiee', titre: 'DA', brut: {}, sections: [{ cle: 'entrant_inscrit_a_decision', sens: 'entrant', colonnes: [], lignes: [ligne('ADR-002', null), ligne('ADR-006', 'reporte')] }], onglets: [] } as never
    const w = mount(OngletSeance, { props: { fiche: f }, global, attachTo: document.body })
    await flushPromises()
    /* Un seul ordre du jour : les décisions à traiter sont les points de la séance (UX-E29), le tableau ne garde que celles déjà tranchées. */
    expect(w.find('[data-testid="blocs-decisions-seance"]').exists()).toBe(true)
    await w.find('[aria-label="Retirer ADR-002 de la séance"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/desinscrireAdr', 'POST', { revue: 'REV-2026-09', id: 'ADR-002' })
    w.unmount()
  })
})

