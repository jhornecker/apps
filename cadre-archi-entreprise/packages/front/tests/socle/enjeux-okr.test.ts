import { raisonAMesurer } from '~/utils/enjeux-okr'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import ArbreEnjeux from '~/components/enjeux/ArbreEnjeux.vue'
import FenetreEnjeu from '~/components/enjeux/FenetreEnjeu.vue'
import DialogueResultatCle from '~/components/enjeux/DialogueResultatCle.vue'
import GestesEnjeu from '~/components/enjeux/GestesEnjeu.vue'
import { api, ecrire, global, preparer } from './l5-commun'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import { etatDepuisValeur, formaterValeur, largeurProgression, nbAValider, nbOperationnels, valeurActuelle, type ArbreEnjeuxApi, type ResultatCleApi } from '~/utils/enjeux-okr'

enableAutoUnmount(afterEach)
const i18n = creerI18n()
const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
const kr = (surcharge: Partial<ResultatCleApi>): ResultatCleApi => ({
  id: 'KR-1', code: 'KR-1', libelle: 'Résultat', mode: 'saisi', unite: 'pourcentage', depart: 0, actuel: 40, cible: 100, echeance: null, calcul: null, progression: 40, misAJourLe: null, statut: 'actif', depreciation: null, alertes: [], ...surcharge,
})
const arbre = (): ArbreEnjeuxApi => ({
  maxStrategiques: 4,
  strategiques: [
    { code: 'S1', id: 'ENJ-01', titre: 'Leadership prix', porteur: 'DG', horizon: 2027, statut: 'valide', operationnels: [
      { code: 'O1.1', id: 'ENJ-11', titre: 'Réduire le coût du SI', porteur: 'l.petit', horizon: 2027, statut: 'valide', nbGaps: 2, alertes: [], resultatsClesDeprecies: [], resultatsCles: [kr({ libelle: 'Coût du SI par magasin', actuel: -6, cible: -15 })] },
      { code: 'O1.2', id: 'ENJ-12', titre: 'Mutualiser', porteur: null, horizon: null, statut: 'propose', nbGaps: 0, alertes: ['sans_gap'], resultatsClesDeprecies: [], resultatsCles: [
        kr({ id: 'KR-1', libelle: 'Socle groupe', mode: 'calcule', calcul: { code: 'part_applications_etiquette', etiquette: 'socle' }, actuel: 52 }), kr({ id: 'KR-2', libelle: 'Plan de reprise', mode: 'jalon', unite: 'nombre', actuel: 0, cible: 1, progression: 0 })] },
    ] },
    { code: 'S2', id: 'ENJ-02', titre: 'Omnicanal', porteur: 'DEM', horizon: 2028, statut: 'valide', operationnels: [] },
  ],
  nonRattaches: [],
  deprecies: [],
  plafondAtteint: false,
})
const monter = (peutAjouter: boolean) => mount(ArbreEnjeux, { props: { arbre: arbre(), peutAjouter }, global: { plugins: [i18n], components: { Pill }, stubs } })

describe('utilitaires des enjeux en OKR', () => {
  it('compte les opérationnels et ceux à valider', () => {
    expect(nbOperationnels(arbre())).toBe(2)
    expect(nbAValider(arbre())).toBe(1)
  })
  it('la progression est bornée à 0–100', () => {
    expect([largeurProgression(-5), largeurProgression(42.4), largeurProgression(180)]).toEqual([0, 42, 100])
  })
  it('formate les valeurs numériques avec leur unité, un jalon en étapes', () => {
    const nbsp = String.fromCharCode(160)
    expect(formaterValeur(91, 'pourcentage')).toBe(`91${nbsp}%`)
    expect(formaterValeur(95, 'minutes')).toBe(`95${nbsp}min`)
    expect(valeurActuelle({ mode: 'jalon', unite: 'nombre', actuel: 1, cible: 3 })).toBe(`1${nbsp}/${nbsp}3`)
    expect(valeurActuelle({ mode: 'saisi', unite: 'pourcentage', actuel: null, cible: 3 })).toBeNull()
    expect(etatDepuisValeur('Précision du stock magasin', '91 %')).toBe('Précision du stock magasin : 91 %')
  })
})

