import { describe, expect, it } from 'vitest'
import {
  BlocFlash, composerFlashProfil, estLectureSeule, etatQualificationApplication, etatQualificationInitiative, FlashProfil, nombreCriteresSaisis, okrEnRetard, PERIMETRE_VIDE, profilDe,
  type LecturesFlashProfil, type ProfilFlash, type ResultatCleSuivi,
} from '../src/index.ts'

describe('RG-FLP-01 : profilDe, une personne n’a qu’un profil', () => {
  const directions = { portefeuilles: [], directions: ['Direction commerciale'] }
  it('un rôle, un profil', () => {
    expect(profilDe(['architecte'], PERIMETRE_VIDE)).toBe('architecte')
    expect(profilDe(['decideur'], PERIMETRE_VIDE)).toBe('gouvernance_dsi')
    expect(profilDe(['porteur'], PERIMETRE_VIDE)).toBe('manager_portfolio')
    expect(profilDe(['lecteur'], PERIMETRE_VIDE)).toBe('lecteur_transverse')
  })
  it('lecteur avec une direction dans son périmètre : directeur hors DSI', () => {
    expect(profilDe(['lecteur'], directions)).toBe('directeur_hors_dsi')
  })
  it('plusieurs rôles : le premier de l’ordre architecte > gouvernance > manager > directeur > lecteur', () => {
    expect(profilDe(['lecteur', 'porteur', 'decideur', 'architecte'], directions)).toBe('architecte')
    expect(profilDe(['lecteur', 'porteur', 'decideur'], directions)).toBe('gouvernance_dsi')
    expect(profilDe(['lecteur', 'porteur'], directions)).toBe('manager_portfolio')
    expect(profilDe(['porteur', 'lecteur'], PERIMETRE_VIDE)).toBe('manager_portfolio')
  })
  it('un rôle d’écriture l’emporte sur la direction déclarée ; sans rôle, pas de profil', () => {
    expect(profilDe(['decideur', 'lecteur'], directions)).toBe('gouvernance_dsi')
    expect(profilDe([], directions)).toBeNull()
  })
  it('lecture seule : aucun rôle d’écriture', () => {
    expect(estLectureSeule(['lecteur'])).toBe(true)
    expect(estLectureSeule(['lecteur', 'porteur'])).toBe(false)
    expect(estLectureSeule(['architecte'])).toBe(false)
  })
})

