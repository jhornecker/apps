import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed } from 'vue'
import EquipeInitiative from '~/components/fiches/EquipeInitiative.vue'
import FenetreEquipe from '~/components/parametrage/FenetreEquipe.vue'
import OngletEquipes from '~/components/parametrage/OngletEquipes.vue'
import ChargeEquipes from '~/components/roadmap/ChargeEquipes.vue'
import RoadmapCapacitaire from '~/components/roadmap/RoadmapCapacitaire.vue'
import Carte from '~/components/socle/Carte.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import { texteEquipe, valeurDeChamp, type EquipesApi } from '~/utils/equipes'
import type { CapacitaireApi, CelluleChargeApi } from '~/utils/roadmap'
import { equipesArchitecte, equipesLecteur } from './equipes-fixtures'
import { lectureTjm } from './tjm-fixtures'

const i18n = creerI18n()
const dialogues = () => {
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.show = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
}

describe('Paramétrage › Équipes', () => {
  const lire = vi.fn()
  const ecrire = vi.fn()
  beforeEach(() => {
    lire.mockReset().mockImplementation(async (chemin: string) => (chemin === 'daily-rates' ? lectureTjm() : equipesArchitecte))
    ecrire.mockReset().mockResolvedValue({ lots: 2, initiatives: 2, code: 'equipe_donnees' })
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    dialogues()
  })
  afterEach(() => { document.body.innerHTML = ''; vi.unstubAllGlobals() })
  const monter = async (donnees: EquipesApi = equipesArchitecte) => {
    lire.mockImplementation(async (chemin: string) => (chemin === 'daily-rates' ? lectureTjm() : donnees))
    const w = mount(OngletEquipes, { global: { plugins: [i18n], components: { Carte, Pill }, stubs: { Chargement: true, Erreur: true, EtatVide: { props: ['texte'], template: '<p class="etat-vide">{{ texte }}</p>' } } }, attachTo: document.body })
    await flushPromises()
    return w
  }

  it('groupe les équipes par portefeuille puis transverses ; la capacité est la somme servie, jamais saisie', async () => {
    const w = await monter()
    expect(lire).toHaveBeenCalledWith('equipes')
    expect(w.get('[data-testid="capacite-digital"]').text()).toContain('8 ETP')
    expect(w.get('[data-testid="capacite-data"]').text()).toContain('0 ETP')
    expect(w.text()).toContain('Équipes transverses')
    expect(w.text()).toContain('Équipe Portail')
    expect(w.text()).toContain('Désactivée')
    expect(w.find('.etat-vide').text()).toBe('Aucune équipe dans ce portefeuille.')
  })

  it('un architecte crée une équipe : nom, portefeuille et personnes partent à creerEquipe, la liste se relit', async () => {
    const w = await monter()
    await w.get('button[aria-label="Nouvelle équipe"]').trigger('click')
    await w.get('#eq-libelle').setValue('  Équipe Données ')
    await w.get('#eq-portefeuille').setValue('data')
    await w.get('#eq-personnes').setValue('4')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerEquipe', 'POST', { libelle: 'Équipe Données', portefeuille: 'data', personnes: 4 })
    expect(w.get('[role="status"]').text()).toContain('Équipe « Équipe Données » créée.')
    expect(lire.mock.calls.filter((c) => c[0] !== 'daily-rates')).toHaveLength(4) // équipes puis écart, relus après la création
    expect(lire).toHaveBeenCalledWith('daily-rates') // la fenêtre lit les TJM et le droit de saisie
  })

  it('la fenêtre nomme l\'équipe, met le portefeuille avant le nom et rappelle l\'origine du TJM hérité ; les transverses viennent en dernier', async () => {
    const w = await monter()
    const titres = w.findAll('.carte h2, .carte h3').map((h) => h.text())
    expect(titres.at(-2)).toContain('transverses')
    await w.get('button[aria-label="Modifier l\'équipe « Équipe Portail »"]').trigger('click')
    expect(document.body.textContent).toContain('Modifier l\'équipe Équipe Portail')
    const champs = [...document.querySelectorAll('#eq-portefeuille, #eq-libelle')].map((e) => e.id)
    expect(champs).toEqual(['eq-portefeuille', 'eq-libelle'])
    expect(document.body.querySelector('[data-testid="rappel-tjm"]')?.textContent).toContain('Équipe : Équipe Portail')
    expect(document.body.querySelector('[data-testid="herite-interne"]')?.textContent).toMatch(/hérité (du portefeuille|de la valeur globale)/)
  })

  it('modifier et désactiver : la commande porte le code et l\'état actif', async () => {
    const w = await monter()
    await w.get('button[aria-label="Modifier l\'équipe « Équipe Portail »"]').trigger('click')
    expect((w.get('#eq-libelle').element as HTMLInputElement).value).toBe('Équipe Portail')
    await w.get('#eq-personnes').setValue('6')
    await w.get('#eq-active').setValue(false)
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierEquipe', 'POST', { code: 'portail', libelle: 'Équipe Portail', portefeuille: 'digital', personnes: 6, internes: null, coutInternes: null, externes: null, coutExternes: null, debut: null, fin: null, active: false })
  })

  it('un nombre de personnes invalide est refusé avec le libellé du champ', async () => {
    const w = await monter()
    await w.get('button[aria-label="Modifier l\'équipe « Équipe Paiement »"]').trigger('click')
    await w.get('#eq-personnes').setValue('abc')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.text()).toContain('Nombre de personnes (ETP)')
  })

  it('textes non reconnus : texte et nombre de lots, « rattacher à… » envoie rattacherEquipe et dit combien de lots changent', async () => {
    const w = await monter()
    const bloc = w.get('[data-testid="non-reconnues"]')
    expect(bloc.text()).toContain('Facturation')
    await bloc.findAll('button').find((b) => b.text() === 'Rattacher à…')?.trigger('click')
    await w.get('#rattache-equipe').setValue('portail')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/rattacherEquipe', 'POST', { texte: 'Facturation', equipe: 'portail' })
    expect(w.get('[role="status"]').text()).toContain('« Facturation » rattaché : 2 lots mis à jour.')
  })

  it('la fenêtre de rattachement ne propose que des équipes actives', async () => {
    const w = await monter()
    await w.get('[data-testid="non-reconnues"]').findAll('button').find((b) => b.text() === 'Rattacher à…')?.trigger('click')
    const options = w.get('#rattache-equipe').findAll('option').map((o) => o.text())
    expect(options).toContain('Équipe Portail')
    expect(options).not.toContain('Ancienne équipe')
  })

  it('un lecteur lit sans pouvoir déclarer ni rattacher : aucun bouton d\'écriture', async () => {
    const w = await monter(equipesLecteur)
    expect(w.text()).toContain('Équipe Portail')
    expect(w.text()).toContain('Seul un architecte déclare ou modifie une équipe.')
    expect(w.findAll('button:not([role="radio"]):not([data-testid="exporter-slide-equipes"])')).toHaveLength(0)
    expect(w.find('[data-testid="exporter-slide-equipes"]').exists()).toBe(true)
  })

  it('la fenêtre d\'équipe en création : le nom est obligatoire', async () => {
    const w = mount(FenetreEquipe, { props: { portefeuilles: [{ code: 'data', libelle: 'Data' }] }, global: { plugins: [i18n] }, attachTo: document.body })
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.find('[role="alert"]').exists()).toBe(true)
  })
  it('enveloppe de coût et période : saisies et envoyées en euros ; un champ vidé part à null ; le coût trimestriel vient du serveur', async () => {
    const w = await monter()
    await w.get('button[aria-label="Nouvelle équipe"]').trigger('click')
    await w.get('#eq-libelle').setValue('Équipe Coût')
    await w.get('#eq-portefeuille').setValue('data')
    await w.get('#eq-personnes').setValue('3')
    await w.get('#eq-internes').setValue('2')
    await w.get('#eq-cout-internes').setValue('180000')
    await w.get('#eq-cout-externes').setValue('120500,4')
    await w.get('#eq-debut').setValue('2027-T1')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/creerEquipe', 'POST', { libelle: 'Équipe Coût', portefeuille: 'data', personnes: 3, internes: 2, coutInternes: 180_000, coutExternes: 120_500, debut: '2027-T1' })
  })

  it('le coût facial trimestriel de la fenêtre vient de l\'aperçu du serveur (rien n\'est calculé par le front)', async () => {
    vi.useFakeTimers()
    try {
      lire.mockImplementation(async (url: string) => (url.startsWith('equipes/apercu-cout') ? { coutTrimestriel: 12_345 } : equipesArchitecte))
      const w = mount(FenetreEquipe, { props: { portefeuilles: [{ code: 'data', libelle: 'Data' }] }, global: { plugins: [i18n] }, attachTo: document.body })
      await w.get('#eq-cout-internes').setValue('180000')
      await w.get('#eq-cout-externes').setValue('120000')
      vi.advanceTimersByTime(300)
      await flushPromises()
      expect(lire).toHaveBeenCalledWith('equipes/apercu-cout?coutInternes=180000&coutExternes=120000')
      expect(w.get('[data-testid="cout-trimestriel"]').text()).toContain('12')
      await w.get('#eq-cout-internes').setValue('')
      await w.get('#eq-cout-externes').setValue('')
      await flushPromises()
      expect(w.get('[data-testid="cout-trimestriel"]').classes()).toContain('vide')
    } finally {
      vi.useRealTimers()
    }
  })

  it('refuse un coût mal écrit sans rien envoyer', async () => {
    const w = await monter()
    await w.get('button[aria-label="Nouvelle équipe"]').trigger('click')
    await w.get('#eq-libelle').setValue('X')
    await w.get('#eq-cout-internes').setValue('beaucoup')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(ecrire).not.toHaveBeenCalled()
  })

  it('le « + » d\'un portefeuille ouvre la création sur ce portefeuille ; le signal et la période viennent du serveur', async () => {
    const ecart = { trimestre: '2027-T2', horsTrimestre: ['portail'], portefeuilles: [{ portefeuille: 'digital', libelle: 'Digital', coutTrimestriel: 0, coutTrimestre: 75_000, equipesSansCout: 0, capaciteTrimestre: 100_000, ecart: 25_000, statut: 'disponible' }] }
    lire.mockImplementation(async (chemin: string) => (chemin.startsWith('equipes/ecart') ? ecart : equipesArchitecte))
    const w = mount(OngletEquipes, { global: { plugins: [i18n], components: { Carte, Pill }, stubs: { Chargement: true, Erreur: true, EtatVide: true } }, attachTo: document.body })
    await flushPromises()
    expect(w.get('[data-testid="signal-digital"]').text().replace(/\s/g, ' ')).toContain('25 k€ disponibles')
    expect(w.text()).toContain('hors trimestre')
    await w.get('[data-testid="nouvelle-digital"]').trigger('click')
    expect((w.get('#eq-portefeuille').element as HTMLSelectElement).value).toBe('digital')
  })

})

