import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import ComiteMep from '~/components/mep/ComiteMep.vue'
import OngletMisesEnProduction from '~/components/mep/OngletMisesEnProduction.vue'
import IdLink from '~/components/socle/IdLink.vue'
import { creerI18n } from '~/i18n/options'
import type { FicheApi, LigneFicheApi, ReleaseApi, VueInitiativeMepApi, VueSeanceApi } from '~/utils/mep'

/** UX-E37 : la fiche de passage n'affiche que ce que le serveur sert (lignes, états, mentions, gestes) ; aucun calcul côté front. */
const NuxtLink = defineComponent({ props: { to: { type: String, required: true } }, setup: (p, { slots }) => () => h('a', { href: p.to }, slots['default']?.()) })
const global = { plugins: [creerI18n()], stubs: { NuxtLink }, components: { IdLink } }

const ligne = (l: Partial<LigneFicheApi> & Pick<LigneFicheApi, 'cle' | 'libelle'>): LigneFicheApi => ({
  rubrique: 'contenu', etat: 'manque', note: '', source: 'manuel', marqueEnSeance: false, document: null, lien: null, detail: [], nonLisibles: 0, par: null, le: null, marquable: true, ...l,
})
const fiche = (f: Partial<FicheApi> = {}): FicheApi => ({
  // Compteurs volontairement incohérents avec les lignes : le front les affiche tels quels.
  lignes: [
    ligne({ cle: 'perimetre', libelle: 'Périmètre de la version', etat: 'fait', note: 'commande en ligne', marqueEnSeance: true }),
    ligne({ cle: 'reprise', libelle: 'Reprise de données', etat: 'na', marqueEnSeance: true }),
    ligne({ cle: 'cadre_recette', libelle: 'Recette validée', rubrique: 'pret', etat: 'fait', source: 'cadre', document: 'pv_recette', lien: { url: 'https://doc.exemple.fr/pv', libelle: 'PV de recette' } }),
    ligne({ cle: 'cadre_nc', libelle: 'Aucune non-conformité ouverte', rubrique: 'pret', etat: 'manque', source: 'cadre', detail: ['NC-004', 'NC-005'], marquable: false }),
    ligne({ cle: 'cadre_soir', libelle: 'Autres versions le même soir', rubrique: 'risques', etat: 'signal', source: 'cadre', detail: ['INI-002 v2.3'], nonLisibles: 1, marquable: false }),
    ligne({ cle: 'astreinte', libelle: 'Astreinte nommée', rubrique: 'exploitation', marquable: false }),
    ligne({ cle: 'aj_1', libelle: "Prévenir le centre d'appels", rubrique: 'exploitation', source: 'ajout', marqueEnSeance: true }),
  ],
  compteurs: { faits: 8, total: 13, na: 1 }, versionModele: 1, figee: false, anterieure: false, reserves: [], gestes: { marquer: true, ajouterEntree: true }, ...f,
})
const release = (r: Partial<ReleaseApi> = {}): ReleaseApi => ({
  id: 'INI-001-R1', initiative: 'INI-001', titreInitiative: 'Portail self-service distributeurs', lot: null, titreLot: null, version: 'v1.0', prevue: '2027-01-26', reelle: null, seance: 'INS-22',
  dateSeance: '2026-12-16', decision: null, commentaire: '', heureBascule: '21:00', fiche: fiche(), ncs: [], documents: [], nc: null, etat: 'a_valider', inscriptible: false, decidable: true, retirable: false, passages: 1, ...r,
})
const seance = (): VueSeanceApi => ({
  seance: { id: 'INS-22', date: '2026-12-16', statut: 'tenue' }, releases: [release(), release({ id: 'INI-002-R1', initiative: 'INI-002', version: 'v2.3', fiche: fiche({ lignes: [], compteurs: { faits: 12, total: 12, na: 0 } }), etat: 'validee', decision: 'validee' })],
  inscriptibles: [], gestes: { inscrire: true, decider: true, demarrer: false, clore: true }, compteurs: { inscrites: 2, jugees: 1 }, noms: {},
})
const agenda = [{ typeInstance: 'comite_mep', portefeuille: null, prochaine: 'INS-22', seances: [{ id: 'INS-22', titre: 'Décembre', date: '2026-12-16', statut: 'tenue', dureeMin: 60, decisions: 0 }] }]

