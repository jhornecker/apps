import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import OngletMisesEnProduction from '~/components/mep/OngletMisesEnProduction.vue'
import DocumentsGouvernance from '~/components/mep/DocumentsGouvernance.vue'
import ComiteMep from '~/components/mep/ComiteMep.vue'
import IdLink from '~/components/socle/IdLink.vue'
import { creerI18n } from '~/i18n/options'
import type { ReleaseApi, VueInitiativeMepApi, VueSeanceApi } from '~/utils/mep'

/**
 * UX-E16 : l'onglet et le comité n'affichent que ce que le serveur sert (état d'une release, blocage, gestes) ;
 * les données ci-dessous sont des réponses fictives du serveur, volontairement incohérentes avec un calcul local pour prouver que le front n'en fait aucun.
 */
const NuxtLink = defineComponent({ props: { to: { type: String, required: true } }, setup: (p, { slots }) => () => h('a', { href: p.to }, slots['default']?.()) })
const global = { plugins: [creerI18n()], stubs: { NuxtLink }, components: { IdLink } }

const release = (r: Partial<ReleaseApi>): ReleaseApi => ({
  id: 'REL-010', initiative: 'INI-001', titreInitiative: 'Portail', lot: null, titreLot: null, version: 'v2.0', prevue: null, reelle: null, seance: null,
  dateSeance: null, decision: null, commentaire: '', heureBascule: null, fiche: null, ncs: [], documents: [{ type: 'hld', fourni: true }, { type: 'securite', fourni: false }, { type: 'conformite', fourni: true }],
  nc: null, etat: 'pas_inscrite', inscriptible: false, decidable: false, retirable: false, passages: 0, ...r,
})
const vueInitiative = (gestes: boolean): VueInitiativeMepApi => ({
  documents: [
    { type: 'hld', lien: { url: 'https://doc.exemple.fr/hld', libelle: 'HLD', par: 'a.durand', le: '2026-12-03' } },
    { type: 'securite', lien: { url: 'javascript:alert(1)', libelle: 'Piège', par: 'a.durand', le: '2026-12-03' } },
    { type: 'conformite', lien: null },
  ],
  // `etat` servi « a_valider » alors que la séance est nulle : le front l'affiche tel quel.
  releases: [release({ etat: 'a_valider' }), release({ id: 'REL-011', version: 'v2.1', etat: 'pas_inscrite', inscriptible: false })],
  ncs: [{ id: 'NC-012', initiative: 'INI-001', release: 'REL-002', intitule: 'RGPD absent', description: '', bloquante: true, levee: false }],
  lots: [], seances: [], bloqueePar: 'NC-012', alertes: [],
  gestes: { documents: gestes, releases: gestes, inscrire: gestes, ncs: gestes },
})

let ecrire: ReturnType<typeof vi.fn>
const stubs = (lire: (chemin: string) => unknown): void => {
  ecrire = vi.fn(async () => ({ ok: true }))
  vi.stubGlobal('useFormat', () => ({ date: (d: string) => d }))
  vi.stubGlobal('useApi', () => ({ lire: async (c: string) => lire(c), ecrire }))
    vi.stubGlobal('createError', (e: unknown) => e)
}
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})
afterEach(() => { vi.unstubAllGlobals() })

describe('onglet Mises en production', () => {
  it('affiche l\'état et le blocage servis, sans rien recalculer ; les gestes suivent le serveur', async () => {
    stubs(() => vueInitiative(true))
    const w = mount(OngletMisesEnProduction, { props: { id: 'INI-001' }, global })
    await flushPromises()
    const lignes = w.findAll('tbody tr')
    expect(lignes[0]?.text()).toContain('À valider')
    expect(lignes[1]?.text()).toContain('Pas encore inscrite')
    expect(w.text()).toContain('Inscription bloquée : NC-012 à lever')
    expect(w.text()).not.toContain('Inscrire à une séance')
    expect(w.find('[data-testid="ajouter-release"]').exists()).toBe(true)
    expect(w.find('button[aria-label="Modifier la version v2.0"]').exists()).toBe(true)
    const requalifier = w.find('[data-testid="requalifier-NC-012"]')
    expect(requalifier.text()).toBe('Requalifier NC-012 en non bloquante')
    await requalifier.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/requalifierNc', 'POST', { nc: 'NC-012', bloquante: false })
    w.unmount()
  })
  it('lecteur : aucun geste (ajout, modification, requalification, levée)', async () => {
    stubs(() => vueInitiative(false))
    const w = mount(OngletMisesEnProduction, { props: { id: 'INI-001' }, global })
    await flushPromises()
    expect(w.find('[data-testid="ajouter-release"]').exists()).toBe(false)
    expect(w.find('button[aria-label^="Modifier la version"]').exists()).toBe(false)
    expect(w.find('[data-testid="requalifier-NC-012"]').exists()).toBe(false)
    expect(w.find('[data-testid="lever-NC-012"]').exists()).toBe(false)
    expect(w.text()).toContain('NC-012')
    w.unmount()
  })
  it('un refus du serveur est traduit (texte propre à la MEP, sinon message commun)', async () => {
    stubs(() => vueInitiative(true))
    const w = mount(OngletMisesEnProduction, { props: { id: 'INI-001' }, global })
    await flushPromises()
    ecrire.mockRejectedValueOnce({ statusCode: 403, data: { erreur: { code: 'non_autorise' } } })
    await w.find('[data-testid="lever-NC-012"]').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Votre rôle ne permet pas cette action.')
    expect(w.text()).not.toContain('non_autorise')
    w.unmount()
  })
})

