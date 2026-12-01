import { describe, expect, it } from 'vitest'
import {
  ajouterJours, auteurEligible, compterContributeursActifs, composerVueLicence, debutFenetre, ecritureQualifiante, evaluerAlertesLicence, horizonLecture, lirePaliers, moisDeReference, palierDe,
  PALIERS_LICENCE_PAR_DEFAUT, VueLicence, type EcritureContribution,
} from '../src/index.ts'

const e = (auteur: string, jour: string): EcritureContribution => ({ auteur, jour })

describe('fenêtre de 90 jours glissants (RG-TRV-01, RG-LIC-02)', () => {
  it('le premier jour est le jour moins 89 ; bornes incluses', () => {
    expect(debutFenetre('2026-12-01')).toBe('2026-09-03')
    expect(ajouterJours('2026-03-01', -1)).toBe('2026-02-28')
    expect(ajouterJours('2028-03-01', -1)).toBe('2028-02-29')
    const ecritures = [e('a', '2026-09-03'), e('b', '2026-09-02'), e('c', '2026-12-01'), e('d', '2026-12-02')]
    expect(compterContributeursActifs(ecritures, '2026-12-01')).toBe(2)
  })
  it('un contributeur est compté une fois, quel que soit le nombre d\'écritures (RG-LIC-03)', () => {
    expect(compterContributeursActifs([e('a', '2026-11-01'), e('a', '2026-11-02'), e('a', '2026-11-30')], '2026-12-01')).toBe(1)
    expect(compterContributeursActifs([], '2026-12-01')).toBe(0)
    // même personne : identifiant brut à la création, nom assaini dans l'historique de fichiers
    expect(compterContributeursActifs([e('a.durand@x.fr', '2026-11-01'), e('a.durand_x.fr', '2026-11-02')], '2026-12-01')).toBe(1)
  })
})

describe('écritures qualifiantes (RG-LIC-01)', () => {
  const base = { id: 'INI-001', titre: 'T', statut: 'brouillon', commentaires: [], modifieLe: '2026-11-01', modifiePar: 'a', liens: [], corps: 'x' }
  it('un commentaire seul ne compte pas', () => {
    const apres = { ...base, commentaires: [{ auteur: 'b', date: '2026-11-02', source: 'manuel', texte: 'ok' }], modifieLe: '2026-11-02', modifiePar: 'b' }
    expect(ecritureQualifiante(base, apres)).toBe(false)
  })
  it('un champ modifié compte, commentaire ajouté en même temps ou non', () => {
    expect(ecritureQualifiante(base, { ...base, titre: 'U' })).toBe(true)
    expect(ecritureQualifiante(base, { ...base, corps: 'y', commentaires: [{ texte: 'c' }] })).toBe(true)
    expect(ecritureQualifiante(base, { ...base, liens: [{ type: 'vise', cible: 'G-01' }] })).toBe(true)
  })
  it('l\'ordre des clés et les champs absents ou indéfinis sont sans effet', () => {
    const a = { x: 1, y: { p: 1, q: [1, 2] } }
    expect(ecritureQualifiante(a, { y: { q: [1, 2], p: 1 }, x: 1, z: undefined })).toBe(false)
    expect(ecritureQualifiante(a, { y: { q: [2, 1], p: 1 }, x: 1 })).toBe(true)
  })
  it('un auteur technique, vide ou une modification hors application ne compte pas (RG-LIC-04)', () => {
    expect(auteurEligible('a.durand')).toBe(true)
    expect(auteurEligible('migration')).toBe(false)
    expect(auteurEligible('  ')).toBe(false)
    expect(auteurEligible('a.durand', true)).toBe(false)
  })
})

