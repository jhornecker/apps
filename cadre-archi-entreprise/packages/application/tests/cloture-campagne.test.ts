import { describe, expect, it } from 'vitest'
import { ObjetId, type CampagneId, type Cliche, type ExerciceId, type Result } from '@cadre/domaine'
import {
  cloturerCampagne, cloturerExercice, listerSynthesesCampagnes, ouvrirExerciceSuivant, ParametragePortefeuillesMemoire, previsualiserCloture, previsualiserOuvertureCampagne,
  rouvrirCampagne,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

// UX-E04-F15 : clôture de campagne et de l'exercice (RG-CLO-01 à 10, V15-1 à V15-12) et aperçus (F15, F16) ; adaptateurs en mémoire, montants fictifs.

const EXE = 'EXE-2027' as ExerciceId
const T1 = 'EXE-2027-T1' as CampagneId
const A = 'EXE-2027-A' as CampagneId
const BUDGET = ['architecture', 'budget'] as const
const PTF = new ParametragePortefeuillesMemoire({ portefeuilles: ['digital', 'data'].map((code) => ({ code, libelle: code })) })
const deps = (m: Monde) => ({ ...m.deps, extensions: BUDGET, portefeuilles: PTF })
const sous = (montant: number) => [{ montant, nature: 'capex' as const, source: 'interne' as const }]
const ini = (id: string, surcharge: object = {}) =>
  objets.initiative({ id, portefeuille: 'digital', statut: 'en_instruction', statutBudget: 'qualifiee', sousEnveloppes: sous(400_000), demarrage: '2027-T1', dureeTrimestres: 1, titre: `Initiative ${id}`, ...surcharge })
const ok = <T>(r: Result<T, unknown>): T => {
  if (!r.ok) throw new Error(`échec inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}
const CAMPAGNES = [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }, { periode: 't1', portefeuilles: ['digital', 'data'], etat: 'en_cours' }]
const jeu = async (roles: Parameters<typeof monde>[0] = ['architecte'], campagnes: readonly object[] = CAMPAGNES, statut: 'ouvert' | 'clos' = 'ouvert') => {
  const m = monde(roles)
  await m.poser(
    objets.exercice({
      statut, enveloppe: 3_000_000, campagnes,
      portefeuilles: [{ portefeuille: 'data', enveloppe: 800_000 }, { portefeuille: 'digital', enveloppe: 1_200_000 }],
    }),
    objets.revue({ id: 'INS-01', typeInstance: 'comite_portefeuille', organe: null }),
    ini('INI-001', { campagneRetenue: T1 }),
    ini('INI-002', { campagneRetenue: T1, portefeuille: 'data', sousEnveloppes: sous(300_000) }),
    ini('INI-003', { demarrage: '2027-T3' }),
  )
  return m
}
const lire = async (m: Monde, id: string) => {
  const r = await m.depot.lire(ObjetId.parse(id))
  if (!r.ok) throw new Error(id)
  return r.valeur
}
const exercice = async (m: Monde) => {
  const e = await lire(m, EXE)
  if (e.type !== 'exercice') throw new Error(EXE)
  return e
}
const decisions = async (m: Monde) => m.depot.lister('decision')
const derniereNote = async (m: Monde, id: string) => (await m.depot.versions(ObjetId.parse(id))).at(-1)?.note
const ENTREE = { campagne: T1, seance: 'INS-01', titre: 'Clôture T1 2027', motif: 'Dépassement accepté' }

type Mode = 'erreur' | 'exception'
const panne = (m: Monde, n: number, mode: Mode, cible: 'depot' | 'cliches'): (() => void) => {
  let k = 0
  if (cible === 'depot') {
    const reel = m.depot.ecrire.bind(m.depot)
    m.depot.ecrire = async (o, a, note) => {
      k++
      if (k !== n) return reel(o, a, note)
      if (mode === 'exception') throw new Error('panne')
      return { ok: false, erreur: { code: 'fichier_invalide', id: o.id, detail: 'panne' } }
    }
    return () => { m.depot.ecrire = reel }
  }
  const reel = m.deps.cliches.ajouter.bind(m.deps.cliches)
  m.deps.cliches.ajouter = async (c: Cliche) => {
    k++
    if (k !== n) return reel(c)
    if (mode === 'exception') throw new Error('panne')
    return { ok: false, erreur: { code: 'fichier_invalide', id: c.id, detail: 'panne' } }
  }
  return () => { m.deps.cliches.ajouter = reel }
}

describe('cloturerCampagne (RG-CLO-01 à 06, 09, 10)', () => {
  it('fige le bilan dans l’exercice, prend le snapshot final et la projection, crée la décision acceptée inscrite à la séance', async () => {
    const m = await jeu()
    const r = ok(await cloturerCampagne(deps(m))(ENTREE))
    expect(r).toMatchObject({ campagne: T1, dejaCloturee: false })
    const e = await exercice(m)
    const t1 = e.campagnes.find((c) => c.periode === 't1')
    expect(t1?.etat).toBe('cloturee')
    expect(t1?.cloture).toMatchObject({ par: 'a.durand', seance: 'INS-01', bilan: { retenu: 700_000, portefeuilles: [{ portefeuille: 'digital', retenu: 400_000 }, { portefeuille: 'data', retenu: 300_000 }] } })
    expect(e.statut).toBe('ouvert')
    const cliches = await m.deps.cliches.lister()
    expect(cliches.map((c) => [c.id, c.nature, c.officiel, c.motif])).toEqual([[t1?.cloture?.snapshot, 'cloture_campagne', false, T1], [t1?.cloture?.projection, 'projection_periode', false, T1]])
    expect(cliches[0]?.budget?.campagne).toEqual({ campagne: T1, bilan: t1?.cloture?.bilan })
    expect(JSON.stringify(cliches[0]?.budget)).toBe(JSON.stringify(cliches[1]?.budget))
    const [d] = await decisions(m)
    expect(d).toMatchObject({
      id: t1?.cloture?.decision, typeDecision: 'arbitrage_budgetaire', statut: 'acceptee', titre: 'Clôture T1 2027', typeInstance: 'comite_portefeuille',
      arbitrageBudgetaire: { exercice: EXE, snapshot: t1?.cloture?.snapshot, campagne: T1, depuis: null },
      liens: [{ type: 'inscrit_a', cible: 'INS-01' }],
    })
    expect(d?.type === 'decision' && d.corps).toBe("## Motif de l'écart\n\nDépassement accepté\n")
    expect(await derniereNote(m, EXE)).toMatchObject({ action: 'cloturerCampagne', motif: 'Dépassement accepté' })
  })

  it('C3 : l’empreinte rendue par l’aperçu est acceptée par la clôture (aperçu puis clôture, sans conflit)', async () => {
    const m = await jeu()
    const apercu = ok(await previsualiserCloture(deps(m))({ campagne: T1 }))
    const r = await cloturerCampagne(deps(m))({ ...ENTREE, empreinte: apercu.empreinte })
    expect(r).toMatchObject({ ok: true })
    expect(ok(r)).toMatchObject({ campagne: T1, dejaCloturee: false })
  })

  it('sans séance ni motif : décision sans lien inscrit_a, corps vide ; rejouer ne fait rien (idempotence)', async () => {
    const m = await jeu()
    const r = ok(await cloturerCampagne(deps(m))({ campagne: T1, titre: 'Clôture T1', motif: '  ' }))
    expect(r.cloture?.seance).toBeNull()
    const [d] = await decisions(m)
    expect(d).toMatchObject({ liens: [], typeInstance: null, corps: '' })
    const encore = ok(await cloturerCampagne(deps(m))({ campagne: T1, titre: 'Clôture T1' }))
    expect(encore).toMatchObject({ dejaCloturee: true, cloture: r.cloture })
    expect(await decisions(m)).toHaveLength(1)
    expect(await m.deps.cliches.lister()).toHaveLength(2)
  })

  it('refus : annuelle, campagne absente, exercice clos, séance inconnue, empreinte périmée, titre vide, rôles', async () => {
    const m = await jeu()
    expect(await cloturerCampagne(deps(m))({ campagne: A, titre: 'x' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'campagne_annuelle' } })
    expect(await cloturerCampagne(deps(m))({ campagne: 'EXE-2027-T2', titre: 'x' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await cloturerCampagne(deps(m))({ ...ENTREE, seance: 'INS-99' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await cloturerCampagne(deps(m))({ ...ENTREE, empreinte: 'périmée' })).toMatchObject({ ok: false, erreur: { code: 'conflit_modification' } })
    expect(await cloturerCampagne(deps(m))({ ...ENTREE, titre: ' ' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'titre' } })
    const clos = await jeu(['architecte'], CAMPAGNES, 'clos')
    expect(await cloturerCampagne(deps(clos))(ENTREE)).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    for (const roles of [['porteur'], ['lecteur']] as const) {
      expect(await cloturerCampagne(deps(await jeu(roles)))(ENTREE), roles[0]).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
    expect(ok(await cloturerCampagne(deps(await jeu(['decideur'])))(ENTREE)).dejaCloturee).toBe(false)
    expect(await cloturerCampagne({ ...deps(m), extensions: ['architecture'] })(ENTREE)).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
    expect(await decisions(m)).toHaveLength(0)
  })

  for (const mode of ['erreur', 'exception'] as const) {
    it(`compensation (${mode}) : panne à l’écriture de l’exercice, du snapshot final ou de la projection ; rejouer termine en réutilisant le snapshot final`, async () => {
      const m = await jeu()
      const avant = await exercice(m)
      let retablir = panne(m, 2, mode, 'depot')
      expect((await cloturerCampagne(deps(m))(ENTREE)).ok).toBe(false)
      retablir()
      expect(await exercice(m)).toEqual(avant)
      expect(await decisions(m)).toHaveLength(0)
      expect(await m.deps.cliches.lister()).toHaveLength(0)
      retablir = panne(m, 1, mode, 'cliches')
      expect((await cloturerCampagne(deps(m))(ENTREE)).ok).toBe(false)
      retablir()
      expect((await exercice(m)).campagnes.find((c) => c.periode === 't1')).toMatchObject({ etat: 'en_cours', cloture: null })
      expect(await decisions(m)).toHaveLength(0)
      retablir = panne(m, 2, mode, 'cliches')
      expect((await cloturerCampagne(deps(m))(ENTREE)).ok).toBe(false)
      retablir()
      expect(await decisions(m)).toHaveLength(0)
      expect((await m.deps.cliches.lister()).map((c) => c.nature)).toEqual(['cloture_campagne'])
      const r = ok(await cloturerCampagne(deps(m))(ENTREE))
      const cliches = await m.deps.cliches.lister()
      expect(cliches.map((c) => c.nature)).toEqual(['cloture_campagne', 'projection_periode'])
      expect([r.cloture?.snapshot, r.cloture?.projection]).toEqual(cliches.map((c) => c.id))
      expect(await decisions(m)).toHaveLength(1)
    })
  }

  it('compensation : décision écrite mais index en échec (exception) ; la décision est retirée, l’exercice n’a aucune version en plus', async () => {
    const m = await jeu()
    const avant = await exercice(m)
    const versionsAvant = (await m.depot.versions(ObjetId.parse(EXE))).length
    const reel = m.deps.index.indexer.bind(m.deps.index)
    m.deps.index.indexer = async (o) => {
      if (o.type === 'decision') throw new Error('panne')
      return reel(o)
    }
    expect((await cloturerCampagne(deps(m))(ENTREE)).ok).toBe(false)
    m.deps.index.indexer = reel
    expect(await decisions(m)).toHaveLength(0)
    expect(await exercice(m)).toEqual(avant)
    expect((await m.depot.versions(ObjetId.parse(EXE))).length).toBe(versionsAvant)
    ok(await cloturerCampagne(deps(m))(ENTREE))
    expect(await decisions(m)).toHaveLength(1)
  })

  it('compensation : une panne à l’écriture de l’exercice ne laisse aucune version d’historique en trop', async () => {
    const m = await jeu()
    const versionsAvant = (await m.depot.versions(ObjetId.parse(EXE))).length
    const retablir = panne(m, 2, 'erreur', 'depot')
    expect((await cloturerCampagne(deps(m))(ENTREE)).ok).toBe(false)
    retablir()
    expect((await m.depot.versions(ObjetId.parse(EXE))).length).toBe(versionsAvant)
  })

  it('rouvrir retire la clôture ; une nouvelle clôture écrit un nouveau bilan et une nouvelle décision (Q7)', async () => {
    const m = await jeu()
    const premiere = ok(await cloturerCampagne(deps(m))(ENTREE))
    ok(await rouvrirCampagne(deps(m))({ campagne: T1 }))
    expect((await exercice(m)).campagnes.find((c) => c.periode === 't1')).toMatchObject({ etat: 'en_cours', cloture: null })
    const seconde = ok(await cloturerCampagne(deps(m))({ ...ENTREE, titre: 'Seconde clôture' }))
    expect(seconde.cloture?.decision).not.toBe(premiere.cloture?.decision)
    expect(await decisions(m)).toHaveLength(2)
  })
})

describe('cloturerExercice (RG-CLO-07, 08, Q4, Q6) et passage d’exercice (V15-10)', () => {
  it('refusée tant que T1 est en cours ; puis clôt l’annuelle et l’exercice, cliché officiel ; le passage crée N+1 sans second cliché de clôture', async () => {
    const m = await jeu()
    expect(await cloturerExercice(deps(m))({ exercice: EXE, titre: 'Clôture 2027' })).toEqual({
      ok: false, erreur: { code: 'campagnes_de_periode_ouvertes', exercice: EXE, campagnes: [T1] },
    })
    ok(await cloturerCampagne(deps(m))(ENTREE))
    const r = ok(await cloturerExercice(deps(m))({ exercice: EXE, titre: 'Clôture 2027', motif: 'Atterrissage tenu' }))
    expect(r).toMatchObject({ campagne: A, dejaCloturee: false, cloture: { projection: null, bilan: { base: r.exercice.enveloppe === null ? null : expect.any(Number) } } })
    const e = await exercice(m)
    expect(e.statut).toBe('clos')
    expect(e.campagnes.find((c) => c.periode === 'annuelle')?.etat).toBe('cloturee')
    const clotures = (await m.deps.cliches.lister()).filter((c) => c.nature === 'cloture_exercice')
    expect(clotures.map((c) => [c.id, c.officiel, c.budget?.campagne?.campagne])).toEqual([[r.cloture?.snapshot, true, A]])
    expect(await derniereNote(m, EXE)).toMatchObject({ action: 'cloturerExercice', motif: 'Atterrissage tenu' })
    expect(ok(await cloturerExercice(deps(m))({ exercice: EXE, titre: 'x' })).dejaCloturee).toBe(true)
    const passage = ok(await ouvrirExerciceSuivant(deps(m))({ exercice: EXE, titre: 'Budget 2028' }))
    expect(passage.snapshotCloture).toBe(r.cloture?.snapshot)
    expect((await m.deps.cliches.lister()).filter((c) => c.nature === 'cloture_exercice')).toHaveLength(1)
    expect((await lire(m, 'EXE-2028')).type).toBe('exercice')
  })

  it('UX-E34 : la clôture de l\'exercice fige ses TJM (Paramétrage courant) ; N+1 naît sans photo ; la clôture d\'une campagne de période ne fige rien', async () => {
    const tjm = new ParametragePortefeuillesMemoire({ tjm: { interne: 720, externe: 800 }, portefeuilles: [{ code: 'digital', libelle: 'digital', tjmInterne: 650 }, { code: 'data', libelle: 'data' }] })
    const m = await jeu()
    const d = { ...deps(m), portefeuilles: tjm }
    ok(await cloturerCampagne(d)(ENTREE))
    expect((await exercice(m)).tjmFige).toBeNull()
    ok(await cloturerExercice(d)({ exercice: EXE, titre: 'Clôture 2027' }))
    const clos = await exercice(m)
    expect(clos.tjmFige).toMatchObject({ raison: 'cloture', global: { interne: 720, externe: 800 }, portefeuilles: { digital: { interne: 650, externe: null } }, equipes: {} })
    expect(clos.tjmFige?.le).toBe(m.deps.horloge.maintenant())
    // Le Paramétrage change ensuite : l'exercice clos garde sa photo (aucun chiffre passé ne bouge).
    tjm.definir({ tjm: { interne: 900 }, portefeuilles: [{ code: 'digital', libelle: 'digital', tjmInterne: 999 }] })
    expect((await exercice(m)).tjmFige?.global.interne).toBe(720)
    ok(await ouvrirExerciceSuivant(d)({ exercice: EXE, titre: 'Budget 2028' }))
    const suivant = await lire(m, 'EXE-2028')
    expect(suivant.type === 'exercice' && suivant.tjmFige).toBeNull()
  })

  it('une période jamais ouverte ne bloque pas ; sans annuelle : objet_introuvable', async () => {
    const m = await jeu(['architecte'], [{ periode: 'annuelle', portefeuilles: [], etat: 'en_cours' }])
    expect(ok(await cloturerExercice(deps(m))({ exercice: EXE, titre: 'Clôture' })).dejaCloturee).toBe(false)
    const sans = await jeu(['architecte'], [])
    expect(await cloturerExercice(deps(sans))({ exercice: EXE, titre: 'Clôture' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await cloturerExercice(deps(await jeu(['lecteur'])))({ exercice: EXE, titre: 'x' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('aperçus (F15, F16) et synthèses de l’écran Exercice', () => {
  it('previsualiserCloture : bilan courant puis figé ; « Et après » T2 ; annuelle : périodes en cours', async () => {
    const m = await jeu(['lecteur'])
    const avant = ok(await previsualiserCloture(deps(m))({ campagne: T1 }))
    expect(avant).toMatchObject({ fige: false, cloture: null, bilan: { retenu: 700_000 }, etApres: { periode: 't2', portefeuilles: ['digital', 'data'] }, annuelle: null })
    const annuelle = ok(await previsualiserCloture(deps(m))({ campagne: A }))
    expect(annuelle.annuelle).toMatchObject({ enCours: [T1], periodes: [{ campagne: T1, etat: 'en_cours', projection: null, atterrissage: null }] })
    const arch = await jeu()
    const r = ok(await cloturerCampagne(deps(arch))(ENTREE))
    const apres = ok(await previsualiserCloture(deps(arch))({ campagne: T1 }))
    expect(apres).toMatchObject({ fige: true, cloture: r.cloture, bilan: r.cloture?.bilan })
    expect(await previsualiserCloture(deps(m))({ campagne: 'EXE-2027-T3' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('previsualiserCloture (F19) : reste à faire des engagées, droits, empreinte ; lecteur sans geste', async () => {
    const m = await jeu()
    await m.poser(ini('INI-004', { campagneRetenue: T1, dureeTrimestres: 3, sousEnveloppes: sous(600_000) }))
    const a = ok(await previsualiserCloture(deps(m))({ campagne: T1 }))
    expect(a.droits).toEqual({ cloturer: true, creerSeance: true })
    expect(a.empreinte).toMatch(/^[0-9a-f]{8,}$/)
    expect(a.aRevoir.map((l) => l.initiative)).toEqual(['INI-004'])
    const [l] = a.aRevoir
    expect(l).toMatchObject({ titre: 'Initiative INI-004', modifiable: true, apercu: { initiative: 'INI-004', arrete: '2027-T1', coutTotal: 600_000, passe: 200_000, resteAFaire: 400_000, dureeParDefaut: 2, refus: null } })
    expect(l?.partPasse).toBeCloseTo(1 / 3, 6)
    const lecteur = ok(await previsualiserCloture(deps(await jeu(['lecteur'])))({ campagne: T1 }))
    expect(lecteur.droits).toEqual({ cloturer: false, creerSeance: false })
  })

  it('previsualiserCloture (F19) : bilan de l’exercice, provisoire tant qu’une période est en cours, clôture de l’annuelle refusée', async () => {
    const m = await jeu()
    const a = ok(await previsualiserCloture(deps(m))({ campagne: A }))
    expect(a.droits.cloturer).toBe(false)
    expect(a.annuelle).toMatchObject({ definitif: false, jamaisOuvertes: ['t2', 't3', 't4'] })
    const bilan = a.annuelle?.bilan
    expect(bilan?.portefeuilles.map((p) => [p.portefeuille, p.enveloppe, p.retenu])).toEqual([['data', 800_000, 300_000], ['digital', 1_200_000, 400_000]])
    expect(bilan?.total).toMatchObject({ retenu: 700_000, atterrissage: a.atterrissage.total, ecart: a.atterrissage.ecart })
    ok(await cloturerCampagne(deps(m))(ENTREE))
    const apres = ok(await previsualiserCloture(deps(m))({ campagne: A }))
    expect(apres.droits.cloturer).toBe(true)
    expect(apres.annuelle).toMatchObject({ definitif: true, enCours: [] })
  })

  it('bilan de l’exercice (audit L11 M1) : la part sans portefeuille est dans la réserve comptée, pas en ligne à part ; périmètre des périodes', async () => {
    const m = await jeu()
    await m.poser(ini('INI-009', { portefeuille: null, sousEnveloppes: sous(150_000), campagneRetenue: T1 }))
    const a = ok(await previsualiserCloture(deps(m))({ campagne: A }))
    const bilan = a.annuelle?.bilan
    expect(bilan?.portefeuilles.map((p) => p.portefeuille)).toEqual(['data', 'digital'])
    const lignes = (bilan?.portefeuilles ?? []).reduce((t, p) => t + (p.atterrissage ?? 0), 0)
    expect(lignes + (bilan?.reserve?.atterrissage ?? 0)).toBe(bilan?.total.atterrissage)
    expect(a.annuelle?.periodes).toEqual([expect.objectContaining({ campagne: T1, portefeuilles: ['digital', 'data'] })])
  })

  it('« Et après » (audit L11 M6) : le dépassement est l’opposé de la marge négative, nul sinon', async () => {
    const m = await jeu()
    const sans = ok(await previsualiserCloture(deps(m))({ campagne: T1 })).etApres
    expect(sans?.depassement).toBe(sans?.depasse ? -(sans.marge ?? 0) : null)
    await m.poser(ini('INI-010', { campagneRetenue: T1, sousEnveloppes: sous(2_500_000), demarrage: '2027-T2' }))
    const avec = ok(await previsualiserCloture(deps(m))({ campagne: T1 })).etApres
    expect(avec?.depasse).toBe(true)
    expect(avec?.depassement).toBe(-(avec?.marge ?? 0))
    expect(avec?.depassement).toBeGreaterThan(0)
  })

  it('previsualiserOuvertureCampagne : proposés, base, conflit ; rien n’est écrit', async () => {
    const m = await jeu(['lecteur'])
    const versions = (await m.depot.versions(ObjetId.parse(EXE))).length
    const t2 = ok(await previsualiserOuvertureCampagne(deps(m))({ exercice: EXE, nature: 'periode', debut: 2 }))
    expect(t2).toMatchObject({ campagne: 'EXE-2027-T2', proposes: ['digital', 'data'], portefeuilles: ['digital', 'data'], enveloppes: 2_000_000, passe: 700_000, conflit: null, mois: 3, moisRestants: 9 })
    expect(t2.base).toBe(Math.round((2_000_000 - 700_000) / 3))
    const s1 = ok(await previsualiserOuvertureCampagne(deps(m))({ exercice: EXE, nature: 'periode', debut: 1, dureeTrimestres: 2, portefeuilles: ['data'] }))
    expect(s1.conflit).toEqual({ code: 'chevauchement_campagne', campagne: T1, portefeuille: 'data' })
    expect(await previsualiserOuvertureCampagne(deps(m))({ exercice: EXE, nature: 'periode', debut: 2, dureeTrimestres: 4 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect((await m.depot.versions(ObjetId.parse(EXE))).length).toBe(versions)
  })

  it('listerSynthesesCampagnes : base figée après clôture, par portefeuille, campagnes à ouvrir, dernier trimestre traité', async () => {
    const m = await jeu()
    const avant = ok(await listerSynthesesCampagnes(deps(m))({ exercice: EXE }))
    expect(avant.dernierTraite).toBe(1)
    expect(avant.aOuvrir.map((x) => x.periode)).toEqual(['t2', 't3', 't4'])
    expect(avant.ordre).toEqual(['EXE-2027-A', T1, 'EXE-2027-T2', 'EXE-2027-T3', 'EXE-2027-T4'])
    expect(avant.aOuvrir.every((x) => Number.isInteger(x.base) && x.portefeuilles.every((p) => p.base === null || Number.isInteger(p.base)))).toBe(true)
    expect(avant.portefeuilles.map((p) => [p.portefeuille, p.campagne, p.retenu])).toEqual([['data', T1, 300_000], ['digital', T1, 400_000]])
    ok(await cloturerCampagne(deps(m))(ENTREE))
    const apres = ok(await listerSynthesesCampagnes(deps(m))({ exercice: EXE }))
    const t1 = apres.campagnes.find((c) => c.periode === 't1')
    expect([t1?.etat, t1?.base, t1?.retenu]).toEqual(['cloturee', avant.campagnes.find((c) => c.periode === 't1')?.base, 700_000])
    expect(apres.portefeuilles.every((p) => p.campagne === null)).toBe(true)
  })
})