describe('carte des enjeux', () => {
  it('une colonne par enjeu stratégique, une tuile par opérationnel avec une barre par résultat clé, le statut et le nombre d\'écarts', () => {
    const w = monter(true)
    expect(w.findAll('section.strat')).toHaveLength(2)
    expect(w.findAll('[data-operationnel]').map((o) => o.attributes('data-operationnel'))).toEqual(['O1.1', 'O1.2'])
    expect(w.find('[data-operationnel="O1.1"]').text()).toContain('2 écarts')
    expect(w.find('[data-operationnel="O1.2"]').text()).toContain('Sans écart')
    expect(w.find('[data-operationnel="O1.2"]').findAll('[role="progressbar"]')).toHaveLength(2)
  })
  it('la barre de progression annonce sa valeur, ou « à mesurer » sans valeur (jamais 0 % par défaut), sans doublon lu', () => {
    const donnees = arbre()
    const op = donnees.strategiques[0]?.operationnels[0]
    if (op === undefined) throw new Error('attendu')
    op.resultatsCles = [kr({ progression: 40 }), kr({ id: 'KR-2', actuel: null, progression: null })]
    const w = mount(ArbreEnjeux, { props: { arbre: donnees, peutAjouter: false }, global: { plugins: [i18n], components: { Pill }, stubs } })
    const [mesure, aMesurer] = w.find('[data-operationnel="O1.1"]').findAll('[role="progressbar"]')
    expect(mesure?.attributes('aria-valuenow')).toBe('40')
    expect(mesure?.attributes('aria-valuetext')).toBeUndefined()
    expect(aMesurer?.attributes('aria-valuenow')).toBeUndefined()
    expect(aMesurer?.attributes('aria-valuetext')).toBe('À mesurer')
    expect(aMesurer?.find('progress').attributes('aria-hidden')).toBe('true')
  })
  it('le bloc d\'une colonne se replie et se déplie, l\'état est annoncé', async () => {
    const w = monter(false)
    const bouton = w.find('[data-strategique="S1"] .chevron')
    expect(bouton.attributes('aria-expanded')).toBe('true')
    await bouton.trigger('click')
    expect(bouton.attributes('aria-expanded')).toBe('false')
    expect(w.find('#ops-S1').attributes('style')).toContain('display: none')
  })
  it('« + Enjeu opérationnel » n\'apparaît que pour qui peut ajouter ; il ajoute sous son enjeu stratégique', async () => {
    expect(monter(false).findAll('.ajout')).toHaveLength(0)
    const w = monter(true)
    await w.find('[data-strategique="S2"] .ajout').trigger('click')
    expect((w.emitted('operationnel')?.[0]?.[0] as { code: string }).code).toBe('S2')
  })
  it('un clic sur une tuile demande l\'ouverture du détail de cet enjeu', async () => {
    const w = monter(false)
    await w.find('[data-operationnel="O1.2"] .ouvrir').trigger('click')
    expect((w.emitted('ouvrir')?.[0]?.[0] as { id: string }).id).toBe('ENJ-12')
  })
})

describe('détail d\'un enjeu opérationnel', () => {
  afterEach(() => vi.unstubAllGlobals())
  const monterDetail = (peutAjouter: boolean) => {
    preparer()
    const a = arbre()
    const s = a.strategiques[0]
    const e = s?.operationnels[0]
    if (s === undefined || e === undefined) throw new Error('attendu')
    return mount(FenetreEnjeu, { props: { arbre: a, strategique: s, enjeu: e, peutAjouter }, global: global() })
  }
  it('« + » à côté de « Résultats clés » crée un résultat clé, le stylo modifie le sien, « rattacher » annonce l\'enjeu', async () => {
    const w = monterDetail(true)
    await w.find('.bloc-titre .plus').trigger('click')
    expect((w.emitted('resultat')?.[0]?.[0] as { enjeu: { id: string } })).toMatchObject({ enjeu: { id: 'ENJ-11' } })
    expect((w.emitted('resultat')?.[0]?.[0] as { resultat?: unknown }).resultat).toBeUndefined()
    await w.find('.stylo').trigger('click')
    expect((w.emitted('resultat')?.[1]?.[0] as { resultat: { id: string } }).resultat.id).toBe('KR-1')
    await w.find('.rattacher').trigger('click')
    expect((w.emitted('rattacher')?.[0]?.[0] as { id: string }).id).toBe('ENJ-11')
  })
  it('sans droit d\'ajout, ni « + », ni stylo, ni « Rattacher un écart »', () => {
    const w = monterDetail(false)
    expect(w.findAll('.plus')).toHaveLength(0)
    expect(w.findAll('.stylo')).toHaveLength(0)
    expect(w.findAll('.rattacher')).toHaveLength(0)
    expect(w.text()).toContain('Coût du SI par magasin')
  })
})

