import { describe, expect, it } from 'vitest'
import { Initiative, Instance, type Objet } from '@cadre/domaine'
import { analyser, serialiser } from '../src/format.ts'

// UX-E37 (LLD seance-mep § 4) : `reponses`, `ajouts`, `figee`, `heureBascule` et `release` d'une action de séance sont omis tant que vides ou nuls (aucune migration) :
// un fichier d'avant se relit et se réécrit à l'identique ; une fiche figée fait l'aller-retour.

const initiative = (surcharge: Record<string, unknown> = {}): Objet =>
  Initiative.parse({
    id: 'INI-001', type: 'initiative', statut: 'en_realisation', categorie: 'evolution', titre: 'Initiative fictive', creeLe: '2027-01-02', creePar: 'a.durand', modifieLe: '2027-01-02', modifiePar: 'a.durand',
    ...surcharge,
  })
const passage = { seance: 'INS-01', inscritPar: 'a.durand', inscritLe: '2027-01-05', decision: 'validee', decidePar: 'a.durand', decideLe: '2027-01-06' }

describe('fichiers de la séance MEP (UX-E37)', () => {
  it('une release et un passage d\'avant s\'écrivent sans les clés nouvelles et se réécrivent à l\'identique', () => {
    const texte = serialiser(initiative({ compteurReleases: 1, releases: [{ id: 'INI-001-R1', version: 'v1.0', prevue: '2027-01-26', passages: [passage] }] }))
    for (const cle of ['heure_bascule', 'reponses', 'ajouts', 'figee', 'pv_recette', 'retour_arriere']) expect(texte).not.toContain(cle)
    const lu = analyser(texte)
    expect(lu.ok && serialiser(lu.valeur)).toBe(texte)
  })
  it('une fiche figée, des réponses et une heure de bascule font l\'aller-retour', () => {
    const ligne = { cle: 'perimetre_version', rubrique: 'contenu', libelle: 'Périmètre', etat: 'fait', source: 'manuel', marqueEnSeance: true, par: 'a.durand', le: '2027-01-06' }
    const o = initiative({
      compteurReleases: 1,
      releases: [{ id: 'INI-001-R1', version: 'v1.0', heureBascule: '21:00', passages: [{ ...passage, reponses: [{ point: 'perimetre_version', etat: 'fait', par: 'a.durand', le: '2027-01-06' }], figee: { versionModele: 2, lignes: [ligne] } }] }],
    })
    const texte = serialiser(o)
    expect(texte).toContain('heure_bascule')
    expect(texte).not.toContain('lien: null')
    const lu = analyser(texte)
    expect(lu.ok && lu.valeur).toEqual(o)
    expect(lu.ok && serialiser(lu.valeur)).toBe(texte)
  })
  it('une action de séance sans version s\'écrit sans `release` ; une réserve la garde', () => {
    const seance = (actions: readonly Record<string, unknown>[]): Objet =>
      Instance.parse({ id: 'INS-01', type: 'instance', typeInstance: 'comite_mep', statut: 'close', titre: 'Comité fictif', date: '2027-01-26', dureeMin: 60, actions, creeLe: '2027-01-02', creePar: 'a.durand', modifieLe: '2027-01-02', modifiePar: 'a.durand' })
    const action = { libelle: 'Relancer', responsable: 'a.durand', echeance: '2027-02-01', statut: 'a_faire' }
    const avant = serialiser(seance([action]))
    expect(avant).not.toContain('release')
    const lu = analyser(avant)
    expect(lu.ok && serialiser(lu.valeur)).toBe(avant)
    const reserve = serialiser(seance([{ ...action, release: 'INI-001-R1' }]))
    expect(reserve).toContain('release: INI-001-R1')
  })
})