describe('historique mensuel (RG-LIC-05)', () => {
  it('douze mois, le mois clos au dernier jour, le mois courant au jour', () => {
    const m = moisDeReference('2026-12-01')
    expect(m).toHaveLength(12)
    expect(m[0]).toEqual({ mois: '2026-01', jour: '2026-01-31', encours: false })
    expect(m[1]?.jour).toBe('2026-02-28')
    expect(m[10]).toEqual({ mois: '2026-11', jour: '2026-11-30', encours: false })
    expect(m[11]).toEqual({ mois: '2026-12', jour: '2026-12-01', encours: true })
  })
  it('passe l\'année et les bissextiles', () => {
    const m = moisDeReference('2028-03-15', 3)
    expect(m.map((x) => x.mois)).toEqual(['2028-01', '2028-02', '2028-03'])
    expect(m[1]?.jour).toBe('2028-02-29')
    expect(moisDeReference('2027-01-10', 2).map((x) => x.mois)).toEqual(['2026-12', '2027-01'])
  })
  it('l\'horizon de lecture est le début de la fenêtre du plus ancien mois', () => {
    expect(horizonLecture('2026-12-01')).toBe(debutFenetre('2026-01-31'))
  })
})

describe('paliers (RG-LIC-06)', () => {
  it('lit une liste strictement croissante', () => {
    expect(lirePaliers('25, 50,100')).toEqual({ ok: true, valeur: [25, 50, 100] })
    for (const mauvais of ['', 'a', '50,25', '10,10', '0,5', '1,2.5', '-3', '1,,', '1,2,3,4,5,6,7,8,9,10,11', '1000000']) expect(lirePaliers(mauvais).ok).toBe(false)
  })
  it('un nombre tombe dans le premier palier qui le contient, plafond inclus', () => {
    const p = PALIERS_LICENCE_PAR_DEFAUT
    expect(palierDe(0, p)).toEqual({ rang: 1, min: 0, plafond: 25, horsPaliers: false })
    expect(palierDe(25, p).rang).toBe(1)
    expect(palierDe(26, p)).toEqual({ rang: 2, min: 26, plafond: 50, horsPaliers: false })
    expect(palierDe(500, p).rang).toBe(5)
    expect(palierDe(501, p)).toEqual({ rang: 6, min: 501, plafond: null, horsPaliers: true })
  })
})

describe('alertes (RG-LIC-07)', () => {
  const p = PALIERS_LICENCE_PAR_DEFAUT
  it('palier proche à 90 % du plafond, sans blocage', () => {
    expect(evaluerAlertesLicence(22, palierDe(22, p), 0)).toEqual([])
    expect(evaluerAlertesLicence(23, palierDe(23, p), 0)).toEqual([{ code: 'palier_proche', gravite: 'avertissement', valeur: 23, seuil: 25 }])
  })
  it('hors paliers et données partielles', () => {
    expect(evaluerAlertesLicence(501, palierDe(501, p), 2).map((a) => a.code)).toEqual(['hors_paliers', 'donnees_partielles'])
  })
})

describe('vue (RG-LIC-08, RG-LIC-10)', () => {
  const ecritures = [e('a.durand', '2026-11-20'), e('b.petit', '2026-10-05'), e('b.petit', '2026-06-01'), e('c.roux', '2026-12-01')]
  const vue = composerVueLicence({ ecritures, jour: '2026-12-01', paliers: [2, 5], objetsExamines: 4, objetsIllisibles: 0 })
  it('calcule le courant, le palier et l\'historique', () => {
    expect(vue.courant).toBe(3)
    expect(vue.palier).toMatchObject({ rang: 2, plafond: 5 })
    expect(vue.depuis).toBe('2026-09-03')
    expect(vue.historique.find((h) => h.mois === '2026-06')?.nombre).toBe(1)
    expect(vue.historique.find((h) => h.mois === '2026-07')?.nombre).toBe(1)
    expect(vue.historique.find((h) => h.mois === '2026-11')?.nombre).toBe(2)
    expect(vue.historique.at(-1)).toMatchObject({ mois: '2026-12', nombre: 3, encours: true })
  })
  it('ne contient aucun identifiant de personne et respecte son schéma', () => {
    expect(JSON.stringify(vue)).not.toMatch(/durand|petit|roux/)
    expect(VueLicence.safeParse(vue).success).toBe(true)
    expect(VueLicence.safeParse({ ...vue, auteurs: ['a'] }).success).toBe(false)
  })
  it('est déterministe et sans effet de l\'ordre des écritures', () => {
    const inverse = composerVueLicence({ ecritures: [...ecritures].reverse(), jour: '2026-12-01', paliers: [2, 5], objetsExamines: 4, objetsIllisibles: 0 })
    expect(inverse).toEqual(vue)
  })
})
