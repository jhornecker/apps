import { describe, expect, it } from 'vitest'
import {
  ajouterMois, Application, comparerParc, CriteresNotation, daterLivraisons, ecartTime, etatRevue, fusionnerSeuils, marquesNotation, modeEffectif, niveauFinDeSupport,
  noteProposee, ParametrageNotation, prioriteRefonte, retenirNote, sansNotationVide, SEUILS_NOTATION_PAR_DEFAUT, SeuilsNotation, signauxLivraison, timePropose,
  type EntreesProposition, type SignalRevue,
  figerRevueImplicite, retenueImportee,
} from '../src/index.ts'

// Données fictives inspirées de la maquette (APP-002 « Portail distributeurs »).
const trace = { provenance: 'saisi', par: 'a.durand', le: '2026-12-01' } as const
const criteres = (c: Record<string, string>): CriteresNotation =>
  CriteresNotation.parse(Object.fromEntries(Object.entries(c).map(([k, valeur]) => [k, { valeur, ...trace }])))
const entrees = (c: Record<string, string> = {}, finDeSupport: EntreesProposition['finDeSupport'] = null, noteArchitecture: number | null = null): EntreesProposition => ({ criteres: criteres(c), finDeSupport, noteArchitecture })

describe('UX-E10-F01 : note proposée', () => {
  it('fin de support seule (moins de 2 ans) : 3, moyenne de 1 critère', () => {
    expect(noteProposee('sante', entrees({}, 'moins_de_2_ans'))).toEqual({ note: 3, moyenne: 3, comptes: [{ critere: 'fin_support', valeur: 3 }], plafonnee: false, criteresAuPlusBas: [] })
  })

  it('fin 3, dette forte, stabilité bonne, architecture 4 : moyenne 3,25 → 3, plafonnée à 2', () => {
    const p = noteProposee('sante', entrees({ dette: 'forte', stabilite: 'bonne' }, 'moins_de_2_ans', 4))
    expect(p).toMatchObject({ note: 2, moyenne: 3.25, plafonnee: true, criteresAuPlusBas: ['dette'] })
    expect(p.comptes.map((c) => c.critere)).toEqual(['fin_support', 'dette', 'stabilite', 'architecture'])
  })

  it('adéquation : partielle et moyenne → 3 ; complète et moyenne → 4 sans plafond ; vide → null', () => {
    expect(noteProposee('adequation', entrees({ completude: 'partielle', satisfaction: 'moyenne' })).note).toBe(3)
    expect(noteProposee('adequation', entrees({ completude: 'complete', satisfaction: 'moyenne' }))).toMatchObject({ note: 4, moyenne: 4, plafonnee: false })
    expect(noteProposee('adequation', entrees())).toEqual({ note: null, moyenne: null, comptes: [], plafonnee: false, criteresAuPlusBas: [] })
  })

  it('arrondi demi vers le haut : 3,5 → 4 ; 2,5 → 3 (pas de critère au plus bas)', () => {
    expect(noteProposee('sante', entrees({ dette: 'faible' }, null, 2)).note).toBe(4) // (5 + 2) / 2 = 3,5
    expect(noteProposee('sante', entrees({ dette: 'moyenne' }, null, 2)).note).toBe(3) // (3 + 2) / 2 = 2,5
  })

  it('plafond : chaque critère au plus bas plafonne son axe à 2', () => {
    const cas: [Parameters<typeof noteProposee>[0], EntreesProposition][] = [
      ['sante', entrees({ dette: 'faible', stabilite: 'mauvaise' }, 'supportee')],
      ['sante', entrees({ dette: 'faible' }, 'hors_support', 5)],
      ['sante', entrees({ dette: 'faible', stabilite: 'bonne' }, null, 1)],
      ['sante', entrees({ dette: 'forte', stabilite: 'bonne' }, 'supportee')],
      ['adequation', entrees({ completude: 'insuffisante', satisfaction: 'bonne', contournements: 'aucun' })],
      ['adequation', entrees({ completude: 'complete', satisfaction: 'mauvaise', contournements: 'aucun' })],
      ['adequation', entrees({ completude: 'complete', satisfaction: 'bonne', contournements: 'nombreux' })],
    ]
    for (const [axe, e] of cas) expect(noteProposee(axe, e)).toMatchObject({ note: 2, plafonnee: true })
  })

  it('plafond sans effet sous 2 : signalé au plus bas, pas plafonnée', () => {
    expect(noteProposee('sante', entrees({ dette: 'forte' }))).toMatchObject({ note: 1, plafonnee: false, criteresAuPlusBas: ['dette'] })
  })

  it('les critères d\'un axe n\'entrent pas dans l\'autre', () => {
    expect(noteProposee('adequation', entrees({ dette: 'forte' }, 'hors_support', 1)).note).toBeNull()
  })

  it('fin de support : bornes (aujourd\'hui, 24 mois pile)', () => {
    expect(niveauFinDeSupport('2026-12-05', '2026-12-06')).toBe('hors_support')
    expect(niveauFinDeSupport('2026-12-06', '2026-12-06')).toBe('moins_de_2_ans')
    expect(niveauFinDeSupport('2028-12-05', '2026-12-06')).toBe('moins_de_2_ans')
    expect(niveauFinDeSupport('2028-12-06', '2026-12-06')).toBe('supportee')
  })

  it('application : se lit sans champ de notation ; un nombre d\'utilisateurs ne change aucune note', () => {
    const base = { id: 'APP-002', type: 'application', statut: 'actuelle', nature: 'developpement', hebergement: 'cloud', criticite: 'haute', titre: 'Portail distributeurs', creeLe: '2026-01-01', creePar: 'a', modifieLe: '2026-01-01', modifiePar: 'a', santeTechnique: 3 }
    const app = Application.parse(base)
    expect(app).toMatchObject({ criteres: { dette: null }, nombreUtilisateurs: null, retenueSante: null, revueNotationLe: null, santeTechnique: 3 })
    const avec = Application.parse({ ...base, nombreUtilisateurs: { valeur: 1400, ...trace } })
    expect(noteProposee('sante', { criteres: avec.criteres, finDeSupport: null, noteArchitecture: null })).toEqual(noteProposee('sante', { criteres: app.criteres, finDeSupport: null, noteArchitecture: null }))
  })

  it('un critère hors énumération est refusé', () => {
    expect(CriteresNotation.safeParse({ dette: { valeur: 'enorme', ...trace } }).success).toBe(false)
  })
})

