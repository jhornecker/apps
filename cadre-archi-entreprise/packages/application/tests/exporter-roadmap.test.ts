import type { Composition } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { DepotDocumentsFigesMemoire, exporterRoadmap, ParametragePortefeuillesMemoire, nomExportRoadmap } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const PARAM = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'finance', libelle: 'Finance' }, { code: 'data', libelle: 'Data' }], origines: ['metier', 'technique', 'modernisation'] })
const avec = (m: Monde) => ({ ...m.deps, portefeuilles: PARAM, compositions: new DepotDocumentsFigesMemoire<Composition>() })
const ini = (id: string, portefeuille: string, surcharge: object = {}) => objets.initiative({ id, titre: `Initiative ${id}`, portefeuille, origine: 'metier', ...surcharge })

const jeu = async (m: Monde) =>
  m.poser(
    ini('INI-009', 'digital', { liens: [{ type: 'depend_de', cible: 'INI-041' }] }),
    ini('INI-041', 'finance', { origine: 'modernisation' }),
    ini('INI-050', 'data', { dateSouhaitee: '2027-T1', origine: 'technique' }),
    objets.scenario({ id: 'SCN-001', portefeuille: 'digital', statut: 'elu', placements: [{ lot: 'INI-009', debut: '2027-T3', duree: 2 }] }),
    objets.scenario({ id: 'SCN-002', portefeuille: 'finance', statut: 'elu', placements: [{ lot: 'INI-041', debut: '2027-T2', duree: 5 }] }),
  )