describe('RG-FLP-03 : okrEnRetard', () => {
  const ref = (surcharge: Partial<ResultatCleSuivi> = {}): ResultatCleSuivi => ({
    enjeu: 'ENJ-02', code: 'O1.1', libelle: 'Part des applications à jour', progression: 40, echeance: '2026-12-31', horizon: null, creeLe: '2026-03-10', ...surcharge,
  })
  // Du 1er janvier au 31 décembre 2026 : à la mi-année (2 juillet, jour 182 sur 364), l'attendu est 50 %.
  const MI_ANNEE = '2026-07-02'

  it('progression égale à l’attendue : pas en retard', () => {
    expect(okrEnRetard([ref({ progression: 50 })], MI_ANNEE)).toEqual([])
  })
  it('exactement 10 points de moins : pas en retard ; au-delà : en retard, orange', () => {
    expect(okrEnRetard([ref({ progression: 40 })], MI_ANNEE)).toEqual([])
    expect(okrEnRetard([ref({ progression: 39 })], MI_ANNEE)).toMatchObject([{ enjeu: 'ENJ-02', progression: 39, rouge: false }])
  })
  it('rouge seulement si l’écart dépasse 25 points', () => {
    expect(okrEnRetard([ref({ progression: 25 })], MI_ANNEE)[0]?.rouge).toBe(false)
    expect(okrEnRetard([ref({ progression: 24 })], MI_ANNEE)[0]?.rouge).toBe(true)
  })
  it('la trajectoire part du 1er janvier de l’année de création de l’enjeu, pas de sa date de création', () => {
    expect(okrEnRetard([ref({ progression: 39, creeLe: '2026-06-30' })], MI_ANNEE)).toHaveLength(1)
  })
  it('sans échéance du résultat clé, le 31 décembre de l’horizon de l’enjeu', () => {
    expect(okrEnRetard([ref({ echeance: null, horizon: 2026, progression: 39 })], MI_ANNEE)).toHaveLength(1)
    // Horizon 2027, enjeu créé en 2026 : à la mi-2026, un quart du chemin seulement (182 jours sur 730).
    expect(okrEnRetard([ref({ echeance: null, horizon: 2027, progression: 20 })], MI_ANNEE)).toEqual([])
    expect(okrEnRetard([ref({ echeance: null, horizon: 2027, progression: 10 })], MI_ANNEE)).toHaveLength(1)
  })
  it('échéance dépassée : l’attendu est 100 %', () => {
    expect(okrEnRetard([ref({ progression: 80 })], '2027-02-01')).toMatchObject([{ rouge: false }])
    expect(okrEnRetard([ref({ progression: 60 })], '2027-02-01')).toMatchObject([{ rouge: true }])
  })
  it('sans échéance ni horizon : repli, en retard sous 50 %, rouge sous 30 %', () => {
    const sans = (progression: number): ResultatCleSuivi => ref({ echeance: null, horizon: null, progression })
    expect(okrEnRetard([sans(50)], MI_ANNEE)).toEqual([])
    expect(okrEnRetard([sans(49)], MI_ANNEE)).toMatchObject([{ rouge: false }])
    expect(okrEnRetard([sans(30)], MI_ANNEE)).toMatchObject([{ rouge: false }])
    expect(okrEnRetard([sans(29)], MI_ANNEE)).toMatchObject([{ rouge: true }])
  })
  it('progression nulle (« à mesurer ») ou égale à zéro : jamais en retard', () => {
    expect(okrEnRetard([ref({ progression: null }), ref({ progression: 0 })], '2026-12-01')).toEqual([])
  })
  it('les trois plus en retard, le plus en retard d’abord', () => {
    const l = okrEnRetard([ref({ code: 'A', progression: 30 }), ref({ code: 'B', progression: 5 }), ref({ code: 'C', progression: 20 }), ref({ code: 'D', progression: 1 }), ref({ code: 'E', progression: 45 })], MI_ANNEE)
    expect(l.map((r) => r.code)).toEqual(['D', 'B', 'C'])
  })
})

describe('RG-FLP-04 et RG-FLP-05 : qualification', () => {
  it('initiative : brouillon à qualifier, en qualification en cours, autre statut actif qualifié, clôturée et abandonnée hors compte', () => {
    expect(etatQualificationInitiative('brouillon')).toBe('a_qualifier')
    expect(etatQualificationInitiative('en_qualification')).toBe('en_cours')
    expect(etatQualificationInitiative('en_instruction')).toBe('qualifiee')
    expect(etatQualificationInitiative('en_realisation')).toBe('qualifiee')
    expect(etatQualificationInitiative('cloturee')).toBeNull()
    expect(etatQualificationInitiative('abandonnee')).toBeNull()
  })
  it('application : aucun critère à qualifier, de 1 à 4 en cours, les cinq qualifiée', () => {
    const app = (criteresSaisis: number, adequationFonctionnelle: number | null, santeTechnique: number | null) => ({ criteresSaisis, adequationFonctionnelle, santeTechnique })
    expect(etatQualificationApplication(app(0, null, null))).toBe('a_qualifier')
    for (const n of [1, 2, 3, 4, 5]) expect(etatQualificationApplication(app(n, null, null))).toBe('en_cours')
    // B1 : une note retenue seule ou une seule des deux notes : en cours ; les deux notes retenues : qualifiée, avec ou sans critères (même définition que la fiche et la carte TIME).
    expect(etatQualificationApplication(app(0, 3, null))).toBe('en_cours')
    expect(etatQualificationApplication(app(0, 3, 2))).toBe('qualifiee')
    expect(etatQualificationApplication(app(5, 4, null))).toBe('en_cours')
  })
  it('les critères saisis comptent, un critère nul ou une autre clé non', () => {
    expect(nombreCriteresSaisis({ dette: { valeur: 'faible' }, stabilite: null, completude: { valeur: 'complete' }, architecture: { valeur: 3 } })).toBe(2)
    expect(nombreCriteresSaisis({})).toBe(0)
  })
})

