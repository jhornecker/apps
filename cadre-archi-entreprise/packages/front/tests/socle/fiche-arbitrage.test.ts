import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AjusterCout from '~/components/budget/AjusterCout.vue'
import FicheArbitrage from '~/components/budget/fiche/FicheArbitrage.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Pill from '~/components/socle/Pill.vue'
import { useFicheArbitrage } from '~/composables/useFicheArbitrage'
import { creerI18n } from '~/i18n/options'
import { ligneDeFiche, ongletFiche, type ApercuArbitrageApi, type ApercuResteAFaireApi, type EtatArbitrageApi, type FicheArbitrageApi } from '~/utils/fiche-arbitrage'
import { fixerMode } from '../cookies'
import { LIBELLES_PORTEFEUILLES, montantsIni012 } from './budget-fixtures'
import { fiche as valeurFiche } from './cout-valeur-fixtures'

const K = 1000
const net = (texte: string): string => texte.replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim()
const libelle = (c: string): string => LIBELLES_PORTEFEUILLES[c] ?? c

const fiche = (droits: Partial<FicheArbitrageApi['droits']> = {}, arbitrage: Partial<FicheArbitrageApi['arbitrage']> = {}): FicheArbitrageApi => ({
  initiative: 'INI-009', titre: 'Plateforme de données', portefeuille: 'digital', exercice: 'EXE-2027', budget: montantsIni012(),
  arbitrage: {
    reliquat: false, retenue: true, priorite: 'p1', statutBudget: 'qualifiee', demarrage: '2027-T1', souhaite: null, dureeReference: 4, dureeEffective: 5, etalee: true,
    buildExercice: 584 * K, buildNominalExercice: 730 * K, plafondBuildExercice: 730 * K, report: 146 * K, ajuste: false, annotation: 'Étalé à la demande du DSI',
    alertes: ['dependance_non_tenue'], dependancesNonTenues: ['INI-001'], ...arbitrage,
  },
  lots: [{ id: 'INI-009-L1', titre: 'Lot socle', statut: 'planifie', dureeTrimestres: 2 }],
  options: { demarrages: ['2027-T1', '2027-T2'], durees: [2, 4, 6] },
  droits: { priorite: true, planification: true, statut: true, etalement: true, ajustement: true, annotation: true, chiffrage: true, resteAFaire: true, ...droits },
  campagne: { retenueDans: 'EXE-2027-T1', projetee: false, droits: { retenir: true, projeter: false }, raisons: { retenir: null, projeter: 'retenue_dans_campagne' }, choixRetention: [{ statut: 'planifiee', campagne: 'EXE-2027-T1', courant: true, indisponible: null }, { statut: 'non_retenue', campagne: null, courant: false, indisponible: null }], atterrissage: { total: 10_400 * K, ecart: 400 * K } },
  valeur: valeurFiche.valeur,
})
const avecEcart = (f: FicheArbitrageApi, reduction = 0): FicheArbitrageApi => ({ ...f, budget: { ...f.budget, montants: { ...f.budget.montants, reduction } } })
const etat = (surcharge: Partial<EtatArbitrageApi> = {}): EtatArbitrageApi => ({
  coutTotalDemande: 730 * K, coutTotalAlloue: 730 * K, partAnterieure: 0, buildExercice: 584 * K, buildNominalExercice: 730 * K, plafondBuildExercice: 730 * K, report: 146 * K,
  runExercice: 0, totalExercice: 584 * K, dureeReference: 4, dureeEffective: 5, etalee: true, debutEffectif: '2027-T1', finEffective: '2028-T1', ...surcharge,
})
const raf = (s: Partial<ApercuResteAFaireApi> = {}): ApercuResteAFaireApi => {
  const e = { coutTotal: 730 * K, partAnterieure: 0, buildExercice: 584 * K, report: 146 * K, fin: '2028-T1' }
  return {
    initiative: 'INI-009', exercice: 'EXE-2027', arrete: '2027-T1', passe: 146 * K, dontAnterieur: 0, coutTotal: 730 * K, resteAuBudget: 584 * K, resteAFaire: 584 * K,
    dureeRestante: 4, dureeParDefaut: 4, dureeMax: 8, debutReste: '2027-T2', parTrimestre: 146 * K, featuresLivreesPct: 20, coutTotalRevu: 730 * K, ecart: 0, dejaRevue: false,
    inchange: (s.ecart ?? 0) === 0, hausse: (s.ecart ?? 0) > 0, durees: Array.from({ length: 8 }, (_, k) => ({ duree: k + 1, ecart: k - 3 })),
    avant: e, apres: e, refus: null, ...s,
  }
}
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
    api.lire.mockReset().mockImplementation(async (chemin: string) => (chemin.includes('apercu-arbitrage') ? ({ avant: etat(), apres: etat(), refus: null } satisfies ApercuArbitrageApi) : chemin.includes('reste-a-faire') ? raf() : fiche()))
    api.ecrire.mockReset().mockResolvedValue({})
    vi.stubGlobal('useApi', () => api)
  })
  type Options = { mode?: 'lecture' | 'edition'; onglet?: 'arbitrer' | 'detail' | 'ajuster'; droits?: Partial<FicheArbitrageApi['droits']>; arbitrage?: Partial<FicheArbitrageApi['arbitrage']>; apercu?: () => ApercuArbitrageApi; reduction?: number; campagne?: Partial<FicheArbitrageApi['campagne']>; anterieure?: number }
  const lue = (opts: Options): FicheArbitrageApi => {
    const f = avecEcart(fiche(opts.droits, opts.arbitrage), opts.reduction)
    return { ...f, campagne: { ...f.campagne, ...opts.campagne }, budget: { ...f.budget, montants: { ...f.budget.montants, partAnterieure: opts.anterieure ?? f.budget.montants.partAnterieure } } }
  }
  const monter = async (opts: Options = {}) => {
    fixerMode(opts.mode ?? 'edition')
    api.lire.mockImplementation(async (chemin: string) => (chemin.includes('apercu-arbitrage') ? (opts.apercu ?? (() => ({ avant: etat(), apres: etat(), refus: null })))() : chemin.includes('reste-a-faire') ? raf() : lue(opts)))
    const w = mount(FicheArbitrage, { props: { id: 'INI-009', exercice: 'EXE-2027', onglet: opts.onglet ?? 'arbitrer', libelle, campagne: 'EXE-2027-T1' }, global, attachTo: document.body })
    await flushPromises()
    return w
  }

  it('s\'ouvre en tiroir modal sur l\'onglet demandé et lit la fiche de l\'exercice et de la campagne de la page', async () => {
    const w = await monter({ onglet: 'detail' })
    expect(api.lire).toHaveBeenCalledWith('budget/initiatives/INI-009/fiche-arbitrage?exercice=EXE-2027&campagne=EXE-2027-T1')
    expect(w.get('dialog').classes()).toEqual(expect.arrayContaining(['tiroir', 'voile']))
    expect(w.get('[role="tab"][aria-selected="true"]').text()).toContain('Détail')
    expect(net(w.get('[data-testid="fiche-lots"]').text())).toContain('Lot socle')
  })
  it('Détail (F20) : résumé des montants du serveur et lien vers la fiche complète, dans un nouvel onglet ; « dont années précédentes » seulement s\'il est non nul', async () => {
    const w = await monter({ onglet: 'detail' })
    const texte = net(w.get('[data-testid="onglet-detail"] .calc').text())
    expect(texte).toContain('dont 2027 (build)')
    expect(texte).toContain('dont années suivantes, report (k€)146')
    expect(texte).not.toContain('années précédentes')
    const lien = w.get('[data-testid="fiche-complete"]')
    expect([lien.attributes('href'), lien.attributes('target'), lien.attributes('rel')]).toEqual(['/fiches/INI-009?onglet=budget', '_blank', 'noopener'])
    const avec = await monter({ onglet: 'detail', anterieure: 120 * K })
    expect(net(avec.get('[data-testid="onglet-detail"] .calc').text())).toContain('dont années précédentes (k€)120')

    expect(net(w.get('[data-testid="fiche-duree"]').text())).toBe('4 trimestres (effective 5)')
    // UX-E08-F04 (RG-CXV-14) : la valeur rendue par le serveur et ses quatre notes.
    // Les notes vivent dans le <dd> de la valeur, pas dans un <p> du <dl> (audit m3).
    expect(net(w.get('[data-testid="fiche-valeur"]').text())).toMatch(/^3,5 \/ 5 \(4 notes sur 4\)/)
    expect(net(w.get('[data-testid="fiche-valeur"] .notes').text())).toBe('métier 4 · urgence 3 · risque 2 · levier 5')
    expect(w.find('[data-testid="onglet-detail"] dl > p').exists()).toBe(false)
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
  it('trois onglets toujours ; l\'ID ouvre la fiche complète dans un nouvel onglet', async () => {
    const w = await monter()
    expect(w.findAll('[role="tab"]').map((o) => o.text())).toEqual(['Arbitrer', '🔍 Détail', '✎ Ajuster'])
    const id = w.get('[data-testid="fiche-id"]')
    expect([id.attributes('href'), id.attributes('target'), id.attributes('rel')]).toEqual(['/fiches/INI-009', '_blank', 'noopener'])
  })
  it('stylo (Q4) : en lecture, il ouvre les contrôles de cette fiche seule ; absent quand la page est en Édition ; relâché à l\'ouverture d\'une autre initiative', async () => {
    const edition = await monter()
    expect(edition.find('[data-testid="fiche-stylo"]').exists()).toBe(false)
    const w = await monter({ mode: 'lecture' })
    const stylo = w.get('[data-testid="fiche-stylo"]')
    expect(stylo.attributes('aria-pressed')).toBe('false')
    expect(w.find('input.champ').exists()).toBe(false)
    await stylo.trigger('click')
    expect(stylo.attributes('aria-pressed')).toBe('true')
    expect(w.find('input.champ').exists()).toBe(true)
    await w.setProps({ id: 'INI-010' })
    await flushPromises()
    expect(w.get('[data-testid="fiche-stylo"]').attributes('aria-pressed')).toBe('false')
  })
  it('statut (F20) : le même menu que la grille ; non retenue sort de la campagne, retenue et planifiée écrivent leur commande', async () => {
    const w = await monter()
    const declencheur = w.get('[data-testid="retention-INI-009"]')
    expect(declencheur.attributes('disabled')).toBeUndefined()
    await declencheur.trigger('click')
    expect(w.findAll('[role="menuitemradio"]').map((o) => o.attributes('data-testid'))).toEqual(['statut-INI-009-planifiee', 'statut-INI-009-non_retenue'])
    await w.get('[data-testid="statut-INI-009-non_retenue"]').trigger('click')
    await flushPromises()
    expect(api.ecrire).toHaveBeenCalledWith('commandes/retirerDeCampagne', 'POST', { id: 'INI-009', empreinte: 'emp-ini' })
    expect(w.find('[data-testid="fiche-statut-raison"]').exists()).toBe(false)
    const non = await monter({ campagne: { retenueDans: null, projetee: false, droits: { retenir: true, projeter: true }, raisons: { retenir: null, projeter: null }, choixRetention: [
      { statut: 'non_retenue', campagne: null, courant: true, indisponible: null }, { statut: 'retenue', campagne: null, courant: false, indisponible: null },
      { statut: 'planifiee', campagne: 'EXE-2027-T1', courant: false, indisponible: null },
    ] } })
    await non.get('[data-testid="retention-INI-009"]').trigger('click')
    await non.get('[data-testid="statut-INI-009-planifiee-EXE-2027-T1"]').trigger('click')
    await non.get('[data-testid="retention-INI-009"]').trigger('click')
    await non.get('[data-testid="statut-INI-009-retenue"]').trigger('click')
    await flushPromises()
    expect(api.ecrire).toHaveBeenCalledWith('commandes/retenirDansCampagne', 'POST', { id: 'INI-009', empreinte: 'emp-ini', campagne: 'EXE-2027-T1' })
    expect(api.ecrire).toHaveBeenCalledWith('commandes/retenirInitiative', 'POST', { id: 'INI-009', empreinte: 'emp-ini', exercice: 'EXE-2027' })
  })
  it('statut (F20) : grisé, la raison du serveur est affichée sous le menu', async () => {
    const w = await monter({ campagne: { retenueDans: null, projetee: false, droits: { retenir: false, projeter: false }, raisons: { retenir: 'regle_retenue', projeter: 'droit_manquant' }, choixRetention: [
      { statut: 'non_retenue', campagne: null, courant: true, indisponible: null },
    ] } })
    expect(w.get('[data-testid="retention-INI-009"]').attributes('disabled')).toBeDefined()
    expect(w.get('[data-testid="fiche-statut-raison"]').text()).toContain('règle de la campagne')
  })
  it('Arbitrer : « dont années précédentes » seulement s\'il est non nul, report, atterrissage de l\'exercice', async () => {
    const w = await monter()
    expect(w.find('[data-testid="fiche-anterieure"]').exists()).toBe(false)
    expect(net(w.get('[data-testid="fiche-atterrissage"]').text())).toContain('10 400 k€ (+400)')
    const avec = await monter({ anterieure: 120 * K })
    expect(net(avec.get('[data-testid="fiche-anterieure"]').text())).toBe('120')
  })
  describe('onglet Ajuster : revue du reste à faire (F20 Q2)', () => {
    it('l\'aperçu du serveur est affiché ; une saisie relit l\'aperçu ; « Enregistrer la revue » envoie reviserResteAFaire avec les valeurs de l\'aperçu', async () => {
      const w = await monter({ onglet: 'ajuster' })
      expect(api.lire).toHaveBeenCalledWith('budget/initiatives/INI-009/reste-a-faire?exercice=EXE-2027')
      expect(net(w.get('[data-testid="reste-passe"]').text())).toBe('146')
      expect(net(w.get('[data-testid="reste-cout-revu"]').text())).toBe('inchangé')
      api.lire.mockImplementation(async (chemin: string) => (chemin.includes('reste-a-faire') ? raf({ resteAFaire: 700 * K, coutTotalRevu: 846 * K, ecart: 116 * K }) : lue({})))
      const champ = w.findAll('input.champ').at(1) ?? w.get('input.champ')
      await champ.setValue('700000')
      await champ.trigger('blur')
      await flushPromises()
      expect(api.lire).toHaveBeenCalledWith('budget/initiatives/INI-009/reste-a-faire?exercice=EXE-2027&resteAFaire=700000')
      expect(net(w.get('[data-testid="reste-cout-revu"]').text())).toBe('730 → 846 (+116)')
      await w.get('#reste-motif').setValue('Dérive du lot 2')
      await w.get('[data-testid="reste-enregistrer"]').trigger('click')
      await flushPromises()
      expect(api.ecrire).toHaveBeenCalledWith('commandes/reviserResteAFaire', 'POST', {
        id: 'INI-009', empreinte: 'emp-ini', exercice: 'EXE-2027', resteAFaire: 700_000, dureeRestante: 4, featuresLivreesPct: 20, motif: 'Dérive du lot 2',
      })
      expect(w.emitted('modifie')).toHaveLength(1)
    })
    it('non retenue : rien n\'est demandé au serveur ; lecture : pas de bouton', async () => {
      const non = await monter({ onglet: 'ajuster', campagne: { retenueDans: null } })
      expect(non.find('[data-testid="reste-non-retenue"]').exists()).toBe(true)
      expect(api.lire.mock.calls.some(([c]) => String(c).includes('reste-a-faire'))).toBe(false)
      const lecture = await monter({ onglet: 'ajuster', mode: 'lecture' })
      expect(lecture.find('[data-testid="reste-enregistrer"]').exists()).toBe(false)
    })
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
    expect(w.find('button.declencheur:not([data-testid^="retention-"])').exists()).toBe(false)
    expect(w.get('[data-testid="retention-INI-009"]').attributes('disabled')).toBeDefined()
    expect(w.find('input.champ').exists()).toBe(false)
    expect(w.find('textarea').exists()).toBe(false)
    expect(net(w.get('[data-testid="fiche-report"]').text())).toBe('146')
    expect(w.get('[data-testid="annotation-lecture"]').text()).toBe('Étalé à la demande du DSI')
    expect(api.ecrire).not.toHaveBeenCalled()
  })
  it('priorité (RG-VAR-08) : grisée hors édition, colorée en édition', async () => {
    const couleur = (w: Awaited<ReturnType<typeof monter>>) => {
      const onglet = w.get('[data-testid="onglet-arbitrer"]').element
      return w.findAllComponents(Pill).find((p) => onglet.contains(p.element) && p.props('libelle') === 'P1')?.props('couleur')
    }
    expect(couleur(await monter({ mode: 'lecture' }))).toBe('brouillon')
    expect(couleur(await monter({ mode: 'edition' }))).not.toBe('brouillon')
  })
  it('édition sans droit : contrôle inactif (build, annotation, priorité)', async () => {
    const w = await monter({ droits: { etalement: false, annotation: false, priorite: false, statut: false, planification: false } })
    expect(w.find('input.champ').exists()).toBe(false)
    expect(w.find('textarea').exists()).toBe(false)
    expect(w.find('button.declencheur:not([data-testid^="retention-"])').exists()).toBe(false)
  })
  it('étaler : la case écrit definirEtalement en euros ; vider la case annule l\'étalement ; la page est prévenue', async () => {
    const w = await monter()
    const champ = w.get('input.champ')
    await champ.setValue('600000')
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
    await champ.setValue('900000')
    await champ.trigger('blur')
    await flushPromises()
    expect(w.findAll('[role="alert"]')).toHaveLength(1)
    expect(w.get('[role="alert"]').text()).toContain('plafond')
    expect(champ.attributes('aria-invalid')).toBe('true')
    expect((champ.element as HTMLInputElement).value).toBe('900000')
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

  describe('ajustement du coût total (L6), dans l\'onglet Budget de la fiche complète depuis F20', () => {
    const monterCout = async (opts: Options = {}) => {
      api.lire.mockImplementation(async (chemin: string) => (chemin.includes('apercu-arbitrage') ? (opts.apercu ?? (() => ({ avant: etat(), apres: etat(), refus: null })))() : lue(opts)))
      const w = mount(AjusterCout, { props: { fiche: lue(opts), edition: (opts.mode ?? 'edition') === 'edition' }, global })
      await flushPromises()
      return w
    }
    const saisir = async (w: Awaited<ReturnType<typeof monterCout>>, valeur: string) => {
      const champ = w.get('input.champ')
      await champ.setValue(valeur)
      await champ.trigger('blur')
      await flushPromises()
    }
    it('l\'aperçu du serveur est affiché tel quel (coût, build, report, durée effective ; avant, après, écart) ; « Acter » est actif sans motif', async () => {
      const w = await monterCout({ apercu: () => ({ avant: etat(), apres: etat({ coutTotalAlloue: 600 * K, report: 16 * K, buildExercice: 584 * K, dureeEffective: 6 }), refus: null }) })
      expect(w.get('[data-testid="ajuster-acter"]').attributes('disabled')).toBeDefined()
      await saisir(w, '600000')
      expect(api.lire).toHaveBeenCalledWith('budget/initiatives/INI-009/apercu-arbitrage?exercice=EXE-2027&coutTotal=600000')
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
      const w = await monterCout({ apercu: () => ({ avant: etat(), apres: etat({ coutTotalAlloue: 900 * K }), refus: null }) })
      await saisir(w, '900000')
      await w.get('[data-testid="ajuster-acter"]').trigger('click')
      await flushPromises()
      expect(api.ecrire).toHaveBeenCalledWith('commandes/acterAjustement', 'POST', { id: 'INI-009', empreinte: 'emp-ini', exercice: 'EXE-2027', coutTotal: 900_000 })
    })
    it('un refus du serveur désactive « Acter » et se lit ; sans refus et avec motif, acterAjustement part avec les euros saisis', async () => {
      let refus: string | null = 'aucun_changement'
      const w = await monterCout({ apercu: () => ({ avant: etat(), apres: etat({ coutTotalAlloue: 600 * K }), refus }) })
      await saisir(w, '900000')
      await w.get('[data-testid="ajuster-motif"]').setValue('Motif')
      expect(w.get('[role="alert"]').text()).toContain('Le nouveau coût est le coût alloué actuel')
      expect(w.get('[data-testid="ajuster-acter"]').attributes('disabled')).toBeDefined()
      refus = null
      await saisir(w, '600000')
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
      const w = await monterCout()
      api.lire.mockImplementation(async (chemin: string) => {
        if (!chemin.includes('apercu-arbitrage')) return fiche()
        const cout = Number(/coutTotal=(\d+)/.exec(chemin)?.[1])
        const d = differe()
        reponses.set(cout, d)
        return d.promesse
      })
      await w.get('[data-testid="ajuster-motif"]').setValue('Motif')
      await saisir(w, '600000')
      reponses.get(600_000)?.resoudre(apercuPour(600))
      await flushPromises()
      expect(w.get('[data-testid="ajuster-acter"]').attributes('disabled')).toBeUndefined()
      await saisir(w, '650000')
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
      const w = await monterCout()
      api.lire.mockImplementation(async (chemin: string) => {
        if (!chemin.includes('apercu-arbitrage')) return fiche()
        const d = differe()
        reponses.set(Number(/coutTotal=(\d+)/.exec(chemin)?.[1]), d)
        return d.promesse
      })
      await w.get('[data-testid="ajuster-motif"]').setValue('Motif')
      await saisir(w, '600000')
      await saisir(w, '650000')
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
      const w = await monterCout({ apercu: () => ({ avant: etat(), apres: etat(), refus: 'aucun_changement' }) })
      await saisir(w, '900000')
      expect(w.findAll('[role="alert"]')).toHaveLength(1)
      api.lire.mockRejectedValueOnce(new Error('réseau'))
      await saisir(w, '800000')
      expect(w.findAll('[role="alert"]')).toHaveLength(1)
      expect(w.findAll('tbody tr')).toHaveLength(0)
    })
    it('un conflit d\'empreinte à « Acter » : message, fiche relue, aperçu refait sur l\'état courant, motif gardé', async () => {
      const w = await monterCout()
      await saisir(w, '600000')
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
      const lecture = await monterCout({ mode: 'lecture' })
      expect(lecture.find('input.champ').exists()).toBe(false)
      expect(lecture.find('[data-testid="ajuster-acter"]').exists()).toBe(false)
      expect(lecture.find('[data-testid="ajuster-lecture"]').exists()).toBe(true)
      const sans = await monterCout({ droits: { ajustement: false }, reduction: 100 * K })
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