let ecrire: ReturnType<typeof vi.fn>
const stubs = (lire: (c: string) => unknown): void => {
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

const ouvrir = async () => {
  stubs((c) => (c.startsWith('agenda') ? agenda : seance()))
  const w = mount(ComiteMep, { global })
  await flushPromises()
  await w.find('[data-testid="deplier-INI-001-R1"]').trigger('click')
  return w
}

describe('séance du comité : liste dépliable', () => {
  it('en-tête de version : version, initiative, bascule, pastilles servies, sans calcul local', async () => {
    const w = await ouvrir()
    const t = w.find('[data-testid="version-INI-001-R1"]').text()
    expect(t).toContain('v1.0')
    expect(t).toContain('INI-001')
    expect(t).toContain('Portail self-service distributeurs')
    expect(t).toContain('bascule prévue 2027-01-26 · 21h')
    expect(t).toContain('Checklist 8 sur 13 · 1 N/A')
    expect(t).not.toContain('À valider')
    expect(w.find('[data-testid="version-INI-002-R1"]').text()).toContain('Checklist 12 sur 12')
    expect(w.text()).toContain('2 inscrites · 1 jugée')
    w.unmount()
  })
  it('titre de la séance, statut « En séance » et clore la séance avec confirmation (reports)', async () => {
    const w = await ouvrir()
    const e = w.find('[data-testid="entete-seance"]')
    expect(e.text()).toContain('Instance')
    expect(e.text()).toContain('INS-22')
    expect(e.text()).toContain('Comité de mise en production du 2026-12-16')
    expect(e.text()).toContain('En séance')
    expect(w.find('[data-testid="demarrer-seance"]').exists()).toBe(false)
    await w.find('[data-testid="clore-seance"]').trigger('click')
    expect(w.find('[data-testid="dialogue-clore-seance"]').text()).toContain('reportées')
    await w.find('[data-testid="confirmer-clore"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/cloreRevue', 'POST', { revue: 'INS-22', actions: [] })
    w.unmount()
  })
  it('« Démarrer la séance » si le serveur le permet, ni clore ni démarrer sinon', async () => {
    stubs((c) => (c.startsWith('agenda') ? agenda : { ...seance(), seance: { id: 'INS-22', date: '2026-12-16', statut: 'planifiee' }, gestes: { inscrire: true, decider: true, demarrer: true, clore: false } }))
    const w = mount(ComiteMep, { global })
    await flushPromises()
    expect(w.find('[data-testid="clore-seance"]').exists()).toBe(false)
    await w.find('[data-testid="demarrer-seance"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/demarrerSeance', 'POST', { revue: 'INS-22' })
    w.unmount()
    stubs((c) => (c.startsWith('agenda') ? agenda : { ...seance(), gestes: { inscrire: false, decider: false, demarrer: false, clore: false } }))
    const w2 = mount(ComiteMep, { global })
    await flushPromises()
    expect(w2.find('[data-testid="clore-seance"]').exists()).toBe(false)
    expect(w2.find('[data-testid="demarrer-seance"]').exists()).toBe(false)
    w2.unmount()
  })
  it('un point à plusieurs documents : une ligne par document, libellée du nom du document', async () => {
    const multi = fiche({ lignes: [
      ligne({ cle: 'cadre_avis.securite', libelle: 'Avis sécurité, formulaire de conformité', rubrique: 'pret', etat: 'fait', source: 'cadre', document: 'securite', lien: { url: 'https://doc.exemple.fr/sec.pdf', libelle: 'securite-INI-001.pdf' } }),
      ligne({ cle: 'cadre_avis.conformite', libelle: 'Avis sécurité, formulaire de conformité', rubrique: 'pret', etat: 'manque', source: 'cadre', document: 'conformite' }),
    ] })
    stubs((c) => (c.startsWith('agenda') ? agenda : { ...seance(), releases: [release({ fiche: multi })] }))
    const w = mount(ComiteMep, { global })
    await flushPromises()
    await w.find('[data-testid="deplier-INI-001-R1"]').trigger('click')
    const a = w.find('[data-testid="point-cadre_avis.securite"]')
    expect(a.text()).toContain('Avis sécurité')
    expect(a.text()).not.toContain('formulaire')
    expect(a.text()).toContain('(Cadre · document de gouvernance)')
    expect(a.find('a').text()).toBe('Avis sécurité ↗')
    expect(w.find('[data-testid="point-cadre_avis.conformite"]').text()).toContain('Formulaire de conformité')
    expect(w.find('[data-testid="point-cadre_avis.conformite"] a').exists()).toBe(false)
    w.unmount()
  })
  it('verdict sous réserve rendu : bouton marqué, réserves en liste « libellé · responsable · avant le … », modifiables', async () => {
    const reserves = [{ libelle: 'Fournir le formulaire de conformité', responsable: 'Paul Morel', echeance: '2027-01-23', statut: 'a_faire' as const }]
    stubs((c) => (c.startsWith('agenda') ? agenda : { ...seance(), releases: [release({ decision: 'validee_sous_reserve', etat: 'validee_sous_reserve', fiche: fiche({ reserves }) })] }))
    const w = mount(ComiteMep, { global })
    await flushPromises()
    await w.find('[data-testid="deplier-INI-001-R1"]').trigger('click')
    expect(w.find('[data-testid="verdict-INI-001-R1-validee_sous_reserve"]').attributes('aria-pressed')).toBe('true')
    expect(w.find('[data-testid="verdict-INI-001-R1-validee"]').attributes('aria-pressed')).toBe('false')
    const bloc = w.find('.reserves')
    expect(bloc.text()).toContain('Réserves → actions suivies')
    expect(bloc.text()).toContain('Fournir le formulaire de conformité · Paul Morel · avant le 2027-01-23')
    expect(w.find('[data-testid="formulaire-reserves"]').exists()).toBe(false)
    await w.find('[data-testid="modifier-reserves"]').trigger('click')
    expect(w.find('[data-testid="formulaire-reserves"]').exists()).toBe(true)
    w.unmount()
  })
  it('une version dépliée à la fois, aria-expanded', async () => {
    const w = await ouvrir()
    expect(w.find('[data-testid="deplier-INI-001-R1"]').attributes('aria-expanded')).toBe('true')
    await w.find('[data-testid="deplier-INI-002-R1"]').trigger('click')
    expect(w.find('[data-testid="deplier-INI-001-R1"]').attributes('aria-expanded')).toBe('false')
    expect(w.find('[data-testid="deplier-INI-002-R1"]').attributes('aria-expanded')).toBe('true')
    expect(w.find('[data-testid="fiche-INI-001-R1"]').exists()).toBe(false)
    // `aria-controls` ne désigne que le corps présent (dépliée).
    expect(w.find('[data-testid="deplier-INI-001-R1"]').attributes('aria-controls')).toBeUndefined()
    const controle = w.find('[data-testid="deplier-INI-002-R1"]').attributes('aria-controls')
    expect(controle !== undefined && w.find(`#${controle}`).exists()).toBe(true)
    w.unmount()
  })
  it('focus : dans le champ à l\'ouverture de « + Ajouter une entrée », rendu au bouton à l\'annulation', async () => {
    stubs((c) => (c.startsWith('agenda') ? agenda : seance()))
    const w = mount(ComiteMep, { global, attachTo: document.body })
    await flushPromises()
    await w.find('[data-testid="deplier-INI-001-R1"]').trigger('click')
    await w.find('[data-testid="ajouter-entree"]').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(w.find('.formulaire input').element)
    await w.find('.formulaire button[type="button"]').trigger('click')
    await flushPromises()
    expect(document.activeElement).toBe(w.find('[data-testid="ajouter-entree"]').element)
    w.unmount()
  })
  it('quatre blocs, états, mentions, lien https en nouvel onglet', async () => {
    const w = await ouvrir()
    const blocs = w.findAll('.bloc h4').map((h) => h.text())
    expect(blocs).toEqual(['Contenu', 'Prêt', 'Risques et impacts', 'Retour arrière et exploitation'])
    expect(w.find('[data-testid="point-perimetre"]').text()).toContain('Périmètre de la version : commande en ligne')
    expect(w.find('[data-testid="point-perimetre"]').text()).not.toContain('marqué en séance')
    expect(w.find('[data-testid="point-reprise"]').text()).toContain('(marqué en séance)')
    expect(w.find('[data-testid="point-reprise"]').text()).toContain('N/A · Reprise de données')
    expect(w.find('[data-testid="point-cadre_recette"]').text()).toContain('(Cadre · document de gouvernance)')
    expect(w.find('[data-testid="point-cadre_recette"] a').text()).toBe('PV de recette ↗')
    expect(w.find('[data-testid="point-cadre_nc"]').text()).toContain('(Cadre)')
    const lien = w.find('[data-testid="point-cadre_recette"] a')
    expect(lien.attributes('href')).toBe('https://doc.exemple.fr/pv')
    expect(lien.attributes('rel')).toBe('noopener noreferrer')
    expect(w.find('[data-testid="point-cadre_nc"]').text()).toContain('2 non-conformités ouvertes : NC-004, NC-005')
    expect(w.find('[data-testid="point-cadre_soir"]').text()).toContain('2 autres versions le même soir : INI-002 v2.3')
    expect(w.find('[data-testid="point-cadre_soir"]').text()).not.toContain('Autres versions le même soir')
    expect(w.find('[data-testid="point-aj_1"]').text()).toContain('ajouté en séance')
    w.unmount()
  })
  it('boutons d\'état seulement sur les lignes marquables, aria-pressed ; un clic marque, un second clic sur l\'état marqué retire', async () => {
    const w = await ouvrir()
    expect(w.find('[data-testid="marquer-astreinte-fait"]').exists()).toBe(false)
    expect(w.find('[data-testid="marquer-cadre_nc-fait"]').exists()).toBe(false)
    expect(w.find('[data-testid="marquer-perimetre-fait"]').attributes('aria-pressed')).toBe('true')
    expect(w.find('[data-testid="marquer-perimetre-manque"]').attributes('aria-pressed')).toBe('false')
    await w.find('[data-testid="marquer-perimetre-manque"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/marquerPointPassage', 'POST', { release: 'INI-001-R1', seance: 'INS-22', point: 'perimetre', etat: 'manque' })
    await w.find('[data-testid="marquer-perimetre-fait"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/marquerPointPassage', 'POST', { release: 'INI-001-R1', seance: 'INS-22', point: 'perimetre', etat: null })
    w.unmount()
  })
  it('« + Ajouter une entrée » envoie la rubrique et le libellé ; absent sans geste servi', async () => {
    const w = await ouvrir()
    await w.find('[data-testid="ajouter-entree"]').trigger('click')
    await w.find('.formulaire input').setValue('Prévenir le support')
    await w.find('.formulaire').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/ajouterEntreePassage', 'POST', { release: 'INI-001-R1', seance: 'INS-22', rubrique: 'exploitation', libelle: 'Prévenir le support' })
    w.unmount()
    stubs((c) => (c.startsWith('agenda') ? agenda : { ...seance(), releases: [release({ fiche: fiche({ gestes: { marquer: false, ajouterEntree: false }, lignes: [ligne({ cle: 'x', libelle: 'X', marquable: false })] }) })] }))
    const w2 = mount(ComiteMep, { global })
    await flushPromises()
    await w2.find('[data-testid="deplier-INI-001-R1"]').trigger('click')
    expect(w2.find('[data-testid="ajouter-entree"]').exists()).toBe(false)
    expect(w2.findAll('button.etat')).toHaveLength(0)
    w2.unmount()
  })
  it('mentions d\'un passage antérieur ou figé', async () => {
    stubs((c) => (c.startsWith('agenda') ? agenda : { ...seance(), releases: [release({ fiche: fiche({ anterieure: true }) })] }))
    const w = mount(ComiteMep, { global })
    await flushPromises()
    await w.find('[data-testid="deplier-INI-001-R1"]').trigger('click')
    expect(w.text()).toContain('Checklist non figée (passage antérieur)')
    w.unmount()
  })
})

describe('onglet Mises en production : préparation par le porteur', () => {
  it('montre la fiche des versions inscrites non jugées, avec les gestes servis', async () => {
    const vue: VueInitiativeMepApi = {
      documents: [], releases: [release(), release({ id: 'INI-001-R2', version: 'v1.1', fiche: null, seance: null, etat: 'pas_inscrite' })], ncs: [], lots: [], seances: [], bloqueePar: null, alertes: [],
      gestes: { documents: false, releases: false, inscrire: false, ncs: false },
    }
    stubs(() => vue)
    const w = mount(OngletMisesEnProduction, { props: { id: 'INI-001' }, global })
    await flushPromises()
    expect(w.findAll('[data-testid="preparation-passages"] article')).toHaveLength(1)
    await w.find('[data-testid="marquer-perimetre-na"]').trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/marquerPointPassage', 'POST', expect.objectContaining({ release: 'INI-001-R1', point: 'perimetre', etat: 'na' }))
    w.unmount()
  })
})

describe('bloc Verdict', () => {
  const id = 'INI-001-R1'
  it('quatre boutons aria-pressed ; Acceptée et Reportée s\'enregistrent d\'un clic', async () => {
    const w = await ouvrir()
    for (const d of ['validee', 'validee_sous_reserve', 'reportee', 'rejetee']) expect(w.find(`[data-testid="verdict-${id}-${d}"]`).attributes('aria-pressed')).toBe('false')
    await w.find(`[data-testid="verdict-${id}-validee"]`).trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/deciderRelease', 'POST', { release: id, seance: 'INS-22', decision: 'validee' })
    await w.find(`[data-testid="verdict-${id}-reportee"]`).trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/deciderRelease', 'POST', { release: id, seance: 'INS-22', decision: 'reportee' })
    w.unmount()
  })
  it('acceptée sous réserve : les réserves se saisissent puis partent avec le verdict', async () => {
    const w = await ouvrir()
    await w.find(`[data-testid="verdict-${id}-validee_sous_reserve"]`).trigger('click')
    expect(w.text()).toContain('Réserves → actions suivies')
    const enregistrer = w.findAll('.reserves button[type="submit"]')[0]
    expect(enregistrer?.attributes('disabled')).toBeDefined()
    const champs = w.findAll('.reserve input')
    await champs[0]?.setValue('Fournir le formulaire de conformité')
    await champs[1]?.setValue('Paul Morel')
    await champs[2]?.setValue('2027-01-23')
    await w.find('.reserves form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/deciderRelease', 'POST', {
      release: id, seance: 'INS-22', decision: 'validee_sous_reserve', reserves: [{ libelle: 'Fournir le formulaire de conformité', responsable: 'Paul Morel', echeance: '2027-01-23' }],
    })
    w.unmount()
  })
  it('rejetée : la non-conformité est obligatoire ; « + Ouvrir une non-conformité » ouvre le dialogue de la version', async () => {
    const w = await ouvrir()
    await w.find(`[data-testid="verdict-${id}-rejetee"]`).trigger('click')
    expect(w.find('.rejet button[type="submit"]').attributes('disabled')).toBeDefined()
    await w.find('.rejet input').setValue('RGPD absent')
    await w.find('.rejet form, form.rejet').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenLastCalledWith('commandes/deciderRelease', 'POST', { release: id, seance: 'INS-22', decision: 'rejetee', nc: { intitule: 'RGPD absent', description: '', bloquante: true } })
    await w.find('button[aria-label^="Ouvrir une non-conformité sur"]').trigger('click')
    expect(w.find('[data-testid="dialogue-nc-comite"]').exists()).toBe(true)
    w.unmount()
  })
  it('un refus du serveur (réserve obligatoire) est traduit', async () => {
    const w = await ouvrir()
    await w.find(`[data-testid="verdict-${id}-validee_sous_reserve"]`).trigger('click')
    ecrire.mockRejectedValueOnce({ statusCode: 400, data: { erreur: { code: 'validation', chemin: 'reserves', detail: 'reserve_obligatoire' } } })
    const champs = w.findAll('.reserve input')
    await champs[0]?.setValue('x')
    await champs[1]?.setValue('y')
    await champs[2]?.setValue('2027-01-23')
    await w.find('.reserves form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('Saisie refusée')
    w.unmount()
  })
})
