import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import ArbreEnjeux from '~/components/enjeux/ArbreEnjeux.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerI18n } from '~/i18n/options'
import { etatDepuisValeur, largeurProgression, nbAValider, nbOperationnels, valeurCible, type ArbreEnjeuxApi } from '~/utils/enjeux-okr'

enableAutoUnmount(afterEach)
const i18n = creerI18n()
const stubs = { NuxtLink: { props: ['to'], template: '<a :href="to"><slot /></a>' } }
const arbre = (): ArbreEnjeuxApi => ({
  maxStrategiques: 4,
  strategiques: [
    { code: 'S1', titre: 'Leadership prix', porteur: 'DG', horizon: 2027, operationnels: [
      { code: 'O1.1', id: 'ENJ-11', titre: 'Réduire le coût du SI', porteur: 'l.petit', horizon: 2027, statut: 'valide', nbGaps: 2, resultatsCles: [{ id: 'RC-01', libelle: 'Coût du SI par magasin', actuel: '−6 %', cible: 'cible −15 %', progression: 40, mode: 'saisi' }] },
      { code: 'O1.2', id: 'ENJ-12', titre: 'Mutualiser', porteur: null, horizon: null, statut: 'propose', nbGaps: 0, resultatsCles: [
        { id: 'RC-02', libelle: 'Socle groupe', actuel: '52 %', cible: '40 % → 70 %', progression: 40, mode: 'calcule' }, { id: 'RC-03', libelle: 'Plan de reprise', actuel: '0 / 1', cible: 'jalon', progression: 0, mode: 'jalon' }] },
    ] },
    { code: 'S2', titre: 'Omnicanal', porteur: 'DEM', horizon: 2028, operationnels: [] },
  ],
  nonRattaches: [],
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
  it('l\'état cible d\'un gap reprend le dernier terme de la cible, sans le mot « cible »', () => {
    expect([valeurCible('85 % → 97 %'), valeurCible('cible 90 %'), valeurCible('jalon')]).toEqual(['97 %', '90 %', 'jalon'])
    expect(etatDepuisValeur('Précision du stock magasin', '91 %')).toBe('Précision du stock magasin : 91 %')
  })
})

describe('arbre des enjeux', () => {
  it('une carte par enjeu stratégique, les opérationnels dessous avec leurs résultats clés et le mode de mesure', () => {
    const w = monter(true)
    expect(w.findAll('section.strat')).toHaveLength(2)
    expect(w.findAll('[data-operationnel]').map((o) => o.attributes('data-operationnel'))).toEqual(['O1.1', 'O1.2'])
    expect(w.findAll('.mode').map((m) => m.text())).toEqual(['Saisi', 'Calculé par Cadre', 'Jalon'])
    expect(w.find('[data-operationnel="O1.1"]').text()).toContain('2 gaps')
    expect(w.find('[data-operationnel="O1.2"]').text()).toContain('Sans gap')
  })
  it('l\'accordéon se replie et se déplie, l\'état est annoncé', async () => {
    const w = monter(false)
    const bouton = w.find('[data-strategique="S1"] .chevron')
    expect(bouton.attributes('aria-expanded')).toBe('true')
    await bouton.trigger('click')
    expect(bouton.attributes('aria-expanded')).toBe('false')
    expect(w.find('#ops-S1').attributes('style')).toContain('display: none')
  })
  it('« + » et « + gap » n\'apparaissent que pour qui peut ajouter ; « + gap » annonce l\'enjeu et le résultat clé', async () => {
    expect(monter(false).findAll('.gap-bouton')).toHaveLength(0)
    const w = monter(true)
    expect(w.findAll('.gap-bouton:not(.rattacher)')).toHaveLength(3)
    await w.findAll('.gap-bouton:not(.rattacher)')[0]?.trigger('click')
    const evenement = w.emitted('gap')?.[0]?.[0] as { enjeu: { id: string }; resultat: { libelle: string }; horizon: number }
    expect([evenement.enjeu.id, evenement.resultat.libelle, evenement.horizon]).toEqual(['ENJ-11', 'Coût du SI par magasin', 2027])
    await w.find('[data-strategique="S2"] .entete .plus').trigger('click')
    expect((w.emitted('operationnel')?.[0]?.[0] as { code: string }).code).toBe('S2')
  })
  it('« + » d\'un enjeu crée un résultat clé, le stylo modifie le sien, « rattacher » annonce l\'enjeu', async () => {
    expect(monter(false).findAll('.stylo')).toHaveLength(0)
    const w = monter(true)
    await w.find('[data-operationnel="O1.1"] .krs-entete .plus').trigger('click')
    expect((w.emitted('resultat')?.[0]?.[0] as { enjeu: { id: string }; resultat?: unknown })).toMatchObject({ enjeu: { id: 'ENJ-11' } })
    expect((w.emitted('resultat')?.[0]?.[0] as { resultat?: unknown }).resultat).toBeUndefined()
    await w.find('[data-operationnel="O1.1"] .stylo').trigger('click')
    expect((w.emitted('resultat')?.[1]?.[0] as { resultat: { id: string } }).resultat.id).toBe('RC-01')
    await w.find('[data-operationnel="O1.1"] .rattacher').trigger('click')
    expect((w.emitted('rattacher')?.[0]?.[0] as { id: string }).id).toBe('ENJ-11')
  })
})