describe('dialogue du résultat clé', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('une valeur non numérique bloque l’envoi (jamais changée en vide à l’envoi) ; des nombres valides partent en nombres', async () => {
    preparer()
    const op = arbre().strategiques[0]?.operationnels[0]
    if (op === undefined) throw new Error('attendu')
    const w = mount(DialogueResultatCle, { props: { cible: { enjeu: op } }, global: global() })
    const [libelle, depart, actuel, cible] = w.findAll('input')
    await libelle?.setValue('Précision')
    await depart?.setValue('85')
    await actuel?.setValue('abc')
    await cible?.setValue('97')
    const bouton = w.find('button[type="submit"]')
    expect(bouton.attributes('disabled')).toBeDefined()
    await actuel?.setValue('91,5')
    expect(bouton.attributes('disabled')).toBeUndefined()
    await w.find('form').trigger('submit')
    expect(ecrire).toHaveBeenCalledWith('commandes/ajouterResultatCle', 'POST', expect.objectContaining({ enjeu: 'ENJ-11', depart: 85, actuel: 91.5, cible: 97 }))
  })
})

describe('UX-E42 : déprécier, jamais supprimer un enjeu lié', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('le code d\'une tuile (O1.1) et celui d\'un stratégique (S1) mènent à la fiche ; le reste de la tuile ouvre le détail', () => {
    const w = monter(false)
    expect(w.find('[data-operationnel="O1.1"] a.code').attributes('href')).toContain('ENJ-11')
    expect(w.find('[data-strategique="S1"] a.code--strat').attributes('href')).toContain('ENJ-01')
  })
  it('« Déprécier » un résultat clé demande un motif, puis l\'envoie ; les dépréciés sont repliés avec « Rétablir »', async () => {
    preparer()
    const a = arbre()
    const s = a.strategiques[0]
    const e = s?.operationnels[0]
    if (s === undefined || e === undefined) throw new Error('attendu')
    const enjeu = { ...e, resultatsClesDeprecies: [kr({ id: 'KR-2', libelle: 'Ancien indicateur', statut: 'deprecie', depreciation: { le: '2026-12-01', par: 'a.durand', motif: 'Remplacé', cascade: null } })] }
    const w = mount(FenetreEnjeu, { props: { arbre: a, strategique: s, enjeu, peutAjouter: true }, global: global() })
    await w.find('[data-testid="deprecier-resultat"]').trigger('click')
    const formulaire = w.findAll('form').at(-1)
    expect(formulaire?.find('button[type="submit"]').attributes('disabled')).toBeDefined()
    await formulaire?.find('textarea').setValue('Indicateur abandonné par le comité')
    await formulaire?.trigger('submit')
    expect(ecrire).toHaveBeenCalledWith('commandes/deprecierResultatCle', 'POST', { enjeu: 'ENJ-11', resultat: 'KR-1', motif: 'Indicateur abandonné par le comité' })
    const replies = w.find('[data-testid="resultats-deprecies"]')
    expect(replies.text()).toContain('Ancien indicateur')
    expect(replies.text()).toContain('Remplacé')
    await replies.find('button').trigger('click')
    expect(ecrire).toHaveBeenCalledWith('commandes/retablirResultatCle', 'POST', { enjeu: 'ENJ-11', resultat: 'KR-2' })
  })
  it('les alertes d\'un résultat clé (cible égale au départ) s\'affichent sous sa barre', () => {
    preparer()
    const a = arbre()
    const s = a.strategiques[0]
    const e = s?.operationnels[0]
    if (s === undefined || e === undefined) throw new Error('attendu')
    const enjeu = { ...e, resultatsCles: [kr({ depart: 50, cible: 50, alertes: ['cible_egale_depart'] })] }
    const w = mount(FenetreEnjeu, { props: { arbre: a, strategique: s, enjeu, peutAjouter: false }, global: global() })
    expect(w.find('[data-testid="alerte-resultat"]').text()).toContain('égale à la valeur de départ')
  })
  it('déprécier un stratégique qui a des opérationnels : le choix est exigé, « rattacher » envoie la cible', async () => {
    preparer()
    api(async (c) => (c.includes('deprecation/preview')
      ? { id: 'ENJ-01', niveau: 'strategique', deprecie: false, operationnels: [{ id: 'ENJ-11', titre: 'Réduire le coût du SI', code: 'O1.1' }], strategiquesCibles: [{ id: 'ENJ-02', titre: 'Omnicanal', code: 'S2' }], liesActifs: [], supprimable: false, bloquants: [] }
      : {}))
    const w = mount(GestesEnjeu, { props: { id: 'ENJ-01', titre: 'Leadership prix', gestes: { deprecier: true, retablir: false, supprimer: false } }, global: global() })
    expect(w.find('[data-testid="supprimer-enjeu"]').exists()).toBe(false)
    await w.find('[data-testid="deprecier-enjeu"]').trigger('click')
    await new Promise((r) => setTimeout(r, 0))
    await w.vm.$nextTick()
    expect(w.text()).toContain('Les déprécier aussi')
    await w.find('textarea').setValue('Stratégie revue')
    await w.find('input[value="rattacher"]').setValue(true)
    const bouton = w.find('button[type="submit"]')
    expect(bouton.attributes('disabled')).toBeDefined()
    await w.find('select').setValue('ENJ-02')
    await w.find('form').trigger('submit')
    expect(ecrire).toHaveBeenCalledWith('commandes/deprecierEnjeu', 'POST', { id: 'ENJ-01', motif: 'Stratégie revue', operationnels: { mode: 'rattacher', vers: 'ENJ-02' } })
  })
  it('M1 : le refus du serveur s\'affiche sous le champ qu\'il désigne, jamais par son chemin technique', async () => {
    preparer()
    ecrire.mockImplementation(async () => { throw Object.assign(new Error('refus'), { statusCode: 400, data: { erreur: { code: 'validation', chemin: 'resultat.cible', detail: 'jalon_entier' } } }) })
    const op = arbre().strategiques[0]?.operationnels[0]
    if (op === undefined) throw new Error('attendu')
    const w = mount(DialogueResultatCle, { props: { cible: { enjeu: op } }, global: global() })
    const [libelle, , , cible] = w.findAll('input')
    await libelle?.setValue('Étapes')
    await cible?.setValue('0')
    await w.find('form').trigger('submit')
    await new Promise((r) => setTimeout(r, 0))
    const sous = w.find('.erreur-champ')
    expect(sous.text()).toBe('Le nombre d\'étapes doit être d\'au moins 1.')
    expect(w.text()).not.toContain('resultat.cible')
  })
})

describe('raison d’un résultat clé « À mesurer » (C5/H4)', () => {
  const base = { mode: 'saisi' as const, depart: 10, actuel: 20, cible: 50, progression: 25 }
  it('mesuré : aucune raison', () => expect(raisonAMesurer(base)).toBeNull())
  it('dit ce qui manque', () => {
    expect(raisonAMesurer({ ...base, progression: null, depart: null })).toBe('depart')
    expect(raisonAMesurer({ ...base, progression: null, actuel: null })).toBe('actuel')
    expect(raisonAMesurer({ ...base, progression: null, actuel: null, mode: 'calcule' })).toBe('calcul')
    expect(raisonAMesurer({ ...base, progression: null, cible: null })).toBe('cible')
  })
})