describe('documents de gouvernance', () => {
  it('seul un lien https devient un lien, ouvert dans un nouvel onglet sans accès à la page d\'origine', async () => {
    stubs(() => vueInitiative(false))
    const w = mount(DocumentsGouvernance, { props: { id: 'INI-001' }, global })
    await flushPromises()
    const liens = w.findAll('a')
    expect(liens).toHaveLength(1)
    expect(liens[0]?.attributes('href')).toBe('https://doc.exemple.fr/hld')
    expect(liens[0]?.attributes('target')).toBe('_blank')
    expect(liens[0]?.attributes('rel')).toBe('noopener noreferrer')
    expect(w.findAll('button')).toHaveLength(0)
    w.unmount()
  })
})

describe('onglet Comité de mise en production (écran Instances)', () => {
  const seance = (gestes: boolean): VueSeanceApi => ({
    seance: { id: 'COMEP-2027-03', date: '2027-03-02' },
    releases: [
      release({ id: 'REL-006', version: 'v3.3', initiative: 'INI-004', seance: 'COMEP-2027-03', etat: 'a_valider', decidable: true }),
      release({ id: 'REL-004', version: 'v3.2', initiative: 'INI-004', seance: 'COMEP-2027-03', decision: 'validee', etat: 'validee' }),
    ],
    inscriptibles: [release({ id: 'REL-003', version: 'v2.0' })],
    gestes: { inscrire: gestes, decider: gestes, demarrer: false, clore: false }, compteurs: { inscrites: 2, jugees: 1 }, noms: {},
  })
  const agenda = [{ typeInstance: 'comite_mep', portefeuille: null, prochaine: 'COMEP-2027-03', seances: [
    { id: 'COMEP-2027-01', titre: 'Janvier', date: '2027-01-12', statut: 'close', dureeMin: 60, decisions: 0 }, { id: 'COMEP-2027-03', titre: 'Mars', date: '2027-03-02', statut: 'planifiee', dureeMin: 60, decisions: 0 },
  ] }]
  const lire = (gestes: boolean) => (c: string): unknown => (c.startsWith('agenda') ? agenda : seance(gestes))

  it('ouvre la séance servie, « Décider » seulement sur une release décidable, nommée pour le lecteur d\'écran', async () => {
    stubs(lire(true))
    const w = mount(ComiteMep, { global })
    await flushPromises()
    expect((w.find('select').element as HTMLSelectElement).value).toBe('COMEP-2027-03')
    // Une seule version est dépliée à la fois ; rien n'est déplié à l'ouverture.
    expect(w.findAll('button[aria-expanded="true"]')).toHaveLength(0)
    await w.find('[data-testid="deplier-REL-004"]').trigger('click')
    await w.find('[data-testid="deplier-REL-006"]').trigger('click')
    expect(w.findAll('button[aria-expanded="true"]')).toHaveLength(1)
    expect(w.findAll('[data-testid^="verdict-REL-006-"]')).toHaveLength(4)
    expect(w.findAll('[data-testid^="verdict-REL-004-"]')).toHaveLength(0)
    expect(w.text()).toContain('2 inscrites · 1 jugée')
    expect(w.text()).toContain('Acceptée')
    w.unmount()
  })
  it('une inscription refusée dit pourquoi', async () => {
    stubs(lire(true))
    ecrire.mockRejectedValueOnce({ statusCode: 409, data: { erreur: { code: 'nc_bloquante_ouverte' } } })
    const w = mount(ComiteMep, { global })
    await flushPromises()
    await w.find('select[aria-label="Version à inscrire"]').setValue('REL-003')
    await w.find('[data-testid="inscrire-mep"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/inscrireRelease', 'POST', { release: 'REL-003', seance: 'COMEP-2027-03' })
    expect(w.text()).toContain('Une non-conformité bloquante est encore ouverte')
    w.unmount()
  })
  it('ouvre une non-conformité du comité sur l\'initiative, bloquante par défaut', async () => {
    stubs(lire(true))
    const w = mount(ComiteMep, { global })
    await flushPromises()
    await w.find('[data-testid="deplier-REL-006"]').trigger('click')
    await w.find('button[aria-label^="Ouvrir une non-conformité sur"]').trigger('click')
    await w.find('[data-testid="dialogue-nc-comite"] input[type="text"]').setValue('Sauvegarde non testée')
    await w.find('[data-testid="dialogue-nc-comite"] form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/ouvrirNcComite', 'POST', expect.objectContaining({ intitule: 'Sauvegarde non testée', bloquante: true, release: 'REL-006' }))
    w.unmount()
  })
  it('sans geste servi : ni inscription ni décision', async () => {
    stubs(lire(false))
    const w = mount(ComiteMep, { global })
    await flushPromises()
    expect(w.find('[data-testid="inscrire-mep"]').exists()).toBe(false)
    await w.find('[data-testid="deplier-REL-006"]').trigger('click')
    expect(w.find('[data-testid="verdict-REL-006-validee"]').attributes('disabled')).toBeDefined()
    expect(w.find('button[aria-label^="Ouvrir une non-conformité sur"]').exists()).toBe(false)
    w.unmount()
  })
})