describe('équipe de l\'initiative', () => {
  const choix = [
    { code: 'portail', libelle: 'Équipe Portail', portefeuille: 'digital', groupe: 'portefeuille' as const },
    { code: 'securite', libelle: 'Sécurité', portefeuille: null, groupe: 'transverse' as const },
  ]
  const monter = (props: object = {}) => mount(EquipeInitiative, { props: { equipe: null, choix, modifiable: true, occupe: false, ...props }, global: { plugins: [i18n] } })

  it('propose les équipes du portefeuille puis les transverses, groupées par le serveur ; émet le code choisi', async () => {
    const w = monter()
    expect(w.findAll('optgroup').map((g) => g.attributes('label'))).toEqual(['Équipes du portefeuille', 'Équipes transverses'])
    await w.get('select').setValue('portail')
    expect(w.emitted('definir')?.[0]).toEqual(['portail'])
  })
  it('« Aucune équipe » efface ; rien n\'est émis sans changement ; lecture seule : texte', async () => {
    const declaree = { genre: 'declaree' as const, code: 'portail', libelle: 'Équipe Portail', portefeuille: 'digital', active: true }
    const w = monter({ equipe: declaree })
    await w.get('select').setValue('portail')
    expect(w.emitted('definir')).toBeUndefined()
    await w.get('select').setValue('')
    expect(w.emitted('definir')?.[0]).toEqual([null])
    const lecture = monter({ equipe: declaree, modifiable: false })
    expect(lecture.find('select').exists()).toBe(false)
    expect(lecture.text()).toContain('Équipe Portail')
  })
  it('utilitaires : valeur de champ et texte d\'une équipe lue', () => {
    expect(valeurDeChamp(null)).toBe('')
    expect(valeurDeChamp({ genre: 'declaree', code: 'x', libelle: 'X', portefeuille: null, active: true })).toBe('x')
    expect(valeurDeChamp({ genre: 'non_reconnue', texte: 'Vieux' })).toBe('__texte__')
    expect(texteEquipe({ genre: 'non_reconnue', texte: 'Vieux' })).toBe('Vieux')
    expect(texteEquipe(undefined)).toBe('')
  })
})