describe('UX-E10-F02 : note retenue, TIME, priorité', () => {
  it('modes et refus', () => {
    expect(retenirNote('sante', { mode: 'proposee' }, 4)).toEqual({ ok: true, valeur: 4 })
    expect(retenirNote('sante', { mode: 'proposee' }, null)).toMatchObject({ ok: false, erreur: { detail: 'note_proposee_absente', chemin: 'sante' } })
    expect(retenirNote('sante', { mode: 'forcee', note: 3 }, 4)).toEqual({ ok: true, valeur: 3 })
    expect(retenirNote('sante', { mode: 'forcee', note: 4 }, 4)).toMatchObject({ ok: false, erreur: { detail: 'note_egale_proposee' } })
    expect(retenirNote('sante', { mode: 'forcee', note: 3 }, null)).toMatchObject({ ok: false, erreur: { detail: 'note_proposee_absente' } })
    expect(retenirNote('adequation', { mode: 'manuelle', note: 2 }, null)).toEqual({ ok: true, valeur: 2 })
    expect(retenirNote('adequation', { mode: 'manuelle', note: 2 }, 3)).toMatchObject({ ok: false, erreur: { detail: 'note_proposee_presente' } })
    for (const note of [0, 6, 2.5, undefined]) expect(retenirNote('sante', { mode: 'manuelle', note }, null)).toMatchObject({ ok: false, erreur: { detail: 'note_invalide' } })
  })

  it('mode effectif : manuelle implicite pour une note d\'avant l\'epic', () => {
    expect(modeEffectif(3, null)).toEqual({ mode: 'manuelle', implicite: true })
    expect(modeEffectif(3, { mode: 'forcee' })).toEqual({ mode: 'forcee', implicite: false })
    expect(modeEffectif(null, null)).toEqual({ mode: null, implicite: false })
  })

  it('TIME proposé sur les quatre quadrants, nul si une note manque ; écart', () => {
    expect(timePropose(3, 3)).toBe('invest')
    expect(timePropose(3, 2)).toBe('migrate')
    expect(timePropose(2, 3)).toBe('tolerate')
    expect(timePropose(2, 1)).toBe('eliminate')
    expect(timePropose(null, 3)).toBeNull()
    expect(ecartTime('migrate', 'eliminate')).toBe(true)
    expect(ecartTime('migrate', 'migrate')).toBe(false)
    expect(ecartTime(null, 'invest')).toBe(false)
    expect(ecartTime('invest', null)).toBe(false)
  })

  it('marques : M, ✎, forcée sans motif', () => {
    expect(marquesNotation({ mode: 'forcee', motif: null }, { mode: 'proposee', motif: null })).toEqual({ placeeALaMain: false, forcee: true, sansMotif: true })
    expect(marquesNotation({ mode: 'forcee', motif: 'Montée de version planifiée' }, { mode: 'manuelle', motif: null })).toEqual({ placeeALaMain: true, forcee: true, sansMotif: false })
    expect(marquesNotation({ mode: null, motif: null }, { mode: null, motif: null })).toEqual({ placeeALaMain: false, forcee: false, sansMotif: false })
  })

  it('priorité de refonte aux bornes', () => {
    const s = SEUILS_NOTATION_PAR_DEFAUT
    expect(prioriteRefonte(2, 2100, s)).toBe('haute')
    expect(prioriteRefonte(2, 1000, s)).toBe('haute')
    expect(prioriteRefonte(2, 999, s)).toBe('moyenne')
    expect(prioriteRefonte(2, 850, s)).toBe('moyenne')
    expect(prioriteRefonte(3, 300, s)).toBe('moyenne')
    expect(prioriteRefonte(3, 299, s)).toBe('basse')
    expect(prioriteRefonte(3, null, s)).toBe('basse')
    expect(prioriteRefonte(4, 5000, s)).toBeNull()
    expect(prioriteRefonte(null, 5000, s)).toBeNull()
  })

  it('priorité de refonte avec des seuils modifiés', () => {
    const s = SeuilsNotation.parse({ prioriteRefonte: { adequationMax: 4, utilisateursHaute: 500, utilisateursMoyenne: 100 } })
    expect(prioriteRefonte(4, 500, s)).toBe('haute')
    expect(prioriteRefonte(4, 100, s)).toBe('moyenne')
    expect(prioriteRefonte(5, 500, s)).toBeNull()
  })

  it('tri du parc : priorité décroissante, puis utilisateurs décroissants', () => {
    const lignes = [
      { id: 'APP-003', priorite: null, utilisateurs: 5000 },
      { id: 'APP-001', priorite: 'moyenne', utilisateurs: 850 },
      { id: 'APP-006', priorite: 'haute', utilisateurs: 2100 },
      { id: 'APP-004', priorite: 'moyenne', utilisateurs: 900 },
      { id: 'APP-009', priorite: 'basse', utilisateurs: null },
    ] as const
    expect(lignes.toSorted(comparerParc).map((l) => l.id)).toEqual(['APP-006', 'APP-004', 'APP-001', 'APP-009', 'APP-003'])
  })

  it('seuils : défauts, seuil manquant = défaut, incohérence refusée, fusion partielle', () => {
    expect(SEUILS_NOTATION_PAR_DEFAUT).toEqual({ prioriteRefonte: { adequationMax: 3, utilisateursHaute: 1000, utilisateursMoyenne: 300 }, delaiRevueMois: 12, horizonFinSupportMois: 6, synchronisationAuto: true })
    expect(fusionnerSeuils(SEUILS_NOTATION_PAR_DEFAUT, { synchronisationAuto: false })).toMatchObject({ ok: true, valeur: { synchronisationAuto: false, delaiRevueMois: 12 } })
    expect(fusionnerSeuils(SEUILS_NOTATION_PAR_DEFAUT, { synchronisationAuto: 'non' })).toMatchObject({ ok: false })
    expect(SeuilsNotation.parse({ delaiRevueMois: 6 })).toEqual({ ...SEUILS_NOTATION_PAR_DEFAUT, delaiRevueMois: 6 })
    expect(ParametrageNotation.parse({ prioriteRefonte: { utilisateursHaute: 2000 } }).seuils.prioriteRefonte).toEqual({ adequationMax: 3, utilisateursHaute: 2000, utilisateursMoyenne: 300 })
    expect(SeuilsNotation.safeParse({ prioriteRefonte: { utilisateursHaute: 100, utilisateursMoyenne: 300 } }).success).toBe(false)
    expect(fusionnerSeuils(SEUILS_NOTATION_PAR_DEFAUT, { prioriteRefonte: { utilisateursMoyenne: 400 } })).toEqual({ ok: true, valeur: { ...SEUILS_NOTATION_PAR_DEFAUT, prioriteRefonte: { adequationMax: 3, utilisateursHaute: 1000, utilisateursMoyenne: 400 } } })
    expect(fusionnerSeuils(SEUILS_NOTATION_PAR_DEFAUT, { prioriteRefonte: { utilisateursMoyenne: 2000 } })).toMatchObject({ ok: false, erreur: { detail: 'seuils_incoherents' } })
    // Bornes de la maquette 08 : moyenne strictement sous la haute, au moins 1 ; revue 1..60 mois ; fin de support 0..36 mois.
    expect(fusionnerSeuils(SEUILS_NOTATION_PAR_DEFAUT, { prioriteRefonte: { utilisateursMoyenne: 1000 } })).toMatchObject({ ok: false, erreur: { detail: 'seuils_incoherents' } })
    expect(fusionnerSeuils(SEUILS_NOTATION_PAR_DEFAUT, { prioriteRefonte: { utilisateursMoyenne: 0 } })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
    expect(fusionnerSeuils(SEUILS_NOTATION_PAR_DEFAUT, { delaiRevueMois: 60, horizonFinSupportMois: 36 }).ok).toBe(true)
    expect(fusionnerSeuils(SEUILS_NOTATION_PAR_DEFAUT, { delaiRevueMois: 61 }).ok).toBe(false)
    expect(fusionnerSeuils(SEUILS_NOTATION_PAR_DEFAUT, { horizonFinSupportMois: 37 }).ok).toBe(false)
    expect(fusionnerSeuils(SEUILS_NOTATION_PAR_DEFAUT, { delaiRevueMois: 0 })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide', chemin: 'delaiRevueMois' } })
    expect(fusionnerSeuils(SEUILS_NOTATION_PAR_DEFAUT, { inconnu: 1 })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
  })
})

describe('UX-E10-F03 : à revoir', () => {
  const app = (s: Partial<{ santeTechnique: number | null; adequationFonctionnelle: number | null; revueNotationLe: string | null; modifieLe: string }> = {}) =>
    ({ santeTechnique: 3, adequationFonctionnelle: 3, revueNotationLe: '2025-12-06', modifieLe: '2026-01-15', ...s })
  const revue = (a: ReturnType<typeof app>, aujourdhui: string, evenements: SignalRevue[] = [], finDeSupport: { le: string; ref: string | null } | null = null, seuils = SEUILS_NOTATION_PAR_DEFAUT) =>
    etatRevue({ app: a, evenements, finDeSupport, aujourdhui, seuils })

  it('ajouterMois : fin de mois bornée, mois négatifs', () => {
    expect(ajouterMois('2026-01-31', 1)).toBe('2026-02-28')
    expect(ajouterMois('2027-12-06', -6)).toBe('2027-06-06')
    expect(ajouterMois('2025-12-06', 12)).toBe('2026-12-06')
    expect(ajouterMois('2024-02-29', 12)).toBe('2025-02-28')
  })

  it('revue planifiée : 12 mois pile à jour, le lendemain à revoir', () => {
    expect(revue(app(), '2026-12-06')).toMatchObject({ statut: 'a_jour', aRevoir: false, prochaineRevue: '2026-12-06', motifs: [] })
    expect(revue(app(), '2026-12-07')).toMatchObject({ statut: 'a_revoir', motifs: [{ motif: 'revue_planifiee', ref: null, le: '2026-12-06' }] })
    expect(revue(app({ revueNotationLe: '2025-09-14' }), '2026-12-06').aRevoir).toBe(true)
  })

  it('délai de revue modifié', () => {
    const seuils = SeuilsNotation.parse({ delaiRevueMois: 6 })
    expect(revue(app({ revueNotationLe: '2026-06-01' }), '2026-12-06', [], null, seuils).aRevoir).toBe(true)
  })

  it('application non notée : à noter, jamais à revoir', () => {
    expect(revue(app({ santeTechnique: null, adequationFonctionnelle: null, revueNotationLe: null }), '2030-01-01', [{ motif: 'livraison', ref: 'INI-014', le: '2029-01-01' }])).toEqual({ statut: 'a_noter', aRevoir: false, revueLe: null, revueImplicite: false, prochaineRevue: null, motifs: [] })
  })

  it('application notée avant l\'epic : la date de revue est la dernière modification de la fiche', () => {
    const r = revue(app({ revueNotationLe: null, modifieLe: '2026-03-10' }), '2026-12-06')
    expect(r).toMatchObject({ statut: 'a_jour', revueLe: '2026-03-10', revueImplicite: true, prochaineRevue: '2027-03-10' })
    expect(revue(app({ revueNotationLe: null, modifieLe: '2025-11-01' }), '2026-12-06').aRevoir).toBe(true)
  })

  it('livraison : antérieure ou égale à la revue sans effet ; postérieure à revoir ; future ignorée', () => {
    const a = app({ revueNotationLe: '2026-12-03' })
    expect(revue(a, '2026-12-06', [{ motif: 'livraison', ref: 'INI-014', le: '2026-11-28' }]).aRevoir).toBe(false)
    expect(revue(a, '2026-12-06', [{ motif: 'livraison', ref: 'INI-014', le: '2026-12-03' }]).aRevoir).toBe(false)
    expect(revue(a, '2026-12-08', [{ motif: 'livraison', ref: 'INI-014', le: '2026-12-08' }])).toMatchObject({ aRevoir: true, motifs: [{ motif: 'livraison', ref: 'INI-014' }] })
    expect(revue(a, '2026-12-06', [{ motif: 'livraison', ref: 'INI-014', le: '2026-12-08' }]).aRevoir).toBe(false)
  })

  it('fin de support : 10 mois non, 6 mois pile non, moins de 6 mois oui ; revue après la naissance du signal l\'éteint', () => {
    const a = app({ revueNotationLe: '2026-12-01' })
    expect(revue(a, '2026-12-06', [], { le: '2027-10-01', ref: 'java@11' }).aRevoir).toBe(false)
    expect(revue(a, '2026-12-06', [], { le: '2027-06-06', ref: 'java@11' }).aRevoir).toBe(false)
    expect(revue(a, '2026-12-06', [], { le: '2027-06-05', ref: 'java@11' })).toMatchObject({ aRevoir: true, motifs: [{ motif: 'fin_support', ref: 'java@11', le: '2026-12-05' }] })
    expect(revue(app({ revueNotationLe: '2026-12-06' }), '2026-12-06', [], { le: '2027-06-05', ref: 'java@11' }).aRevoir).toBe(false)
  })

  it('motifs triés du plus récent au plus ancien', () => {
    const r = revue(app({ revueNotationLe: '2025-01-01' }), '2026-12-06', [{ motif: 'livraison', ref: 'INI-001', le: '2026-02-01' }, { motif: 'livraison', ref: 'INI-002', le: '2026-06-01' }])
    expect(r.motifs.map((m) => m.ref ?? m.motif)).toEqual(['INI-002', 'INI-001', 'revue_planifiee'])
  })

  const ini = (s: object = {}) => ({ id: 'INI-014', statut: 'en_realisation', validation: 'en_realisation', livreeLe: null as string | null, liens: [] as { type: string; cible: string }[], lots: [] as { id: string; statut: string; livreLe: string | null; liens: { type: string; cible: string }[] }[], ...s })

  it('daterLivraisons : au passage seulement, jamais à la création, jamais réécrite', () => {
    expect(daterLivraisons(ini(), ini({ statut: 'cloturee' }), '2026-12-08').livreeLe).toBe('2026-12-08')
    expect(daterLivraisons(ini(), ini({ validation: 'livree' }), '2026-12-08').livreeLe).toBe('2026-12-08')
    expect(daterLivraisons(null, ini({ statut: 'cloturee' }), '2026-12-08').livreeLe).toBeNull()
    expect(daterLivraisons(ini({ statut: 'cloturee' }), ini({ statut: 'cloturee' }), '2026-12-08').livreeLe).toBeNull()
    expect(daterLivraisons(ini({ statut: 'cloturee', livreeLe: '2026-01-01' }), ini({ statut: 'cloturee', livreeLe: '2026-01-01' }), '2026-12-08').livreeLe).toBe('2026-01-01')
    const sansChangement = ini({ titre: 'x' })
    expect(daterLivraisons(ini(), sansChangement, '2026-12-08')).toBe(sansChangement)
  })

  it('daterLivraisons : lot qui passe livré ; lot nouveau déjà livré non daté', () => {
    const lot = (statut: string, livreLe: string | null = null) => ({ id: 'INI-014-L1', statut, livreLe, liens: [] })
    expect(daterLivraisons(ini({ lots: [lot('en_cours')] }), ini({ lots: [lot('livre')] }), '2026-12-08').lots[0]?.livreLe).toBe('2026-12-08')
    expect(daterLivraisons(ini(), ini({ lots: [lot('livre')] }), '2026-12-08').lots[0]?.livreLe).toBeNull()
  })

  it('signauxLivraison : initiative, lot avec et sans « touche » propre', () => {
    const touche = (cible: string) => ({ type: 'touche', cible })
    const i = ini({
      livreeLe: '2026-12-08', liens: [touche('APP-002')],
      lots: [
        { id: 'INI-014-L1', statut: 'livre', livreLe: '2026-11-01', liens: [] },
        { id: 'INI-014-L2', statut: 'livre', livreLe: '2026-11-15', liens: [touche('APP-007')] },
      ],
    })
    expect(signauxLivraison('APP-002', [i]).map((s) => s.ref)).toEqual(['INI-014', 'INI-014-L1'])
    expect(signauxLivraison('APP-007', [i]).map((s) => s.ref)).toEqual(['INI-014', 'INI-014-L2'])
    expect(signauxLivraison('APP-999', [i])).toEqual([])
  })
})

describe('audit L1 : note importée et date de revue figée', () => {
  it('retenueImportee : proposée égale, différente, absente', () => {
    const base = { motif: null, provenance: 'importe', par: 'a.durand', le: '2026-12-06' }
    expect(retenueImportee(3, 3, 'a.durand', '2026-12-06')).toEqual({ mode: 'proposee', proposee: 3, ...base })
    expect(retenueImportee(4, 3, 'a.durand', '2026-12-06')).toEqual({ mode: 'forcee', proposee: 3, ...base })
    expect(retenueImportee(4, null, 'a.durand', '2026-12-06')).toEqual({ mode: 'manuelle', proposee: null, ...base })
  })

  it('figerRevueImplicite : seulement notée avant et après, sans revue posée', () => {
    const app = { santeTechnique: 3, adequationFonctionnelle: null, revueNotationLe: null, modifieLe: '2025-03-01' }
    expect(figerRevueImplicite(app, { ...app, modifieLe: '2026-12-06' }).revueNotationLe).toBe('2025-03-01')
    expect(figerRevueImplicite(null, app).revueNotationLe).toBeNull()
    expect(figerRevueImplicite({ ...app, revueNotationLe: '2026-01-01' }, { ...app, revueNotationLe: '2026-01-01' }).revueNotationLe).toBe('2026-01-01')
    expect(figerRevueImplicite(app, { ...app, revueNotationLe: '2026-12-06' }).revueNotationLe).toBe('2026-12-06')
    expect(figerRevueImplicite({ ...app, santeTechnique: null }, app).revueNotationLe).toBeNull()
    expect(figerRevueImplicite(app, { ...app, santeTechnique: null }).revueNotationLe).toBeNull()
  })
})

describe('fichier : clés de notation omises tant que vides', () => {
  it('application et initiative', () => {
    const vide = sansNotationVide({ type: 'application', criteres: { dette: null, stabilite: null }, nombreUtilisateurs: null, retenueSante: null, retenueAdequation: null, revueNotationLe: null, titre: 'x' })
    expect(vide).toEqual({ type: 'application', titre: 'x' })
    const plein = sansNotationVide({ type: 'application', criteres: { dette: { valeur: 'forte' }, stabilite: null }, revueNotationLe: '2026-12-01' })
    expect(plein).toEqual({ type: 'application', criteres: { dette: { valeur: 'forte' } }, revueNotationLe: '2026-12-01' })
    expect(sansNotationVide({ type: 'initiative', livreeLe: null, lots: [{ id: 'L', livreLe: null }, { id: 'M', livreLe: '2026-01-01' }] })).toEqual({ type: 'initiative', lots: [{ id: 'L' }, { id: 'M', livreLe: '2026-01-01' }] })
  })
})