describe('exporterRoadmap : pptx des vues par le port RenduDocuments (F04)', () => {
  it('rend les faits de la lecture : état, composition, barres, correspondances, matrice, insights ; le fichier part dans la réponse', async () => {
    const m = monde(); await jeu(m)
    const r = await exporterRoadmap(avec(m))()
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe(nomExportRoadmap(m.horloge.aujourdhui()))
    expect(r.valeur.nom).toMatch(/^roadmap-\d{4}-\d{2}-\d{2}\.pptx$/)
    expect(String.fromCharCode(...r.valeur.contenu)).toBe('roadmap-1')
    const f = m.rendu.roadmaps[0]
    if (f === undefined) throw new Error('faits attendus')
    expect(f).toMatchObject({ etat: 'non_arbitree', vues: ['simplifiee', 'dependances'], fenetre: { annee: 2027 }, filtres: { origine: null, maturite: null }, origines: ['metier', 'technique', 'modernisation'] })
    expect(f.photographie.date).toBe(m.horloge.aujourdhui())
    expect(f.composition).toEqual([
      { code: 'digital', libelle: 'Digital', source: 'scenario', scenario: 'Scénario A', statut: 'elu' },
      { code: 'finance', libelle: 'Finance', source: 'scenario', scenario: 'Scénario A', statut: 'elu' },
      { code: 'data', libelle: 'Data', source: 'souhaite', scenario: null, statut: null },
    ])
    expect(f.bandes.map((b) => b.libelle)).toEqual(['Digital', 'Finance', 'Data'])
    const b009 = f.bandes[0]?.barres[0]
    expect(b009).toMatchObject({ initiative: 'INI-009', rangOrigine: 1, nonTenu: 'rouge', pointille: false, enRelation: true, ligneMetro: 0 })
    expect(f.bandes[2]?.barres[0]).toMatchObject({ initiative: 'INI-050', rangOrigine: 2, pointille: true, enRelation: false, ligneMetro: -1 })
    expect(f.correspondances[0]).toMatchObject({ fournit: 'INI-041', attend: 'INI-009', etat: 'non_tenue', ecartMois: 12 })
    expect(f.flux).toEqual([{ fournit: 'finance', attend: 'digital', n: 1, nonTenues: 1, tenues: 0 }])
  })

  it('les codes de portefeuille des insights sont remplacés par leurs libellés', async () => {
    const m = monde(); await jeu(m)
    await exporterRoadmap(avec(m))()
    const f = m.rendu.roadmaps[0]
    expect(f?.insights.simplifiee.bandeau.find((i) => i.code === 'roadmap_non_arbitres')?.params).toEqual({ portefeuilles: ['Data'] })
    expect(f?.insights.simplifiee.lecture.find((i) => i.code === 'roadmap_attend')?.params).toMatchObject({ attendPortefeuille: 'Digital', fournitPortefeuille: 'Finance', fournit: 'INI-041' })
  })

  it('une seule vue, les filtres et la sélection de l\'écran sont rejoués tels quels', async () => {
    const m = monde(); await jeu(m)
    const r = await exporterRoadmap(avec(m))({ vues: ['dependances'], maturite: 'indicative', origine: 'metier', selection: [{ portefeuille: 'data', choix: 'souhaite' }] })
    expect(r.ok).toBe(true)
    expect(m.rendu.roadmaps[0]).toMatchObject({ vues: ['dependances'], filtres: { origine: 'metier', maturite: 'indicative' } })
    expect(m.rendu.roadmaps[0]?.bandes.flatMap((b) => b.barres.map((x) => x.initiative))).toEqual(['INI-009'])
  })

  it('aucune diapositive ni donnée de capacité : une extension absente ne laisse aucune trace', async () => {
    const m = monde(); await jeu(m)
    await exporterRoadmap(avec(m))()
    expect(JSON.stringify(m.rendu.roadmaps[0])).not.toMatch(/capacite|squad/i)
    expect(m.rendu.roadmaps[0]?.vues).not.toContain('capacitaire' as never)
  })

  it('extension inactive : la vue capacitaire est inconnue (validation), aucun calcul de capacité ni donnée envoyée au service', async () => {
    const m = monde(); await jeu(m)
    expect(await exporterRoadmap(avec(m))({ vues: ['simplifiee', 'capacitaire'] })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'vues' } })
    expect(m.rendu.roadmaps).toHaveLength(0)
  })

  describe('extension Capacité active (L4-E09-F03) : troisième diapositive', () => {
    const PARAM_CAP = new ParametragePortefeuillesMemoire({
      portefeuilles: [
        { code: 'digital', libelle: 'Digital', enveloppeSquads: 1, gabarits: [{ code: 'sq', nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 880000, coutExtensionPersonneAn: 100000 }] },
        { code: 'finance', libelle: 'Finance', enveloppeSquads: 1, gabarits: [{ code: 'sq', nominal: { lead: 1, dev: 3, qa: 1 } }] }, { code: 'data', libelle: 'Data' },
      ],
      origines: ['metier', 'technique', 'modernisation'],
      equipesTransverses: [{ code: 'archi', libelle: 'Architecture', capaciteJTrimestre: 110, mode: 'pourcentage', valeurs: { simple: 10, moyenne: 15, complexe: 20 } }],
    })
    const actif = (m: Monde) => ({ ...m.deps, portefeuilles: PARAM_CAP, compositions: new DepotDocumentsFigesMemoire<Composition>(), extensions: ['architecture', 'capacite'] as never })
    const chiffre = async (m: Monde) => {
      await jeu(m)
      await m.poser(ini('INI-009', 'digital', { chargeJh: 3000, complexite: 'complexe', liens: [{ type: 'depend_de', cible: 'INI-041' }] }), ini('INI-041', 'finance', { origine: 'modernisation', chargeJh: 440 }))
    }
    it('par défaut, les trois vues partent ; les faits de capacité sont ceux de l\'écran (calculés par le code) avec le libellé du portefeuille', async () => {
      const m = monde(); await chiffre(m)
      const r = await exporterRoadmap(actif(m))()
      expect(r.ok).toBe(true)
      const f = m.rendu.roadmaps[0]
      expect(f?.vues).toEqual(['simplifiee', 'dependances', 'capacitaire'])
      const c = f?.capacite
      expect(c?.bandes.map((b) => [b.code, b.libelle, b.source])).toEqual([['digital', 'Digital', 'scenario'], ['finance', 'Finance', 'scenario'], ['data', 'Data', 'souhaite']])
      expect(c?.bandes[0]?.trimestres).toHaveLength(8)
      expect(c?.bandes[0]?.verdict).toBe('ne_rentre_pas')
      expect(c?.bandes[0]?.insights.find((i) => i.code === 'capa_ne_rentre_pas')?.params['portefeuille']).toBe('Digital')
      expect(c?.parametres).toEqual({ devNominal: 3, devMax: 5, engagementMinMois: 12 })
      expect(c?.resume.squads).toBe(2)
      expect(c?.transverse.equipes[0]).toMatchObject({ code: 'archi', libelle: 'Architecture' })
    })
    it('la vue capacitaire seule ; sans elle, aucune clé de capacité', async () => {
      const m = monde(); await chiffre(m)
      await exporterRoadmap(actif(m))({ vues: ['simplifiee'] })
      expect(m.rendu.roadmaps[0]?.capacite).toBeUndefined()
      expect(JSON.stringify(m.rendu.roadmaps[0])).not.toMatch(/capacite|squad/i)
      await exporterRoadmap(actif(m))({ vues: ['capacitaire'] })
      expect(m.rendu.roadmaps[1]?.vues).toEqual(['capacitaire'])
    })
  })

  it('une roadmap vide s\'exporte telle quelle (rien ne bloque)', async () => {
    const m = monde()
    const r = await exporterRoadmap(avec(m))()
    expect(r.ok).toBe(true)
    expect(m.rendu.roadmaps[0]?.bandes.every((b) => b.barres.length === 0)).toBe(true)
  })

  it('une barre hors fenêtre n\'est pas envoyée', async () => {
    const m = monde(); await jeu(m)
    await m.poser(objets.scenario({ id: 'SCN-001', portefeuille: 'digital', statut: 'elu', placements: [{ lot: 'INI-009', debut: '2027-T3', duree: 2 }, { lot: 'INI-050', debut: '2035-T1', duree: 1 }] }))
    await exporterRoadmap(avec(m))({ annee: 2027 })
    expect(m.rendu.roadmaps[0]?.bandes[0]?.barres.map((b) => b.initiative)).toEqual(['INI-009'])
  })

  it('vues invalides, entrée invalide, composition inconnue : erreurs de validation ou introuvable, rien n\'est rendu', async () => {
    const m = monde(); await jeu(m)
    expect(await exporterRoadmap(avec(m))({ vues: [] })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'vues' } })
    expect(await exporterRoadmap(avec(m))({ vues: ['capacitaire' as never] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await exporterRoadmap(avec(m))({ annee: 1 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await exporterRoadmap(avec(m))({ composition: 'CMP-2026-01' as never })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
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
