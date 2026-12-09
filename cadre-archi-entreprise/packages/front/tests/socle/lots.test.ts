import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, onMounted, ref, watch } from 'vue'
import DatesLot from '~/components/fiches/DatesLot.vue'
import DemarrageLots from '~/components/fiches/DemarrageLots.vue'
import FormulaireLot from '~/components/fiches/FormulaireLot.vue'
import FriseLots from '~/components/fiches/FriseLots.vue'
import OngletLots from '~/components/fiches/OngletLots.vue'
import Carte from '~/components/socle/Carte.vue'
import InterrupteurNiveau from '~/components/socle/InterrupteurNiveau.vue'
import ListeLots from '~/components/socle/ListeLots.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import { couleurEtat, couleurStatutLot, dependances, pourcentage, touches, type LotsInitiativeApi } from '~/utils/lots'
import { couleurNiveauAlerte } from '~/utils/statuts'

const i18n = creerI18n()
const lot = (n: number, statut: string, surcharge: object = {}) => ({
  id: `INI-001-L${String(n)}`, titre: `Lot ${String(n)}`, statut, livrables: null, dureeTrimestres: null, liens: [], statutsAtteignables: statut === 'a_planifier' ? ['planifie', 'abandonne'] : statut === 'en_cours' ? ['livre', 'abandonne'] : [],
  supprimable: statut === 'a_planifier' || statut === 'abandonne', alertes: [], periode: null, ...surcharge,
})
const donnees = (surcharge: Partial<LotsInitiativeApi> = {}): LotsInitiativeApi => ({
  initiative: 'INI-001', etape: 'en_instruction', modifiable: true, demarrage: null, dureeTrimestres: null, minimum: 3, reste: 0,
  lots: [lot(1, 'livre'), lot(2, 'en_cours', { liens: [{ type: 'depend_de', cible: 'INI-041-L1', nature: 'fin_debut', criticite: 'bloquante', justification: null, livrableAttendu: null }, { type: 'touche', cible: 'APP-003', nature: 'modifie' }] }), lot(3, 'a_planifier')],
  consolidation: {
    lots: [], implicite: false, periode: null, avancement: { livres: 1, total: 3 }, etat: 'en_cours', alerte: null,
  },
  ...surcharge,
})

describe('utilitaires des lots', () => {
  it('couleurs : statut de lot, état d\'exécution, alerte ; inconnu = neutre', () => {
    expect(couleurStatutLot('livre')).toBe('conforme')
    expect(couleurStatutLot('inconnu')).toBe('brouillon')
    expect(couleurEtat('livree')).toBe('conforme')
    expect(couleurEtat('en_cours')).toBe('attente')
    expect(couleurNiveauAlerte('rouge')).toBe('ecart')
    expect(couleurNiveauAlerte('orange')).toBe('attente')
  })
  it('pourcentage d\'avancement : 0 sans lot à livrer', () => {
    expect(pourcentage({ livres: 1, total: 4 })).toBe(25)
    expect(pourcentage({ livres: 0, total: 0 })).toBe(0)
  })
  it('sépare dépendances et applications touchées', () => {
    const l = donnees().lots[1]
    expect(l && dependances(l).map((d) => d.cible)).toEqual(['INI-041-L1'])
    expect(l && touches(l).map((d) => d.cible)).toEqual(['APP-003'])
  })
})

describe('InterrupteurNiveau', () => {
  it('deux choix radio ; clic et flèches changent le niveau', async () => {
    const w = mount(InterrupteurNiveau, { props: { modelValue: 'initiatives' }, global: { plugins: [i18n] } })
    const radios = w.findAll('[role="radio"]')
    expect(radios.map((r) => r.text())).toEqual(['Initiatives', 'Lots'])
    expect(radios.map((r) => r.attributes('aria-checked'))).toEqual(['true', 'false'])
    await radios[1]?.trigger('click')
    expect(w.emitted('update:modelValue')?.[0]).toEqual(['lots'])
    await radios[0]?.trigger('keydown', { key: 'ArrowRight' })
    expect(w.emitted('update:modelValue')?.[1]).toEqual(['lots'])
    await radios[0]?.trigger('keydown', { key: 'ArrowLeft' })
    expect(w.emitted('update:modelValue')?.[2]).toEqual(['lots'])
    expect(w.find('[role="radiogroup"]').attributes('aria-label')).toBe('Niveau d\'affichage')
  })
})