describe('charge par équipe (Roadmap › Capacitaire)', () => {
  const cel = (charge: number, capacite: number | null, pourcentage: number | null, niveau: CelluleChargeApi['niveau']): CelluleChargeApi => ({ charge, capacite, pourcentage, niveau })
  const huit = (c: CelluleChargeApi): readonly CelluleChargeApi[] => Array.from({ length: 8 }, () => c)
  const trimestres = ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4']
  const capacitaire = {
    groupes: [
      { portefeuille: 'data', libelle: 'Data', capacite: 3, trimestres: huit(cel(1.2, 3, 40, 'orange')), equipes: [{ equipe: 'data', libelle: 'Équipe Data', portefeuille: 'data', personnes: 3, active: true, trimestres: [cel(1.2, 3, 40, 'orange'), cel(3.5, 3, 117, 'rouge'), ...Array.from({ length: 6 }, () => cel(0, 3, 0, null))] }] },
      { portefeuille: null, libelle: null, capacite: 1, trimestres: huit(cel(0, 1, 0, null)), equipes: [{ equipe: 'securite', libelle: 'Sécurité', portefeuille: null, personnes: 1, active: true, trimestres: huit(cel(0.5, 1, 50, 'normal')) }] },
    ],
    sansEquipe: huit(cel(1, null, null, null)),
    nonReconnues: [{ texte: 'Facturation', trimestres: huit(cel(1, null, null, null)) }],
  }
  const monter = (c: Pick<CapacitaireApi, 'groupes' | 'sansEquipe' | 'nonReconnues'> = capacitaire) => mount(ChargeEquipes, { props: { capacitaire: c, trimestres, libelleTrimestre: (q: string) => q }, global: { plugins: [i18n] } })

  it('charge / capacité (ETP) et taux ; le niveau servi colore la cellule et se dit en texte', () => {
    const w = monter()
    const ligne = w.findAll('tbody tr').find((tr) => tr.text().includes('Équipe Data'))
    const cellules = ligne?.findAll('.cellule') ?? []
    expect(cellules[0]?.text()).toContain('1,2 / 3')
    expect(cellules[0]?.text()).toContain('40 %')
    expect(cellules[0]?.attributes('data-niveau')).toBe('orange')
    expect(cellules[0]?.text()).toContain('sous-occupation')
    expect(cellules[1]?.attributes('data-niveau')).toBe('rouge')
    expect(cellules[1]?.text()).toContain('surcharge')
    expect(cellules[2]?.text()).toBe('·')
    const securite = w.findAll('tbody tr').find((tr) => tr.text().includes('Sécurité'))
    expect(securite?.find('.cellule')?.attributes('data-niveau')).toBe('normal')
  })
  it('une rangée par portefeuille avec sa capacité, les transverses, « sans équipe » et le texte non reconnu', () => {
    const t = monter().text()
    expect(t).toContain('Data : capacité 3 ETP')
    expect(t).toContain('Équipes transverses')
    expect(t).toContain('Sans équipe')
    expect(t).toContain('Équipe non reconnue : Facturation')
  })
  it('une notice discrète (bouton « i » et infobulle) explique la case, le taux et les couleurs ; plus de phrase longue sous le titre', async () => {
    vi.stubGlobal('useExtensions', () => ({ actives: computed(() => ['capacite']), charger: async () => undefined, active: () => true }))
    const w = mount(RoadmapCapacitaire, { props: { capacitaire: { etp: null, ...capacitaire }, trimestres, libellePortefeuille: (c: string) => c, libelleTrimestre: (q: string) => q }, global: { plugins: [i18n] } })
    const bouton = w.get('[data-testid="notice-charge"]')
    expect(bouton.element.tagName).toBe('BUTTON')
    expect(w.find('[role="tooltip"]').exists()).toBe(false)
    await bouton.trigger('focusin')
    const bulle = w.get('[role="tooltip"]').text()
    expect(bulle).toContain('charge du trimestre en ETP / capacité de l\'équipe')
    expect(bulle).toContain('Orange : équipe sous-occupée (moins de 50 %)')
    expect(bulle).toContain('Rouge : surcharge (plus de 100 %)')
    expect(bulle).toContain('Charge estimée : 50 jours par personne et par trimestre ; un lot sans estimation compte pour 1 personne.')
    await bouton.trigger('keydown.esc')
    expect(w.find('[role="tooltip"]').exists()).toBe(false)
    expect(w.find('.aide').exists()).toBe(false)
  })
  it('sans l\'extension Capacité, la notice dit seulement que chaque lot en cours compte pour 1 personne', async () => {
    vi.stubGlobal('useExtensions', () => ({ actives: computed(() => []), charger: async () => undefined, active: () => false }))
    const w = mount(RoadmapCapacitaire, { props: { capacitaire: { etp: null, ...capacitaire }, trimestres, libellePortefeuille: (c: string) => c, libelleTrimestre: (q: string) => q }, global: { plugins: [i18n] } })
    await w.get('[data-testid="notice-charge"]').trigger('focusin')
    const bulle = w.get('[role="tooltip"]').text()
    expect(bulle).toContain('Charge estimée : chaque lot en cours compte pour 1 personne.')
    expect(bulle).not.toContain('50 jours')
  })
  it('sans équipe déclarée ni charge : message d\'état vide', () => {
    const w = monter({ groupes: [{ portefeuille: 'data', libelle: 'Data', capacite: 0, trimestres: huit(cel(0, 0, null, null)), equipes: [] }], sansEquipe: null, nonReconnues: [] })
    expect(w.text()).toContain('Aucune équipe déclarée')
  })
})
