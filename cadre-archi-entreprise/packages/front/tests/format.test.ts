import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import { useFormat } from '~/composables/useFormat'
import { useI18nStatut } from '~/composables/useI18nStatut'
import { creerI18n } from '~/i18n/options'
import { dateIsoVersDate, lireEcheance } from '~/utils/dates'

const avecI18n = <T>(fn: () => T): T => {
  let resultat: T | undefined
  mount(defineComponent({ setup: () => { resultat = fn(); return () => h('div') } }), {
    global: { plugins: [creerI18n()] },
  })
  if (resultat === undefined) throw new Error('composable non exécuté')
  return resultat
}

const espaces = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ')

describe('dates ISO', () => {
  it('lit une date seule en date locale, sans décalage de fuseau', () => {
    const date = dateIsoVersDate('2026-12-03')
    expect(date?.getDate()).toBe(3)
    expect(date?.getMonth()).toBe(11)
  })
  it('refuse une date impossible ou un texte libre', () => {
    expect(dateIsoVersDate('2026-02-30')).toBeNull()
    expect(dateIsoVersDate('demain')).toBeNull()
  })
  it('reconnaît les trois formes d’échéance', () => {
    expect(lireEcheance(2027)).toEqual({ nature: 'annee', annee: 2027 })
    expect(lireEcheance('2027-T3')).toEqual({ nature: 'trimestre', annee: 2027, trimestre: 3 })
    expect(lireEcheance('2027-09-30')?.nature).toBe('jour')
    expect(lireEcheance('2027-T5')).toBeNull()
  })
})

describe('useFormat (fr)', () => {
  const f = avecI18n(useFormat)

  it('formate les dates selon la langue', () => {
    expect(f.date('2026-12-03')).toBe('03/12/2026')
    expect(f.date('2026-12-03', 'long')).toBe('03/12/2026')
    expect(f.date('pas une date')).toBe('pas une date')
    expect(f.date(null)).toBe('')
  })

  it('formate nombres, montants et pourcentages', () => {
    expect(espaces(f.nombre(420000))).toBe('420 000')
    expect(espaces(f.nombre(420000, 'montant'))).toBe('420 000 €')
    expect(espaces(f.nombre(0.35, 'pourcentage'))).toBe('35 %')
    expect(f.nombre(undefined)).toBe('')
  })

  it('formate les échéances', () => {
    expect(f.echeance('2027-T3')).toBe('T3 2027')
    expect(f.echeance(2028)).toBe('2028')
    expect(f.echeance('2027-09-30')).toBe('30/09/2027')
    expect(f.echeance('bientôt')).toBe('bientôt')
  })
})

describe('useI18nStatut', () => {
  const { libelleStatut } = avecI18n(useI18nStatut)
  it('traduit un code neutre et retombe sur le code s’il est inconnu', () => {
    expect(libelleStatut('initiative', 'en_instruction')).toBe('En instruction')
    expect(libelleStatut('decision', 'inconnu')).toBe('inconnu')
  })
})

describe('dates relatives', () => {
  const maintenant = new Date(2026, 11, 11, 15, 30)
  const dire = (iso: string): string => espaces(avecI18n(() => useFormat().relatif(iso, maintenant)))
  it('dit le jour, la semaine, le mois puis l’année, au jour près', () => {
    expect(dire('2026-12-11')).toBe('aujourd’hui')
    expect(dire('2026-12-10')).toBe('hier')
    expect(dire('2026-12-09')).toBe('il y a 2 j')
    expect(dire('2026-12-04')).toBe('il y a 1 sem.')
    expect(dire('2026-11-20')).toBe('il y a 3 sem.')
    expect(dire('2026-09-11')).toBe('il y a 3 mois')
    expect(dire('2024-12-11')).toBe('il y a 2 ans')
  })
  it('une date à venir est dite au futur ; une date illisible ou vide est rendue telle quelle', () => {
    expect(dire('2026-12-14')).toBe('dans 3 j')
    expect(dire('bientôt')).toBe('bientôt')
    expect(avecI18n(() => useFormat().relatif(null))).toBe('')
  })
})

describe('datesIsoEnTexte', () => {
  it('dit les dates ISO d’un titre au format de l’application, le reste est inchangé', async () => {
    const { datesIsoEnTexte } = await import('../app/utils/dates')
    expect(datesIsoEnTexte('Instance technique du 2026-12-02')).toBe('Instance technique du 02/12/2026')
    expect(datesIsoEnTexte('Code 2026-13-45 et REV-2026-09')).toBe('Code 2026-13-45 et REV-2026-09')
  })
})

describe('libellePersonne : texte en forme d’identifiant', () => {
  it('lit le nom du jeu, sinon un nom déduit ; un texte ordinaire ou un identifiant technique reste tel quel', async () => {
    const { libellePersonne } = await import('../app/utils/personnes')
    expect(libellePersonne('p.morel', { 'p.morel': { nom: 'Pierre Morel', direction: null } })).toBe('Pierre Morel')
    expect(libellePersonne('p.morel', undefined)).toBe('P. Morel')
    expect(libellePersonne('Direction commerciale', undefined)).toBe('Direction commerciale')
    expect(libellePersonne('u-ines', undefined)).toBe('u-ines')
  })
})
