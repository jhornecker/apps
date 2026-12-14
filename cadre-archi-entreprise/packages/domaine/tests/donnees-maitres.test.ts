import { describe, expect, it } from 'vitest'
import {
  applicationsDe, circulationInitiale, comptesRoles, DmId, DonneeMaitre, erreursCirculation, etatMaitre, MAX_DONNEES_MAITRES, maitresDe, maitresNettoyes, plafondAtteint,
  objetVisible, roleDuFlux, rolesDesFlux, sansDonneeMaitreVide, statutsDe, transitionsPossibles, typeDepuisId, verifierTransition,
} from '../src/index.ts'
import { DONNEE_MAITRE } from './fixtures/exemples.ts'

const el = (cle: string, type: string, application: string | null = null) => ({ cle, nom: cle, type, description: '', application, technologies: '', x: null, y: null })
const donnee = (elements: ReturnType<typeof el>[], maitres: string[], relations: { de: string; vers: string; libelle: string }[] = []) =>
  DonneeMaitre.parse({ ...DONNEE_MAITRE, circulation: { elements, relations: relations.map((r) => ({ ...r, technologie: '', mode: null })), maitres } })

describe('donnée maître : schéma et ID', () => {
  it('l’ID est DM-NN et se reconnaît', () => {
    expect(DmId.safeParse('DM-01').success).toBe(true)
    expect(DmId.safeParse('DM-1').success).toBe(false)
    expect(DmId.safeParse('DM-01/../x').success).toBe(false)
    expect(typeDepuisId('DM-12')).toBe('donnee_maitre')
  })

  it('l’exemple est valide, avec ses valeurs par défaut', () => {
    const d = DonneeMaitre.parse(DONNEE_MAITRE)
    expect(d.circulationCible).toBeNull()
    expect(DonneeMaitre.parse({ ...DONNEE_MAITRE, description: undefined, resume: undefined }).resume).toBe('')
  })

  it('refuse un champ inconnu, un domaine vide, un résumé trop long, une clé de maître mal formée', () => {
    expect(DonneeMaitre.safeParse({ ...DONNEE_MAITRE, surprise: 1 }).success).toBe(false)
    expect(DonneeMaitre.safeParse({ ...DONNEE_MAITRE, domaine: ' ' }).success).toBe(false)
    expect(DonneeMaitre.safeParse({ ...DONNEE_MAITRE, resume: 'x'.repeat(81) }).success).toBe(false)
    expect(DonneeMaitre.safeParse({ ...DONNEE_MAITRE, circulation: { ...DONNEE_MAITRE.circulation, maitres: ['../x'] } }).success).toBe(false)
  })

  it('cycle de vie : active ↔ retiree', () => {
    expect(statutsDe('donnee_maitre')).toEqual(['active', 'retiree'])
    expect(transitionsPossibles('donnee_maitre', 'active')).toEqual(['retiree'])
    expect(verifierTransition('donnee_maitre', 'retiree', 'active').ok).toBe(true)
  })
})

describe('visibilité', () => {
  it('une donnée maître n’existe que si l’extension Architecture est active', () => {
    expect(objetVisible({ type: 'donnee_maitre' }, ['architecture'])).toBe(true)
    expect(objetVisible({ type: 'donnee_maitre' }, ['budget'])).toBe(false)
  })
})

describe('rôle d’un flux', () => {
  it.each([['Crée', 'cree'], ['cree', 'cree'], ['  MODIFIE ', 'modifie'], ['Lit', 'lit'], ['li t', null], ['Synchronise', null], ['', null]])('« %s » → %s', (libelle, role) => {
    expect(roleDuFlux(libelle)).toBe(role)
  })
  it('un rôle par flux, dans l’ordre', () => {
    expect(rolesDesFlux([{ libelle: 'Lit' }, { libelle: 'Autre' }, { libelle: 'Crée' }])).toEqual(['lit', null, 'cree'])
  })
})

