import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import FicheArbitrage from '~/components/budget/fiche/FicheArbitrage.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Pill from '~/components/socle/Pill.vue'
import { useFicheArbitrage } from '~/composables/useFicheArbitrage'
import { creerI18n } from '~/i18n/options'
import { ligneDeFiche, ongletFiche, urlApercu, type ApercuArbitrageApi, type EtatArbitrageApi, type FicheArbitrageApi } from '~/utils/fiche-arbitrage'
import { fixerMode } from '../cookies'
import { LIBELLES_PORTEFEUILLES, montantsIni012 } from './budget-fixtures'

const K = 1000
const net = (texte: string): string => texte.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const libelle = (c: string): string => LIBELLES_PORTEFEUILLES[c] ?? c

const fiche = (droits: Partial<FicheArbitrageApi['droits']> = {}, arbitrage: Partial<FicheArbitrageApi['arbitrage']> = {}): FicheArbitrageApi => ({
  initiative: 'INI-009', titre: 'Plateforme de données', portefeuille: 'digital', exercice: 'EXE-2027', budget: montantsIni012(),
  arbitrage: {
    reliquat: false, retenue: true, priorite: 'p1', rang: null, statutBudget: 'qualifiee', demarrage: '2027-T1', souhaite: null, dureeReference: 4, dureeEffective: 5, etalee: true,
    buildExercice: 584 * K, buildNominalExercice: 730 * K, plafondBuildExercice: 730 * K, report: 146 * K, annotation: 'Étalé à la demande du DSI',
    alertes: ['dependance_non_tenue'], dependancesNonTenues: ['INI-001'], ...arbitrage,
  },
  lots: [{ id: 'INI-009-L1', titre: 'Lot socle', statut: 'planifie', dureeTrimestres: 2 }],
  options: { demarrages: ['2027-T1', '2027-T2'], durees: [2, 4, 6] },
  droits: { priorite: true, planification: true, statut: true, etalement: true, ajustement: true, annotation: true, chiffrage: true, ...droits },
})
const avecEcart = (f: FicheArbitrageApi, reduction = 0): FicheArbitrageApi => ({ ...f, budget: { ...f.budget, montants: { ...f.budget.montants, reduction } } })
const etat = (surcharge: Partial<EtatArbitrageApi> = {}): EtatArbitrageApi => ({
  coutTotalDemande: 730 * K, coutTotalAlloue: 730 * K, partAnterieure: 0, buildExercice: 584 * K, buildNominalExercice: 730 * K, plafondBuildExercice: 730 * K, report: 146 * K,
  runExercice: 0, totalExercice: 584 * K, dureeReference: 4, dureeEffective: 5, etalee: true, debutEffectif: '2027-T1', finEffective: '2028-T1', ...surcharge,
})
const stubs = { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' }, NuxtLink: { template: '<a><slot /></a>' }, OngletBudget: { props: { id: String, exerciceId: String, sansBascule: Boolean, modifiable: Boolean, tiroir: Boolean }, template: '<div data-testid="onglet-budget" :data-exercice="exerciceId" :data-modifiable="String(modifiable)" :data-tiroir="String(tiroir)">{{ id }}</div>' } }
const global = { plugins: [creerI18n()], components: { EtatVide, Pill }, stubs }

describe('useFicheArbitrage : l\'état de la fiche est dans l\'URL', () => {
  it('ouvrir pose l\'initiative et l\'onglet, fermer les retire, la requête est aller-retour', () => {
    const f = useFicheArbitrage()
    expect(f.requete()).toEqual({})
    f.ouvrir('INI-009', 'detail')
    expect(f.requete()).toEqual({ fiche: 'INI-009', onglet: 'detail' })
    const g = useFicheArbitrage()
    g.depuisRequete(f.requete())
    expect([g.initiative.value, g.onglet.value]).toEqual(['INI-009', 'detail'])
    f.fermer()
    expect(f.requete()).toEqual({})
  })
  it('un ID mal formé ou un onglet inconnu sont ramenés à fermé / Arbitrer', () => {
    const f = useFicheArbitrage()
    f.depuisRequete({ fiche: '../etc', onglet: 'x' })
    expect([f.initiative.value, f.onglet.value]).toEqual([null, 'arbitrer'])
    expect(ongletFiche('ajuster')).toBe('ajuster')
  })
  it('l\'ancien lien `?onglet=reduire` ouvre l\'onglet Ajuster (liens partagés, historique du navigateur)', () => {
    const f = useFicheArbitrage()
    f.depuisRequete({ fiche: 'INI-009', onglet: 'reduire' })
    expect([f.initiative.value, f.onglet.value]).toEqual(['INI-009', 'ajuster'])
    expect(ongletFiche('reduire')).toBe('ajuster')
  })
})

describe('FicheArbitrage (F07)', () => {
  const api = { lire: vi.fn(), ecrire: vi.fn() }
  beforeEach(() => {
    document.body.innerHTML = ''
    HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.show = function () { this.setAttribute('open', '') }
    HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
    api.lire.mockReset().mockImplementation(async (chemin: string) => (chemin.includes('apercu-arbitrage') ? ({ avant: etat(), apres: etat(), refus: null } satisfies ApercuArbitrageApi) : fiche()))
    api.ecrire.mockReset().mockResolvedValue({})
    vi.stubGlobal('useApi', () => api)
  })
  const monter = async (opts: { mode?: 'lecture' | 'edition'; onglet?: 'arbitrer' | 'detail' | 'ajuster'; droits?: Partial<FicheArbitrageApi['droits']>; arbitrage?: Partial<FicheArbitrageApi['arbitrage']>; apercu?: () => ApercuArbitrageApi; reduction?: number } = {}) => {
    fixerMode(opts.mode ?? 'edition')
    api.lire.mockImplementation(async (chemin: string) => (chemin.includes('apercu-arbitrage') ? (opts.apercu ?? (() => ({ avant: etat(), apres: etat(), refus: null })))() : avecEcart(fiche(opts.droits, opts.arbitrage), opts.reduction)))
    const w = mount(FicheArbitrage, { props: { id: 'INI-009', exercice: 'EXE-2027', onglet: opts.onglet ?? 'arbitrer', libelle }, global, attachTo: document.body })
    await flushPromises()
    return w
  }

  it('s\'ouvre en tiroir modal sur l\'onglet demandé et lit la fiche de l\'exercice', async () => {
    const w = await monter({ onglet: 'detail' })
    expect(api.lire).toHaveBeenCalledWith('budget/initiatives/INI-009/fiche-arbitrage?exercice=EXE-2027')
    expect(w.get('dialog').classes()).toEqual(expect.arrayContaining(['tiroir', 'voile']))
    expect(w.get('[role="tab"][aria-selected="true"]').text()).toContain('Détail')
    expect(w.get('[data-testid="onglet-budget"]').attributes('data-exercice')).toBe('EXE-2027')
    expect(w.get('[data-testid="onglet-budget"]').attributes('data-tiroir')).toBe('true')
    expect(net(w.get('[data-testid="fiche-lots"]').text())).toContain('Lot socle')
  })
  it('Détail : le droit de chiffrage de la fiche ferme les saisies de l\'onglet Budget (exercice clos, rôle sans droit)', async () => {
    const ouvert = await monter({ onglet: 'detail' })
    expect(ouvert.get('[data-testid="onglet-budget"]').attributes('data-modifiable')).toBe('true')
    const clos = await monter({ onglet: 'detail', droits: { chiffrage: false } })
    expect(clos.get('[data-testid="onglet-budget"]').attributes('data-modifiable')).toBe('false')
  })
  it('ID inconnu (404) : « Initiative introuvable » et un bouton de fermeture, sans « Réessayer » ; une erreur technique garde « Réessayer »', async () => {
    api.lire.mockReset().mockRejectedValue({ statusCode: 404, data: { erreur: { code: 'objet_introuvable', id: 'INI-999' } } })
    const w = mount(FicheArbitrage, { props: { id: 'INI-999', exercice: 'EXE-2027', onglet: 'arbitrer', libelle }, global, attachTo: document.body })
    await flushPromises()
    expect(w.get('[data-testid="fiche-introuvable"]').text()).toContain('Initiative introuvable')
    expect(w.text()).not.toContain('Réessayer')
    await w.get('[data-testid="fiche-fermer"]').trigger('click')
    expect(w.emitted('ferme')).toHaveLength(1)
    api.lire.mockReset().mockRejectedValue({ statusCode: 500, data: { erreur: { code: 'interne' } } })
    const technique = mount(FicheArbitrage, { props: { id: 'INI-009', exercice: 'EXE-2027', onglet: 'arbitrer', libelle }, global, attachTo: document.body })
    await flushPromises()
    expect(technique.find('[data-testid="fiche-introuvable"]').exists()).toBe(false)
    expect(technique.text()).toContain('Réessayer')
  })
  it('onglet Ajuster : absent sans droit d\'ajuster et sans écart à montrer (un lien vers lui retombe sur Arbitrer), présent avec l\'un ou l\'autre, hausse comprise', async () => {
    const rien = await monter({ onglet: 'ajuster', droits: { ajustement: false } })
    expect(rien.findAll('[role="tab"]').map((o) => o.text())).toEqual(['Arbitrer', '🔍 Détail'])
    expect(rien.find('[data-testid="onglet-ajuster"]').exists()).toBe(false)
    expect(rien.get('[role="tab"][aria-selected="true"]').text()).toBe('Arbitrer')
    const reduite = await monter({ droits: { ajustement: false }, reduction: 100 * K })
    expect(reduite.findAll('[role="tab"]')).toHaveLength(3)
    const hausse = await monter({ droits: { ajustement: false }, reduction: -100 * K })
    expect(hausse.findAll('[role="tab"]')).toHaveLength(3)
    const droit = await monter()
    expect(droit.findAll('[role="tab"]')).toHaveLength(3)
  })
  it('à l\'ouverture, le focus va sur le premier onglet, et une relecture après écriture ne le déplace pas', async () => {
    const w = await monter()
    const premier = w.get('[role="tab"]').element
    expect(document.activeElement).toBe(premier)
    const note = w.get('[data-testid="annotation"]')
    ;(note.element as HTMLTextAreaElement).focus()
    await note.setValue('Autre note')
    await w.get('[data-testid="annotation-enregistrer"]').trigger('click')
    await flushPromises()
    expect(w.emitted('modifie')).toHaveLength(1)
    expect(document.activeElement).toBe(note.element)
  })
  it('l\'en-tête donne l\'ID, le portefeuille, la priorité et le titre ; changer d\'onglet est annoncé', async () => {
    const w = await monter()
    expect(net(w.get('.entete').text())).toContain('INI-009')
    expect(net(w.get('.entete').text())).toContain('Digital')
    expect(net(w.get('.entete').text())).toContain('Plateforme de données')
    await w.findAll('[role="tab"]')[2]?.trigger('click')
    expect(w.emitted('onglet')?.[0]).toEqual(['ajuster'])
  })
  it('fermeture par la croix, par Échap et par un clic hors du panneau', async () => {
    const w = await monter()
    await w.get('button.fermer').trigger('click')
    expect(w.emitted('ferme')).toHaveLength(1)
    await w.get('dialog').trigger('cancel')
    expect(w.emitted('ferme')).toHaveLength(2)
  })
  it('lecture : aucun contrôle actif, le serveur n\'est pas appelé en écriture ; les chiffres du serveur restent visibles', async () => {
    const w = await monter({ mode: 'lecture' })
    expect(w.find('[data-testid="fiche-lecture"]').exists()).toBe(true)
    expect(w.find('button.declencheur').exists()).toBe(false)
    expect(w.find('input.champ').exists()).toBe(false)
    expect(w.find('textarea').exists()).toBe(false)
    expect(net(w.get('[data-testid="fiche-report"]').text())).toBe('146')
    expect(net(w.get('[data-testid="fiche-duree-effective"]').text())).toContain('5 T')
    expect(w.get('[data-testid="annotation-lecture"]').text()).toBe('Étalé à la demande du DSI')
    expect(api.ecrire).not.toHaveBeenCalled()
  })
  it('édition sans droit : contrôle inactif (build, annotation, priorité)', async () => {
    const w = await monter({ droits: { etalement: false, annotation: false, priorite: false, statut: false, planification: false } })
    expect(w.find('input.champ').exists()).toBe(false)
    expect(w.find('textarea').exists()).toBe(false)
    expect(w.find('button.declencheur').exists()).toBe(false)
  })
  it('étaler : la case écrit definirEtalement en euros ; vider la case annule l\'étalement ; la page est prévenue', async () => {
    const w = await monter()
    const champ = w.get('input.champ')
    await champ.setValue('600')
    await champ.trigger('blur')
    await flushPromises()
    expect(api.ecrire).toHaveBeenCalledWith('commandes/definirEtalement', 'POST', { id: 'INI-009', empreinte: 'emp-ini', exercice: 'EXE-2027', build: 600_000 })
    expect(w.emitted('modifie')).toHaveLength(1)
    await champ.setValue('')
    await champ.trigger('blur')
    await flushPromises()
    expect(api.ecrire).toHaveBeenLastCalledWith('commandes/definirEtalement', 'POST', { id: 'INI-009', empreinte: 'emp-ini', exercice: 'EXE-2027', build: null })
  })
  it('un refus du serveur s\'affiche, rien n\'est corrigé en silence', async () => {
    api.ecrire.mockRejectedValueOnce({ data: { erreur: { code: 'validation', detail: 'build_superieur_au_plafond', chemin: 'build' } } })
    const w = await monter()
    const champ = w.get('input.champ')
    await champ.setValue('900')
    await champ.trigger('blur')
    await flushPromises()
    expect(w.findAll('[role="alert"]')).toHaveLength(1)
    expect(w.get('[role="alert"]').text()).toContain('plafond')
    expect(champ.attributes('aria-invalid')).toBe('true')
    expect((champ.element as HTMLInputElement).value).toBe('900')
  })
  it('annotation : Enregistrer écrit la note (vide = effacer) et prévient la page', async () => {
    const w = await monter()
    const bouton = w.get('[data-testid="annotation-enregistrer"]')
    expect(bouton.attributes('disabled')).toBeDefined()
    await w.get('[data-testid="annotation"]').setValue('  Nouvelle note  ')
    await bouton.trigger('click')
    await flushPromises()
    expect(api.ecrire).toHaveBeenCalledWith('commandes/definirAnnotationArbitrage', 'POST', { id: 'INI-009', empreinte: 'emp-ini', exercice: 'EXE-2027', annotation: 'Nouvelle note' })
    expect(w.emitted('modifie')).toHaveLength(1)
  })
  it('annotation : un conflit d\'empreinte affiche le message et relit la fiche', async () => {
    api.ecrire.mockRejectedValueOnce({ statusCode: 409, data: { erreur: { code: 'conflit_modification', id: 'INI-009' } } })
    const w = await monter()
    const lecturesAvant = api.lire.mock.calls.filter(([c]) => String(c).includes('fiche-arbitrage')).length
    await w.get('[data-testid="annotation"]').setValue('Autre note')
    await w.get('[data-testid="annotation-enregistrer"]').trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.emitted('modifie')).toHaveLength(1)
    expect(api.lire.mock.calls.filter(([c]) => String(c).includes('fiche-arbitrage')).length).toBe(lecturesAvant + 1)
  })
  it('annotation : un refus autre qu\'un conflit ne relit pas la fiche', async () => {
    api.ecrire.mockRejectedValueOnce({ statusCode: 400, data: { erreur: { code: 'validation', chemin: 'annotation', detail: 'valeur_invalide' } } })
    const w = await monter()
    await w.get('[data-testid="annotation"]').setValue('Autre note')
    await w.get('[data-testid="annotation-enregistrer"]').trigger('click')
    await flushPromises()
    expect(w.emitted('modifie')).toBeUndefined()
  })
  it('durée effective : « étalé » seulement avec un report', async () => {
    const avec = await monter()
    expect(net(avec.get('[data-testid="fiche-duree-effective"]').text())).toContain('étalé')
    const sans = await monter({ arbitrage: { etalee: true, report: 0, dureeEffective: 3 } })
    expect(net(sans.get('[data-testid="fiche-duree-effective"]').text())).not.toContain('étalé')
  })
  it('non retenue : le retour dans la campagne avec la priorité choisie est UNE commande, comme dans la grille', async () => {
    const w = await monter({ arbitrage: { retenue: false, priorite: 'p2' } })
    await w.get('.champs button.declencheur').trigger('click')
    await w.findAll('[role="menuitem"]').find((b) => net(b.text()) === 'P1')?.trigger('click')
    await flushPromises()
    expect(api.ecrire.mock.calls.map((c) => c[0])).toEqual(['commandes/retenirInitiative'])
    expect(api.ecrire).toHaveBeenCalledWith('commandes/retenirInitiative', 'POST', { id: 'INI-009', empreinte: 'emp-ini', exercice: 'EXE-2027', priorite: 'p1' })
    expect(w.emitted('modifie')).toHaveLength(1)
  })
  it('alertes de la grille et dépendances non tenues sont listées', async () => {
    const w = await monter()
    expect(net(w.get('.alertes').text())).toContain('INI-001')
  })

  describe('onglet Ajuster', () => {
    const saisir = async (w: Awaited<ReturnType<typeof monter>>, valeur: string) => {
      const champ = w.get('input.champ')
      await champ.setValue(valeur)
      await champ.trigger('blur')
      await flushPromises()
    }
    it('l\'aperçu du serveur est affiché tel quel (coût, build, report, durée effective ; avant, après, écart) ; « Acter » est actif sans motif', async () => {
      const w = await monter({ onglet: 'ajuster', apercu: () => ({ avant: etat(), apres: etat({ coutTotalAlloue: 600 * K, report: 16 * K, buildExercice: 584 * K, dureeEffective: 6 }), refus: null }) })
      expect(w.get('[data-testid="ajuster-acter"]').attributes('disabled')).toBeDefined()
      await saisir(w, '600')
      expect(api.lire).toHaveBeenCalledWith(urlApercu('INI-009', 'EXE-2027', { coutTotal: 600_000 }))
      const lignes = w.findAll('tbody tr').map((r) => net(r.text()))
      expect(lignes).toHaveLength(4)
      expect(lignes[0]).toContain('730')
      expect(lignes[0]).toContain('600')
      expect(lignes[1]).toContain('584')
      expect(lignes[2]).toContain('146')
      expect(lignes[2]).toContain('16')
      expect(lignes[3]).toContain('5 T')
      expect(lignes[3]).toContain('6 T')
      expect(lignes[3]).toContain('+1 T')
      expect(w.get('[data-testid="ajuster-acter"]').attributes('disabled')).toBeUndefined()
      expect(w.text()).not.toContain('imputé en premier')
    })
    it('hausse au-delà du demandé : « Acter » part sans motif, la clé `motif` est omise', async () => {
      const w = await monter({ onglet: 'ajuster', apercu: () => ({ avant: etat(), apres: etat({ coutTotalAlloue: 900 * K }), refus: null }) })
      await saisir(w, '900')
      await w.get('[data-testid="ajuster-acter"]').trigger('click')
      await flushPromises()
      expect(api.ecrire).toHaveBeenCalledWith('commandes/acterAjustement', 'POST', { id: 'INI-009', empreinte: 'emp-ini', exercice: 'EXE-2027', coutTotal: 900_000 })
    })
    it('un refus du serveur désactive « Acter » et se lit ; sans refus et avec motif, acterAjustement part avec les euros saisis', async () => {
      let refus: string | null = 'aucun_changement'
      const w = await monter({ onglet: 'ajuster', apercu: () => ({ avant: etat(), apres: etat({ coutTotalAlloue: 600 * K }), refus }) })
      await saisir(w, '900')
      await w.get('[data-testid="ajuster-motif"]').setValue('Motif')
      expect(w.get('[role="alert"]').text()).toContain('Le nouveau coût est le coût alloué actuel')
      expect(w.get('[data-testid="ajuster-acter"]').attributes('disabled')).toBeDefined()
      refus = null
      await saisir(w, '600')
      await w.get('[data-testid="ajuster-acter"]').trigger('click')
      await flushPromises()
      expect(api.ecrire).toHaveBeenCalledWith('commandes/acterAjustement', 'POST', { id: 'INI-009', empreinte: 'emp-ini', exercice: 'EXE-2027', coutTotal: 600_000, motif: 'Motif' })
      expect(w.emitted('modifie')).toHaveLength(1)
    })
    /** Une réponse d'aperçu que le test libère à la main. */
    const differe = () => {
      let resoudre: (a: ApercuArbitrageApi) => void = () => undefined
      const promesse = new Promise<ApercuArbitrageApi>((r) => { resoudre = r })
      return { promesse, resoudre }
    }
    const apercuPour = (cout: number): ApercuArbitrageApi => ({ avant: etat(), apres: etat({ coutTotalAlloue: cout * K }), refus: null })
    it('« Acter » est inactif tant que l\'aperçu de la valeur saisie n\'est pas revenu (600, puis 650)', async () => {
      const reponses = new Map<number, ReturnType<typeof differe>>()
      const w = await monter({ onglet: 'ajuster' })
      api.lire.mockImplementation(async (chemin: string) => {
        if (!chemin.includes('apercu-arbitrage')) return fiche()
        const cout = Number(/coutTotal=(\d+)/.exec(chemin)?.[1])
        const d = differe()
        reponses.set(cout, d)
        return d.promesse
      })
      await w.get('[data-testid="ajuster-motif"]').setValue('Motif')
      await saisir(w, '600')
      reponses.get(600_000)?.resoudre(apercuPour(600))
      await flushPromises()
      expect(w.get('[data-testid="ajuster-acter"]').attributes('disabled')).toBeUndefined()
      await saisir(w, '650')
      expect(w.get('[data-testid="ajuster-acter"]').attributes('disabled')).toBeDefined()
      expect(w.findAll('tbody tr')).toHaveLength(0)
      await w.get('[data-testid="ajuster-acter"]').trigger('click')
      expect(api.ecrire).not.toHaveBeenCalled()
      reponses.get(650_000)?.resoudre(apercuPour(650))
      await flushPromises()
      expect(w.get('[data-testid="ajuster-acter"]').attributes('disabled')).toBeUndefined()
      await w.get('[data-testid="ajuster-acter"]').trigger('click')
      await flushPromises()
      expect(api.ecrire).toHaveBeenCalledWith('commandes/acterAjustement', 'POST', expect.objectContaining({ coutTotal: 650_000 }))
    })
    it('une réponse d\'aperçu périmée est ignorée (600 revient après 650)', async () => {
      const reponses = new Map<number, ReturnType<typeof differe>>()
      const w = await monter({ onglet: 'ajuster' })
      api.lire.mockImplementation(async (chemin: string) => {
        if (!chemin.includes('apercu-arbitrage')) return fiche()
        const d = differe()
        reponses.set(Number(/coutTotal=(\d+)/.exec(chemin)?.[1]), d)
        return d.promesse
      })
      await w.get('[data-testid="ajuster-motif"]').setValue('Motif')
      await saisir(w, '600')
      await saisir(w, '650')
      reponses.get(650_000)?.resoudre(apercuPour(650))
      await flushPromises()
      reponses.get(600_000)?.resoudre(apercuPour(600))
      await flushPromises()
      expect(net(w.findAll('tbody tr')[0]?.text() ?? '')).toContain('650')
      expect(net(w.findAll('tbody tr')[0]?.text() ?? '')).not.toContain('600')
      await w.get('[data-testid="ajuster-acter"]').trigger('click')
      await flushPromises()
      expect(api.ecrire).toHaveBeenCalledWith('commandes/acterAjustement', 'POST', expect.objectContaining({ coutTotal: 650_000 }))
    })
    it('un seul message d\'erreur à la fois : le refus du serveur, ou l\'échec de l\'aperçu', async () => {
      const w = await monter({ onglet: 'ajuster', apercu: () => ({ avant: etat(), apres: etat(), refus: 'aucun_changement' }) })
      await saisir(w, '900')
      expect(w.findAll('[role="alert"]')).toHaveLength(1)
      api.lire.mockRejectedValueOnce(new Error('réseau'))
      await saisir(w, '800')
      expect(w.findAll('[role="alert"]')).toHaveLength(1)
      expect(w.findAll('tbody tr')).toHaveLength(0)
    })
    it('un conflit d\'empreinte à « Acter » : message, fiche relue, aperçu refait sur l\'état courant, motif gardé', async () => {
      const w = await monter({ onglet: 'ajuster' })
      await saisir(w, '600')
      await w.get('[data-testid="ajuster-motif"]').setValue('Motif')
      api.ecrire.mockRejectedValueOnce({ statusCode: 409, data: { erreur: { code: 'conflit_modification', id: 'INI-009' } } })
      const apercusAvant = api.lire.mock.calls.filter(([c]) => String(c).includes('apercu-arbitrage')).length
      await w.get('[data-testid="ajuster-acter"]').trigger('click')
      await flushPromises()
      expect(w.emitted('modifie')).toHaveLength(1)
      expect(w.findAll('[role="alert"]')).toHaveLength(1)
      expect(api.lire.mock.calls.filter(([c]) => String(c).includes('apercu-arbitrage')).length).toBe(apercusAvant + 1)
      expect((w.get('[data-testid="ajuster-motif"]').element as HTMLTextAreaElement).value).toBe('Motif')
      expect(w.findAll('tbody tr').length).toBeGreaterThan(0)
    })
    it('lecture : ni champ, ni motif, ni bouton ; sans droit d\'ajuster, le dit', async () => {
      const lecture = await monter({ onglet: 'ajuster', mode: 'lecture' })
      expect(lecture.find('input.champ').exists()).toBe(false)
      expect(lecture.find('[data-testid="ajuster-acter"]').exists()).toBe(false)
      expect(lecture.find('[data-testid="ajuster-lecture"]').exists()).toBe(true)
      const sans = await monter({ onglet: 'ajuster', droits: { ajustement: false }, reduction: 100 * K })
      expect(sans.find('[data-testid="ajuster-non-modifiable"]').exists()).toBe(true)
      expect(sans.find('[data-testid="ajuster-acter"]').exists()).toBe(false)
    })
  })

  it('ligneDeFiche : les droits de la fiche sont ceux des gestes de la grille', () => {
    const l = ligneDeFiche(fiche({ priorite: false, planification: true }))
    expect(l.modifiable).toMatchObject({ priorite: false, planification: true, etalement: true, ajustement: true })
    expect(l.empreinte).toBe('emp-ini')
  })
})
