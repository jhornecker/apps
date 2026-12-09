import { describe, expect, it } from 'vitest'
import type { ExerciceId } from '@cadre/domaine'
import { donneesRoadmap, exporterRoadmap, lireRoadmapVues, nomExportRoadmap, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// UX-E12-F03 (R4) : l'export pptx est la vision simple de l'écran : mêmes bandes, mêmes lignes, lots exclus.

const PARAM = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }, { code: 'data', libelle: 'Data' }] })
const avec = (m: Monde, extensions: readonly string[] = ['architecture']) => ({ ...m.deps, portefeuilles: PARAM, extensions: extensions as never })
const ini = (id: string, portefeuille: string | null, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille, origine: 'metier', ...surcharge })
const sous = (montant: number) => [{ libelle: null, montant, nature: 'capex' as const, source: 'interne' as const }]

const jeu = async (m: Monde) =>
  m.poser(
    ini('INI-009', 'digital', { demarrage: '2027-T3', dureeTrimestres: 2, priorite: 'p1', liens: [{ type: 'depend_de', cible: 'INI-041' }], lots: [{ id: 'INI-009-L1', titre: 'Lot 1', statut: 'a_planifier' }] }),
    ini('INI-041', 'finance', { demarrage: '2027-T2', dureeTrimestres: 5, priorite: 'p2' }),
    ini('INI-050', 'data', { dateSouhaitee: '2027-T1', priorite: 'p3' }),
  )

describe('exporterRoadmap : vision simple par le port RenduDocuments', () => {
  it('rend les faits de la lecture de l\'écran : bandes par priorité sans Budget, lots exclus, « à dater » repris, badge de dépendance', async () => {
    const m = monde(); await jeu(m)
    const r = await exporterRoadmap(avec(m))()
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe(nomExportRoadmap(m.horloge.aujourdhui()))
    expect(r.valeur.nom).toMatch(/^roadmap-\d{4}-\d{2}-\d{2}\.pptx$/)
    expect(String.fromCharCode(...r.valeur.contenu)).toBe('roadmap-1')
    expect(m.rendu.roadmaps[0]).toEqual({
      photographie: { date: m.horloge.aujourdhui() }, exercice: null,
      fenetre: { trimestres: ['2027-T1', '2027-T2', '2027-T3', '2027-T4', '2028-T1', '2028-T2', '2028-T3', '2028-T4'] },
      bandes: [
        { genre: 'priorite', code: 'p1', libelle: null, lignes: [{ initiative: 'INI-009', titre: 'Initiative INI-009', teinte: 1, debut: '2027-T3', duree: 2, situation: null, dependancesNonTenues: 1 }] },
        { genre: 'priorite', code: 'p2', libelle: null, lignes: [{ initiative: 'INI-041', titre: 'Initiative INI-041', teinte: 2, debut: '2027-T2', duree: 5, situation: null, dependancesNonTenues: 0 }] },
      ],
      aDater: [{ initiative: 'INI-050', titre: 'Initiative INI-050', portefeuille: 'Data', dateSouhaitee: '2027-T1' }],
    })
  })

  it('mêmes bandes et mêmes lignes que la lecture ; aucune donnée de capacité ni de Budget sans l\'extension', async () => {
    const m = monde(); await jeu(m)
    const lecture = await lireRoadmapVues(avec(m))()
    if (!lecture.ok) throw new Error('lecture attendue')
    await exporterRoadmap(avec(m))()
    const f = m.rendu.roadmaps[0]
    expect(f?.bandes.map((b) => b.lignes.map((l) => l.initiative))).toEqual(lecture.valeur.bandes.map((b) => b.lignes.map((l) => l.initiative)))
    expect(JSON.stringify(f)).not.toMatch(/capacite|squad|budget|etp/i)
  })

  it('avec Budget : exercice, bandes par portefeuille avec leur libellé, situation de chaque ligne', async () => {
    const m = monde()
    await m.poser(
      objets.exercice({ enveloppe: 12_000_000, portefeuilles: [{ portefeuille: 'digital', enveloppe: 6_000_000, tj: 1000 }], campagnes: [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }] }),
      ini('INI-001', 'digital', { demarrage: '2027-T1', statutBudget: 'qualifiee', sousEnveloppes: sous(600_000) }), ini('INI-002', 'inconnu', { demarrage: '2027-T2', statutBudget: 'qualifiee', sousEnveloppes: sous(100_000) }),
    )
    const r = await exporterRoadmap(avec(m, ['architecture', 'budget']))({ exercice: 'EXE-2027' as ExerciceId })
    expect(r.ok).toBe(true)
    const f = m.rendu.roadmaps[0]
    expect(f?.exercice).toBe(2027)
    expect(f?.bandes.map((b) => [b.genre, b.code, b.libelle, b.lignes.map((l) => l.situation)])).toEqual([
      ['portefeuille', 'digital', 'Digital', ['projetee']], ['portefeuille', 'inconnu', 'inconnu', ['projetee']],
    ])
  })

  it('donneesRoadmap : fonction pure', () => {
    const f = donneesRoadmap({
      fenetre: { annee: 2027, trimestres: ['2027-T1'] as never, annees: [] }, budget: null, aDater: [], bandes: [],
      metro: { bandes: [], liens: [] }, capacitaire: { etp: null, groupes: [], sansEquipe: null, nonReconnues: [] },
    }, '2027-01-01', new Map())
    expect(f).toEqual({ photographie: { date: '2027-01-01' }, exercice: null, fenetre: { trimestres: ['2027-T1'] }, bandes: [], aDater: [] })
  })

  it('une roadmap vide s\'exporte telle quelle (rien ne bloque)', async () => {
    const m = monde()
    expect((await exporterRoadmap(avec(m))()).ok).toBe(true)
    expect(m.rendu.roadmaps[0]?.bandes).toEqual([])
  })

  it('entrée invalide ou ancien paramètre : validation, exercice inconnu : introuvable, rien n\'est rendu', async () => {
    const m = monde(); await jeu(m)
    expect(await exporterRoadmap(avec(m))({ annee: 1 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await exporterRoadmap(avec(m))({ vues: ['simplifiee'] } as never)).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await exporterRoadmap(avec(m, ['architecture', 'budget']))({ exercice: 'EXE-2030' as ExerciceId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(m.rendu.roadmaps).toHaveLength(0)
  })

  it('service de rendu en échec : l\'erreur est rendue, rien n\'est écrit', async () => {
    const m = monde(); await jeu(m)
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await exporterRoadmap(avec(m))()).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
    m.rendu.erreur = { code: 'rendu_refuse' }
    expect(await exporterRoadmap(avec(m))()).toEqual({ ok: false, erreur: { code: 'rendu_refuse' } })
  })

  it('tout rôle reconnu exporte', async () => {
    for (const role of ['architecte', 'decideur', 'porteur', 'lecteur'] as const) {
      const m = monde([role]); await jeu(m)
      expect((await exporterRoadmap(avec(m))()).ok).toBe(true)
    }
  })
})