describe('OngletLots', () => {
  const lire = vi.fn()
  const ecrire = vi.fn(async () => ({}))
  beforeEach(() => {
    lire.mockReset()
    ecrire.mockClear()
    lire.mockResolvedValue(donnees())
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    for (const [n, f] of Object.entries({ computed, onMounted, watch, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const monter = () => mount(OngletLots, { props: { id: 'INI-001' }, global: { plugins: [i18n], components: { Carte, Pill }, stubs: { IdLink: { props: ['id'], template: '<a class="id">{{ id }}</a>' }, Chargement: true, Erreur: true, ReferenceRecherche: true } } })

  it('affiche la consolidation calculée : étape, état, avancement, période vide, alerte', async () => {
    const w = monter()
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('objets/INI-001/lots')
    const texte = w.text()
    expect(texte).toContain('Étape de l\'initiative')
    expect(texte).toContain('État d\'exécution')
    expect(texte).toContain('En cours')
    expect(texte).toContain('1 sur 3 lots livrés')
    expect(texte).toContain('Aucune période')
    expect(texte).toContain('Aucune alerte')
    expect(w.find('progress').attributes('value')).toBe('1')
  })
  it('une carte par lot avec son statut, ses dépendances et la colonne « requis par »', async () => {
    lire.mockImplementation(async (chemin: string) => (chemin.endsWith('/dependances')
      ? { initiative: 'INI-001', modifiable: true, noeuds: [{ noeud: 'INI-001-L2', genre: 'lot', titre: 'Lot 2', statut: 'en_cours', dependDe: [], requisPar: [{ source: 'INI-050-L1' }] }] }
      : donnees()))
    const w = monter()
    await flushPromises()
    const cartes = w.findAll('li.carte')
    expect(cartes).toHaveLength(3)
    expect(cartes[1]?.text()).toContain('Lot 2')
    expect(cartes[1]?.text()).toContain('Dépend de')
    expect(cartes[1]?.text()).toContain('INI-041-L1')
    expect(cartes[1]?.text()).toContain('Bloquante')
    expect(cartes[1]?.text()).toContain('Requis par')
    expect(cartes[1]?.text()).toContain('INI-050-L1')
  })
  it('livrables : cinq visibles, « + N autres » ouvre la liste complète', async () => {
    lire.mockResolvedValue(donnees({ lots: [lot(1, 'a_planifier', { livrables: 'A\nB\nC\nD\nE\nF\nG' })] }))
    const w = monter()
    await flushPromises()
    expect(w.findAll('li.carte .livrables li')).toHaveLength(5)
    const autres = w.findAll('button').find((b) => b.text() === '+ 2 autres')
    await autres?.trigger('click')
    expect(w.find('dialog').text()).toContain('G')
  })
  it('alertes : avertissement cliquable qui ouvre le détail', async () => {
    lire.mockResolvedValue(donnees({ lots: [lot(1, 'en_cours', { alertes: ['lot_en_cours_avant_porte_b'], alertesDependances: [{ code: 'prerequis_non_tenu', niveau: 'rouge', cible: 'INI-006-L1', classeePar: null }] })] }))
    const w = monter()
    await flushPromises()
    const bouton = w.find('li.carte .alerte')
    expect(bouton.exists()).toBe(true)
    await bouton.trigger('click')
    const dialogue = w.find('dialog').text()
    expect(dialogue).toContain('En cours avant la porte B')
    expect(dialogue).toContain('Prérequis non tenu')
    expect(dialogue).toContain('INI-006-L1')
  })
  it('« + » d\'une carte : ajoute une dépendance directement, sans passer par la modification', async () => {
    const w = monter()
    await flushPromises()
    await w.findAll('li.carte')[1]?.find('button.plus').trigger('click')
    expect(w.text()).toContain('Dépend de · INI-001-L2')
    expect(w.find('form.rapide').exists()).toBe(true)
  })
  it('affiche la période consolidée et celle de chaque lot quand leurs lots sont datés', async () => {
    lire.mockResolvedValue(donnees({
      lots: [lot(1, 'planifie', { periode: { debut: '2027-T3', fin: '2027-T4' } })],
      consolidation: { lots: [], implicite: false, periode: { debut: '2027-T3', fin: '2027-T4' }, avancement: { livres: 0, total: 1 }, etat: 'non_demarree', alerte: 'rouge' },
    }))
    const w = monter()
    await flushPromises()
    expect(w.text()).toContain('2027-T3 → 2027-T4')
    expect(w.text()).toContain('Alerte rouge')
    expect(w.text()).toContain('Non démarrée')
  })
  it('lot implicite : message et aucune carte', async () => {
    lire.mockResolvedValue(donnees({ lots: [], consolidation: { lots: [], implicite: true, periode: null, avancement: { livres: 0, total: 1 }, etat: 'non_demarree', alerte: null } }))
    const w = monter()
    await flushPromises()
    expect(w.text()).toMatch(/lot implicite/i)
    expect(w.find('li.carte').exists()).toBe(false)
    expect(w.text()).toContain('transforme')
  })
  it('ne propose ni ajout, ni modification, ni suppression en lecture seule', async () => {
    lire.mockResolvedValue(donnees({ modifiable: false }))
    const w = monter()
    await flushPromises()
    expect(w.find('button.plus').exists()).toBe(false)
    expect(w.findAll('li.carte .geste')).toHaveLength(0)
    expect(w.findAll('li.carte button.plus')).toHaveLength(0)
  })
  it('fait avancer un lot par sa pastille (seuls les statuts atteignables) et relit', async () => {
    const w = monter()
    await flushPromises()
    const declencheur = w.findAll('li.carte')[2]?.find('header button:not(.geste)')
    await declencheur?.trigger('click')
    const choix = w.findAll('[role="menuitem"], [role="option"], li button').filter((b) => b.text() === 'Planifié')
    expect(choix.length).toBeGreaterThan(0)
    await choix[0]?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/changerStatutLot', 'POST', { lot: 'INI-001-L3', vers: 'planifie' })
    expect(lire).toHaveBeenCalledTimes(4)
  })
  it('affiche l\'erreur du serveur sans perdre les cartes (transition refusée)', async () => {
    ecrire.mockRejectedValueOnce({ data: { erreur: { code: 'transition_lot_interdite' } }, statusCode: 422 })
    const w = monter()
    await flushPromises()
    const declencheur = w.findAll('li.carte')[2]?.find('header button:not(.geste)')
    await declencheur?.trigger('click')
    await w.findAll('[role="menuitem"], [role="option"], li button').find((b) => b.text() === 'Planifié')?.trigger('click')
    await flushPromises()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.findAll('li.carte')).toHaveLength(3)
  })
  it('supprime un lot après confirmation seulement', async () => {
    const confirm = vi.fn(() => false)
    vi.stubGlobal('confirm', confirm)
    const w = monter()
    await flushPromises()
    const supprimer = w.findAll('li.carte')[2]?.find('button.geste[title="Supprimer"]')
    await supprimer?.trigger('click')
    expect(ecrire).not.toHaveBeenCalled()
    confirm.mockReturnValue(true)
    await supprimer?.trigger('click')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/supprimerLot', 'POST', { lot: 'INI-001-L3' })
  })
  it('n\'affiche aucune notion de charge ni de squad (extension Capacité inactive)', async () => {
    const w = monter()
    await flushPromises()
    expect(w.text()).not.toMatch(/charge|squad|jh|capacité/i)
  })
})

describe('FormulaireLot', () => {
  const lire = vi.fn(async () => [{ id: 'INI-041-L1', titre: 'Socle ERP' }, { id: 'INI-001-L2', titre: 'Lui-même' }])
  const ecrire = vi.fn(async () => ({}))
  beforeEach(() => {
    ecrire.mockClear()
    vi.stubGlobal('useApi', () => ({ lire, ecrire }))
    for (const [n, f] of Object.entries({ computed, ref, watch })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  const Recherche = { props: ['modelValue', 'id', 'types'], emits: ['update:modelValue'], template: '<input :id="id" class="recherche" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)">' }
  const monter = (props: object) => mount(FormulaireLot, { props: { initiative: 'INI-001', ...props }, global: { plugins: [i18n], stubs: { ReferenceRecherche: Recherche } } })

  it('crée un lot : titre obligatoire, rien n\'est envoyé sans titre', async () => {
    const w = monter({})
    await w.find('form').trigger('submit')
    expect(ecrire).not.toHaveBeenCalled()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    await w.find('input[type="text"]').setValue('Souscription')
    await w.find('textarea').setValue('Parcours')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/ajouterLot', 'POST', { initiative: 'INI-001', titre: 'Souscription', livrables: 'Parcours', dureeTrimestres: null, liens: [], demarrage: null })
    expect(w.emitted('fait')).toHaveLength(1)
  })
  it('ajoute une dépendance vers un lot d\'une autre initiative (le lot lui-même n\'est pas proposé)', async () => {
    const w = monter({ lot: { id: 'INI-001-L2', titre: 'Lui-même', statut: 'a_planifier', livrables: null, dureeTrimestres: null, liens: [], statutsAtteignables: [], supprimable: true, alertes: [], periode: null } })
    await w.find('input.recherche').setValue('INI-041')
    await flushPromises()
    expect(lire).toHaveBeenCalledWith('lots?initiative=INI-041')
    const selecteur = w.findAll('select').find((x) => x.text().includes('INI-041-L1'))
    const options = selecteur?.findAll('option').map((o) => o.text()) ?? []
    expect(options.some((o) => o.includes('INI-041-L1'))).toBe(true)
    expect(options.some((o) => o.includes('INI-001-L2'))).toBe(false)
    await selecteur?.setValue('INI-041-L1')
    await w.findAll('button').find((b) => b.text() === 'Ajouter')?.trigger('click')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(ecrire).toHaveBeenCalledWith('commandes/modifierLot', 'POST', expect.objectContaining({
      lot: 'INI-001-L2', liens: [{ type: 'depend_de', cible: 'INI-041-L1', nature: 'fin_debut', criticite: 'bloquante', justification: null, livrableAttendu: null }],
    }))
  })
  it('affiche le refus du serveur sans fermer le formulaire', async () => {
    ecrire.mockRejectedValueOnce({ data: { erreur: { code: 'objet_introuvable' } }, statusCode: 404 })
    const w = monter({})
    await w.find('input[type="text"]').setValue('X')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.find('[role="alert"]').text()).toContain('n\'existe pas')
    expect(w.emitted('fait')).toBeUndefined()
  })
})

describe('datation des lots (UX-E12-L2)', () => {
  const lotDate = (surcharge: object = {}) => lot(2, 'a_planifier', { demarrage: null, equipe: null, suiteDe: null, periode: { debut: '2027-T2', fin: '2027-T3' }, dureeTrimestres: 2, ...surcharge }) as never
  const trimestres = ['2027-T1', '2027-T2', '2027-T3']
  const monterDates = (props: object = {}) => mount(DatesLot, { props: { lot: lotDate(), modifiable: true, occupe: false, trimestres, choix: [{ code: 'front', libelle: 'Équipe Front', portefeuille: 'digital', groupe: 'portefeuille' }, { code: 'securite', libelle: 'Sécurité', portefeuille: null, groupe: 'transverse' }], equipeInitiative: { genre: 'declaree', code: 'back', libelle: 'Équipe Back', portefeuille: 'digital', active: true }, demarrageInitiative: '2027-T1', reste: 0, dureeInitiative: 3, ...props }, global: { plugins: [i18n] } })

  it('émet le trimestre choisi, ou null pour « à la suite », seulement s\'il change', async () => {
    const w = monterDates()
    await w.findAll('select')[0]?.setValue('2027-T3')
    expect(w.emitted('modifier')?.[0]).toEqual([{ demarrage: '2027-T3' }])
    const daté = monterDates({ lot: lotDate({ demarrage: '2027-T2' }) })
    await daté.findAll('select')[0]?.setValue('')
    expect(daté.emitted('modifier')?.[0]).toEqual([{ demarrage: null }])
    const inchange = monterDates({ lot: lotDate({ demarrage: '2027-T2' }) })
    await inchange.findAll('select')[0]?.setValue('2027-T2')
    expect(inchange.emitted('modifier')).toBeUndefined()
  })
  it('équipe : liste groupée par le serveur, « équipe de l\'initiative » par défaut, envoyée seulement si elle change', async () => {
    const w = monterDates()
    const equipe = w.findAll('select')[1]
    expect(equipe?.findAll('optgroup').map((g) => g.attributes('label'))).toEqual(['Équipes du portefeuille', 'Équipes transverses'])
    expect(equipe?.findAll('option').map((o) => o.text())).toEqual(['Équipe de l\'initiative (Équipe Back)', 'Équipe Front', 'Sécurité'])
    await equipe?.setValue('securite')
    expect(w.emitted('modifier')?.[0]).toEqual([{ equipe: 'securite' }])
    const propre = monterDates({ lot: lotDate({ equipe: 'front', equipePropre: { genre: 'declaree', code: 'front', libelle: 'Équipe Front', portefeuille: 'digital', active: true } }) })
    await propre.findAll('select')[1]?.setValue('')
    expect(propre.emitted('modifier')?.[0]).toEqual([{ equipe: null }])
    const inchange = monterDates({ lot: lotDate({ equipe: 'front', equipePropre: { genre: 'declaree', code: 'front', libelle: 'Équipe Front', portefeuille: 'digital', active: true } }) })
    await inchange.findAll('select')[1]?.setValue('front')
    expect(inchange.emitted('modifier')).toBeUndefined()
  })
  it('un ancien texte non reconnu : badge, choix conservé, rien d\'envoyé tant qu\'on n\'en change pas', async () => {
    const w = monterDates({ lot: lotDate({ equipe: 'Facturation', equipePropre: { genre: 'non_reconnue', texte: 'Facturation' } }) })
    expect(w.text()).toContain('Équipe non reconnue')
    expect(w.text()).toContain('Facturation')
    const equipe = w.findAll('select')[1]
    expect((equipe?.element as HTMLSelectElement).value).toBe('__texte__')
    await equipe?.trigger('change')
    expect(w.emitted('modifier')).toBeUndefined()
    await equipe?.setValue('front')
    expect(w.emitted('modifier')?.[0]).toEqual([{ equipe: 'front' }])
  })
  it('durée sur place : l\'avertissement de croissance précède l\'envoi, refus = rien d\'envoyé', async () => {
    const confirmer = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true)
    vi.stubGlobal('confirm', confirmer)
    window.confirm = confirmer
    const w = monterDates()
    const duree = w.findAll('select')[2]
    await duree?.setValue('4')
    expect(confirmer).toHaveBeenCalledOnce()
    expect(w.emitted('modifier')).toBeUndefined()
    await duree?.setValue('4')
    expect(w.emitted('modifier')?.[0]).toEqual([{ dureeTrimestres: 4 }])
    vi.unstubAllGlobals()
  })
  it('aide « à la suite de » servie par le serveur, et alerte non bloquante avant le démarrage', () => {
    expect(monterDates({ lot: lotDate({ suiteDe: 'INI-004-L1' }) }).text()).toContain('INI-004-L1')
    expect(monterDates().text()).toContain('Au démarrage de l\'initiative')
    const w = monterDates({ lot: lotDate({ demarrage: '2026-T4', alertes: ['lot_avant_demarrage'] }) })
    expect(w.find('[role="status"]').text()).toContain('Avant le démarrage de l\'initiative')
    expect(w.find('[role="status"]').text()).toContain('Vous pouvez enregistrer')
  })
  it('hors modifiable : valeurs en texte, aucun champ', () => {
    const w = monterDates({ modifiable: false })
    expect(w.find('select').exists()).toBe(false)
    expect(w.find('input').exists()).toBe(false)
  })
  it('démarrage de l\'initiative : « à dater » émet null ; hors modifiable, texte seul', async () => {
    const w = mount(DemarrageLots, { props: { demarrage: '2027-T1', modifiable: true, occupe: false, trimestres }, global: { plugins: [i18n], stubs: { BoutonPlus: { template: '<button class="plus" @click="$emit(\'click\')" />' } } } })
    await w.find('select').setValue('')
    expect(w.emitted('definir')?.[0]).toEqual([null])
    const lecture = mount(DemarrageLots, { props: { demarrage: null, modifiable: false, occupe: false, trimestres }, global: { plugins: [i18n] } })
    expect(lecture.find('select').exists()).toBe(false)
    expect(lecture.text()).toContain('À dater')
  })
  it('frise : fenêtre ancrée sur le plus ancien lot placé, lot hors fenêtre signalé (INI-004, lots 2027 puis 2028-T2)', () => {
    const w = mount(FriseLots, { props: { lots: [lotDate({ id: 'INI-004-L1', periode: { debut: '2027-T1', fin: '2027-T2' } }), lotDate({ id: 'INI-004-L2', periode: { debut: '2028-T2', fin: '2028-T2' } }), lotDate({ id: 'INI-004-L3', periode: { debut: '2029-T3', fin: '2029-T3' } })] as never }, global: { plugins: [i18n] } })
    expect(w.findAll('[role="img"]')).toHaveLength(2)
    expect(w.text()).toContain('INI-004-L3 : hors de la fenêtre')
  })
  it('frise : les lots à leur période servie, un lot sans période est « à dater »', () => {
    const w = mount(FriseLots, { props: { lots: [lotDate(), lot(3, 'a_planifier')] as never }, global: { plugins: [i18n] } })
    expect(w.findAll('[role="img"]')).toHaveLength(1)
    expect(w.text()).toContain('INI-001-L3 : à dater')
  })
})

describe('ListeLots', () => {
  beforeEach(() => {
    vi.stubGlobal('useApi', () => ({ lire: async () => [{ id: 'INI-001-L1', parent: 'INI-001', titre: 'Commande en ligne', statut: 'planifie' }] }))
    for (const [n, f] of Object.entries({ onMounted, ref })) vi.stubGlobal(n, f)
  })
  afterEach(() => { vi.unstubAllGlobals() })
  it('liste les lots avec leur initiative et leur statut traduit', async () => {
    const w = mount(ListeLots, { global: { plugins: [i18n], components: { Carte, Pill }, stubs: { IdLink: { props: ['id'], template: '<a>{{ id }}</a>' }, Chargement: true, Erreur: true } } })
    await flushPromises()
    expect(w.findAll('tbody tr')).toHaveLength(1)
    expect(w.text()).toContain('Commande en ligne')
    expect(w.text()).toContain('Planifié')
  })
})