describe('composerFlashProfil', () => {
  const lectures: LecturesFlashProfil = {
    aujourdhui: '2026-11-29', derniereVisite: '2026-11-22', simule: ['perimetre', 'derniere_visite'],
    seances: [
      { date: '2026-12-01', titre: 'Design authority', typeInstance: 'revue_architecture', statut: 'planifiee', decisions: [{ statut: 'soumise' }, { statut: 'acceptee' }] },
      { date: '2026-12-20', titre: 'Trop loin', typeInstance: 'revue_architecture', statut: 'planifiee', decisions: [] },
      { date: '2026-12-03', titre: 'Comité ordre du jour validé', typeInstance: 'comite_dsi', statut: 'ordre_du_jour_valide', decisions: [] },
      { date: '2026-11-30', titre: 'Annulée', typeInstance: 'revue_architecture', statut: 'annulee', decisions: [] },
    ],
    initiatives: [
      { id: 'INI-001', titre: 'Brouillon', statut: 'brouillon', completude: 1, echeance: null },
      { id: 'INI-002', titre: 'En qualif', statut: 'en_qualification', completude: 4, echeance: null },
      { id: 'INI-003', titre: 'Réalisation', statut: 'en_realisation', completude: 10, echeance: '2027-T2' },
      { id: 'INI-004', titre: 'Close', statut: 'cloturee', completude: 10, echeance: null },
    ],
    applications: [{ id: 'APP-001', titre: 'A', criteresSaisis: 0, adequationFonctionnelle: null, santeTechnique: null }, { id: 'APP-002', titre: 'B', criteresSaisis: 3, adequationFonctionnelle: null, santeTechnique: null }, { id: 'APP-003', titre: 'C', criteresSaisis: 5, adequationFonctionnelle: 3, santeTechnique: 4 }],
    aArbitrer: [{ adr: 'ADR-001', titre: 'Choix', attenteJours: 40, initiative: 'INI-003' }],
    decisionsAArbitrer: { total: 1, plusDe30Jours: 1 }, couvertureGaps: { couverts: 1, total: 4 }, dette: { assumee: 1, subie: 2, enResorption: 0 },
    ncOuvertes: [{ id: 'NC-002', titre: 'Mineure', gravite: 'mineure' }, { id: 'NC-001', titre: 'Majeure', gravite: 'majeure' }],
    resultatsCles: [{ enjeu: 'ENJ-02', code: 'O1.1', libelle: 'Part à jour', progression: 10, echeance: '2026-12-31', horizon: null, creeLe: '2026-02-01' }],
    budget: [{ libelle: 'Digital', enveloppe: 1000, retenu: 400 }, { libelle: 'Données', enveloppe: 500, retenu: 600 }],
    ecarts: [{ libelle: 'Digital', ecart: -2500 }, { libelle: 'Données', ecart: null }],
    decisionsRecentes: [
      { id: 'ADR-009', titre: 'Récente', statut: 'acceptee', dateDecision: '2026-11-25' },
      { id: 'ADR-008', titre: 'Ancienne', statut: 'acceptee', dateDecision: '2026-11-01' },
    ],
    enjeuxServis: [{ id: 'ENJ-02', code: 'O1.1', titre: 'Distribution', progression: 10 }], nombreEnjeuxOperationnels: 3,
    montantsInitiatives: [{ initiative: 'INI-003', totalExercice: 120_000 }, { initiative: 'INI-099', totalExercice: 5 }],
  }
  const perimetre = { type: 'si', libelle: '' } as const
  const composer = (profil: ProfilFlash) => composerFlashProfil(lectures, profil, perimetre)

  it('chaque profil donne une sortie conforme au schéma, quatre tuiles et sa lecture seule', () => {
    for (const profil of ['architecte', 'gouvernance_dsi', 'manager_portfolio', 'directeur_hors_dsi', 'lecteur_transverse'] as const) {
      const f = composer(profil)
      expect(FlashProfil.safeParse(f).success, profil).toBe(true)
      expect(f.blocs.every((b) => BlocFlash.safeParse(b).success)).toBe(true)
      expect(f.tuiles).toHaveLength(4)
      expect(f.lectureSeule).toBe(profil === 'directeur_hors_dsi' || profil === 'lecteur_transverse')
      expect(f.derniereVisite).toBe('2026-11-22')
      expect(f.simule).toEqual(['perimetre', 'derniere_visite'])
    }
  })
  it('une séance qui a une revue d\'engagement inscrite sans décision soumise compte parmi ses points à préparer (UX-E21, § 2.9)', () => {
    const avec = { ...lectures, seances: lectures.seances.map((x) => (x.date === '2026-12-03' ? { ...x, revuesSansDecision: 2 } : x)) }
    const f = composerFlashProfil(avec, 'architecte', perimetre)
    const bloc = f.blocs.find((b) => b.code === 'echeances')
    expect(bloc).toMatchObject({ lignes: [{ date: '2026-12-01', preparer: { code: 'a_arbitrer', n: 1 } }, { date: '2026-12-03', preparer: { code: 'a_arbitrer', n: 2 } }] })
  })
  it('architecte : échéances de la semaine seulement, qualification, OKR en retard, changements depuis la dernière visite', () => {
    const f = composer('architecte')
    expect(f.tuiles.map((t) => [t.code, t.valeur])).toEqual([['echeances', 2], ['initiatives_a_qualifier', 1], ['applications_a_qualifier', 1], ['budget_engage', 1000]])
    expect(f.tuiles[0]?.precision).toEqual({ code: 'dont_demain', n: 0 })
    const bloc = (code: string) => f.blocs.find((b) => b.code === code)
    expect(bloc('echeances')).toMatchObject({ type: 'echeances', lignes: [{ date: '2026-12-01', preparer: { code: 'a_arbitrer', n: 1 } }, { date: '2026-12-03', objet: 'Comité ordre du jour validé' }] })
    expect(bloc('okr_en_retard')).toMatchObject({ lignes: [{ id: 'ENJ-02', pastille: { code: 'progression_retard', n: 10, couleur: 'ecart' } }] })
    expect(bloc('non_conformites')).toMatchObject({ lignes: [{ id: 'NC-001' }, { id: 'NC-002' }] })
    expect(bloc('changements')).toMatchObject({ lignes: [{ id: 'ADR-009' }] })
    const qualification = bloc('qualification')
    expect(qualification?.type === 'barres' && qualification.lignes.map((l) => l.segments.map((s) => s.valeur))).toEqual([[1, 1, 1], [1, 1, 1]])
  })
  it('changements : créations, NC ouvertes, séances tenues et portes franchies depuis la dernière visite, les plus récentes d\'abord', () => {
    const avec: LecturesFlashProfil = {
      ...lectures,
      nouveautes: [
        { id: 'INI-050', titre: 'Nouvelle', nature: 'initiative_creee', date: '2026-11-25' },
        { id: 'NC-009', titre: 'Écart', nature: 'nc_ouverte', date: '2026-11-27' },
        { id: 'INS-1', titre: 'Comité', nature: 'seance_tenue', date: '2026-11-20' },
        { id: 'REV-1', titre: 'Porte A', nature: 'porte_franchie', date: '2026-11-28', chemin: '/fiches/INI-001?onglet=gouvernance' },
      ],
    }
    const bloc = composerFlashProfil(avec, 'architecte', perimetre).blocs.find((b) => b.code === 'changements')
    const lignes = bloc?.type === 'liste' ? bloc.lignes : []
    const ids = lignes.map((x) => x.id)
    expect(ids).toEqual(['REV-1', 'NC-009', 'ADR-009', 'INI-050'])
    expect(lignes[0]?.lien?.chemin).toBe('/fiches/INI-001?onglet=gouvernance')
  })
  it('E22 : une séance à tenir dont la date est passée reste dans les échéances, en tête, « non tenue »', () => {
    const avec: LecturesFlashProfil = { ...lectures, seances: [...lectures.seances, { date: '2026-11-25', titre: 'Oubliée', typeInstance: 'comite_dsi', statut: 'planifiee', decisions: [] }, { date: '2026-11-24', titre: 'Close', typeInstance: 'comite_dsi', statut: 'close', decisions: [] }] }
    const bloc = composerFlashProfil(avec, 'architecte', perimetre).blocs.find((b) => b.code === 'echeances')
    const lignes = bloc?.type === 'echeances' ? bloc.lignes : []
    expect(lignes[0]).toMatchObject({ date: '2026-11-25', objet: 'Oubliée', preparer: { code: 'non_tenue', couleur: 'ecart' } })
    expect(lignes.map((x) => x.objet)).not.toContain('Close')
  })
  it('gouvernance : tuile des décisions et dette ; budget par portefeuille', () => {
    const f = composer('gouvernance_dsi')
    expect(f.tuiles[1]).toMatchObject({ code: 'decisions_a_arbitrer', valeur: 1, precision: { code: 'dont_plus_30', n: 1 } })
    expect(f.blocs.find((b) => b.code === 'dette')).toMatchObject({ type: 'dette', dette: { assumee: 1, subie: 2, enResorption: 0 }, lignes: [{ id: 'NC-001' }] })
    expect(f.blocs.find((b) => b.code === 'budget_par_portefeuille')).toMatchObject({ lignes: [{ libelle: 'Digital', montants: { engage: 400, enveloppe: 1000 } }, { libelle: 'Données', segments: [{ valeur: 600 }, { valeur: 0 }] }] })
  })
  it('manager : lien « donner son avis » sur les décisions', () => {
    const decisions = composer('manager_portfolio').blocs.find((b) => b.code === 'decisions_avis')
    expect(decisions).toMatchObject({ lignes: [{ lien: { cle: 'donner_avis', chemin: '/fiches/ADR-001' }, pastille: { code: 'jours_ancienne', n: 40, couleur: 'ecart' } }] })
  })
  it('lecture seule : aucun lien d’action, « consulter » à la place', () => {
    const actions = ['arbitrer', 'qualifier', 'poursuivre', 'donner_avis', 'ordre_du_jour']
    for (const profil of ['directeur_hors_dsi', 'lecteur_transverse'] as const) {
      const liens = composer(profil).blocs.flatMap((b) => [b.lien, ...b.lignes.map((l) => l.lien)])
      expect(liens.filter((l) => l !== null && actions.includes(l.cle)), profil).toEqual([])
    }
  })
  it('lecteur : la couverture des gaps est un pourcentage arrondi servi par le serveur', () => {
    expect(composer('lecteur_transverse').tuiles.find((t) => t.code === 'couverture_gaps')).toMatchObject({ format: 'pourcentage', valeur: 25, precision: { n: 3 } })
  })
  it('directeur : budget des initiatives chiffrées et enjeux servis', () => {
    const f = composer('directeur_hors_dsi')
    expect(f.tuiles.find((t) => t.code === 'budget_initiatives')).toMatchObject({ valeur: 120_000, precision: { code: 'initiatives_chiffrees', n: 1 } })
    expect(f.tuiles.find((t) => t.code === 'enjeux_servis')).toMatchObject({ valeur: 1, sur: 3, format: 'fraction' })
  })
})