describe('maîtres, état, comptes (RG-DM-01, RG-DM-02)', () => {
  const base = [el('donnee', 'systeme'), el('a', 'application', 'APP-001'), el('b', 'application', 'APP-002'), el('c', 'application', 'APP-001'), el('x', 'externe')]

  it('aucune boîte cochée : état aucun, même avec un flux « Crée »', () => {
    const d = donnee(base, [], [{ de: 'a', vers: 'donnee', libelle: 'Crée' }])
    expect(maitresDe(d)).toEqual([])
    expect(etatMaitre(d)).toBe('aucun')
  })

  it('une boîte cochée sans flux « crée » reste maître : état unique', () => {
    const d = donnee(base, ['b'])
    expect(maitresDe(d).map((e) => e.cle)).toEqual(['b'])
    expect(etatMaitre(d)).toBe('unique')
  })

  it('deux boîtes cochées : plusieurs (signal, jamais un refus)', () => {
    const d = donnee(base, ['a', 'b'])
    expect(etatMaitre(d)).toBe('plusieurs')
    expect(erreursCirculation(d.circulation)).toEqual([])
  })

  it('une application citée par deux boîtes cochées compte une fois', () => {
    const d = donnee(base, ['a', 'c'])
    expect(maitresDe(d)).toHaveLength(1)
    expect(etatMaitre(d)).toBe('unique')
  })

  it('une boîte sans application cochée compte, la boîte centrale jamais', () => {
    expect(etatMaitre(donnee(base, ['x']))).toBe('unique')
    expect(maitresDe(donnee(base, ['donnee']))).toEqual([])
  })

  it('comptes par rôle : flux libres non comptés', () => {
    const d = donnee(base, [], [
      { de: 'a', vers: 'donnee', libelle: 'Crée' }, { de: 'b', vers: 'donnee', libelle: 'modifie' }, { de: 'donnee', vers: 'a', libelle: 'Lit' },
      { de: 'donnee', vers: 'b', libelle: 'Lit' }, { de: 'donnee', vers: 'x', libelle: 'Exporte' },
    ])
    expect(comptesRoles(d.circulation)).toEqual({ cree: 1, modifie: 1, lit: 2 })
  })

  it('applications distinctes, centre exclu', () => {
    expect(applicationsDe(donnee(base, []).circulation)).toBe(2)
  })

  it('plafond de 10 données actives', () => {
    expect(MAX_DONNEES_MAITRES).toBe(10)
    expect(plafondAtteint(9)).toBe(false)
    expect(plafondAtteint(10)).toBe(true)
  })
})

describe('erreursCirculation', () => {
  const ok = [el('donnee', 'systeme'), el('a', 'application', 'APP-001')]
  const erreurs = (elements: ReturnType<typeof el>[], maitres: string[] = [], relations: { de: string; vers: string }[] = []) =>
    erreursCirculation({ elements: elements as never, relations: relations.map((r) => ({ ...r, libelle: 'Lit', technologie: '', mode: null })), maitres })

  it('un graphe cohérent n’a aucune erreur ; flux vers soi et flux en double permis', () => {
    expect(erreurs(ok, ['a'], [{ de: 'a', vers: 'a' }, { de: 'a', vers: 'donnee' }, { de: 'a', vers: 'donnee' }])).toEqual([])
  })
  it('exactement une boîte système', () => {
    expect(erreurs([el('a', 'application')])).toEqual(['systeme_unique'])
    expect(erreurs([...ok, el('donnee2', 'systeme')])).toEqual(['systeme_unique'])
  })
  it('types permis : système, application, externe', () => {
    expect(erreurs([...ok, el('p', 'personne')])).toEqual(['type_interdit'])
    expect(erreurs([...ok, el('b', 'base')])).toEqual(['type_interdit'])
  })
  it('clé dupliquée, flux vers une clé inconnue', () => {
    expect(erreurs([...ok, el('a', 'externe')])).toEqual(['cle_dupliquee'])
    expect(erreurs(ok, [], [{ de: 'a', vers: 'zz' }])).toEqual(['relation_inconnue'])
  })
  it('maître inconnu, maître sur la donnée', () => {
    expect(erreurs(ok, ['zz'])).toEqual(['maitre_inconnu'])
    expect(erreurs(ok, ['donnee'])).toEqual(['maitre_sur_donnee'])
  })
  it('maîtres nettoyés : doublons et clés absentes retirés', () => {
    expect(maitresNettoyes(['a', 'a', 'zz', 'b'], ok.concat([el('b', 'externe')]))).toEqual(['a', 'b'])
  })
})

describe('création et fichier', () => {
  it('le graphe initial vaut la seule boîte centrale, nommée comme la donnée', () => {
    const c = circulationInitiale('Client', '2026-12-14', 'a.durand')
    expect(c.elements).toHaveLength(1)
    expect(c.elements[0]).toMatchObject({ cle: 'donnee', nom: 'Client', type: 'systeme', x: null, y: null })
    expect(erreursCirculation(c)).toEqual([])
  })

  it('clés vides omises de l’en-tête : cible nulle, résumé vide, genèse nulle, maîtres vides', () => {
    const entete = sansDonneeMaitreVide({ ...DonneeMaitre.parse({ ...DONNEE_MAITRE, resume: '', circulation: { ...DONNEE_MAITRE.circulation, genese: null, maitres: [] } }) })
    expect('circulationCible' in entete).toBe(false)
    expect('resume' in entete).toBe(false)
    expect(Object.keys(entete['circulation'] as object)).not.toContain('genese')
    expect(Object.keys(entete['circulation'] as object)).not.toContain('maitres')
    expect(sansDonneeMaitreVide({ type: 'idee', circulationCible: null })).toEqual({ type: 'idee', circulationCible: null })
  })
})
