import { describe, expect, it } from 'vitest'
import {
  alertesValidation, chiffrageNonFerme, appliquerAvisAccepte, appliquerIssuePorte, ParametragePortefeuilles, ParametrageValidation, PARAMETRAGE_VALIDATION_PAR_DEFAUT, attendusDerives, etatPorte, joursEntre, losangesDePorte,
  maturiteChiffrage, porteBAtteinte, refusAcceptationPorte, refusFranchissement, scoreAttendus, validationApresPorte, validationDepuisStatut, verifierLivraison, issuePermise, Initiative,
  type AttenduPorte, type DateIso, type DecisionId, type IssuePorte,
} from '../src/index.ts'
import { INITIATIVE } from './fixtures/exemples.ts'

const ini = (surcharge: object = {}) => Initiative.parse({ ...INITIATIVE, ...surcharge })
const DEC = 'DEC-031' as DecisionId
const PARAM = PARAMETRAGE_VALIDATION_PAR_DEFAUT
const AUJ = '2026-12-01'

describe('cycle de validation : valeurs par défaut et lecture tolérante (RG-GAT-01)', () => {
  it('une initiative sans cycle est une idée, sans porte tranchée, sans complexité', () => {
    const i = ini()
    expect(i.validation).toBe('idee')
    expect(i.portes.a).toMatchObject({ decision: null, issue: null, franchieLe: null, prevue: null, instance: null, attendus: [] })
    expect(i.portes.b).toMatchObject({ avisArchi: null, avis: null })
    expect([i.complexite, i.complexiteProposee, i.complexiteValidePar]).toEqual([null, null, null])
  })
  it('rejette un cycle ou une porte inconnus', () => {
    expect(Initiative.safeParse({ ...INITIATIVE, validation: 'pause' }).success).toBe(false)
    expect(Initiative.safeParse({ ...INITIATIVE, portes: { c: {} } }).success).toBe(false)
  })
  it('étape d\'instruction → cycle : brouillon idée, instruction avant-projet, réalisation, clôturée livrée, abandonnée', () => {
    expect(['brouillon', 'en_qualification', 'en_instruction', 'en_arbitrage', 'decidee', 'en_realisation', 'cloturee', 'abandonnee', 'inconnue'].map(validationDepuisStatut))
      .toEqual(['idee', 'idee', 'avant_projet', 'avant_projet', 'avant_projet', 'en_realisation', 'livree', 'abandonnee', 'idee'])
  })
})

describe('paramétrage des portes', () => {
  it('défauts de la spec : A 3 issues, B 4 issues avec prérequis avis d\'architecture, trois complexités, instances par défaut', () => {
    expect(PARAM.complexites).toEqual(['simple', 'moyenne', 'complexe'])
    expect(PARAM.portes.a).toMatchObject({ libelle: 'Opportunité', issues: ['go', 'ajourne', 'no_go'], instance: 'comite_portefeuille', prerequis: null })
    expect(PARAM.portes.b).toMatchObject({ libelle: 'Lancement', issues: ['go', 'go_reserves', 'ajourne', 'no_go'], instance: 'comite_dsi', prerequis: 'avis_architecture', trimestresFermes: 2 })
    expect(PARAM.portes.b.attendus).toEqual(['cadrage', 'chiffrage_ferme', 'valeur_declaree', 'hld', 'analyse_secu', 'lots', 'charge_transverse'])
  })
  it('le fichier peut nommer A et B en majuscules, ne renseigner que le libellé : le reste prend le défaut de la porte', () => {
    const p = ParametrageValidation.parse({ portes: { A: { libelle: 'Idée retenue' }, B: { attendus: ['hld'], prerequis: null } }, complexites: ['s', 'm'] })
    expect(p.portes.a).toMatchObject({ libelle: 'Idée retenue', issues: ['go', 'ajourne', 'no_go'], instance: 'comite_portefeuille' })
    expect(p.portes.b).toMatchObject({ libelle: 'Lancement', attendus: ['hld'], prerequis: null, instance: 'comite_dsi' })
    expect(p.complexites).toEqual(['s', 'm'])
  })
  it('le principe des deux portes n\'est pas paramétrable : une troisième porte est ignorée, une issue inconnue refusée', () => {
    expect(Object.keys(ParametrageValidation.parse({ portes: { c: { libelle: 'x' } } }).portes)).toEqual(['a', 'b'])
    expect(ParametrageValidation.safeParse({ portes: { a: { issues: ['peut_etre'] } } }).success).toBe(false)
    expect(ParametrageValidation.safeParse({ complexites: [] }).success).toBe(false)
  })
  it('est porté par le paramétrage des portefeuilles (mêmes défauts)', () => {
    expect(ParametragePortefeuilles.parse({}).portes).toEqual(PARAM.portes)
    expect(issuePermise(PARAM, 'a', 'go_reserves')).toBe(false)
    expect(issuePermise(PARAM, 'b', 'go_reserves')).toBe(true)
  })
})

describe('issue d\'une porte (effet de l\'acceptation)', () => {
  const cas: [string, 'a' | 'b', IssuePorte, string, string][] = [
    ['idee', 'a', 'go', 'avant_projet', 'A go fait avancer'],
    ['avant_projet', 'a', 'ajourne', 'ajournee', 'ajourné'],
    ['avant_projet', 'a', 'no_go', 'abandonnee', 'no-go'],
    ['avant_projet', 'b', 'go', 'en_realisation', 'B go'],
    ['avant_projet', 'b', 'go_reserves', 'en_realisation', 'B go avec réserves'],
    ['avant_projet', 'b', 'ajourne', 'ajournee', 'B ajourné'],
    ['ajournee', 'a', 'go', 'avant_projet', 'reprise après ajournement'],
    ['idee', 'b', 'go', 'en_realisation', 'ordre non respecté : appliqué, jamais refusé'],
    ['en_realisation', 'a', 'go', 'en_realisation', 'une porte A tardive ne fait pas reculer'],
    ['livree', 'b', 'no_go', 'livree', 'livrée : ne bouge plus'],
    ['abandonnee', 'a', 'go', 'abandonnee', 'abandonnée : ne bouge plus'],
  ]
  it.each(cas)('%s + porte %s %s → %s (%s)', (courante, porte, issue, attendu) => {
    expect(validationApresPorte(courante as never, porte, issue)).toBe(attendu)
  })
  it('appliquerIssuePorte renseigne décision, issue, date et cycle sans toucher l\'autre porte', () => {
    const r = appliquerIssuePorte(ini({ validation: 'avant_projet' }), 'b', { decision: DEC, issue: 'go_reserves', date: '2027-01-21' })
    expect(r.validation).toBe('en_realisation')
    expect(r.portes.b).toMatchObject({ decision: DEC, issue: 'go_reserves', franchieLe: '2027-01-21' })
    expect(r.portes.a.decision).toBeNull()
  })
  it('appliquerAvisAccepte remplit le prérequis de la porte B ; le dernier avis remplace le précédent', () => {
    const premier = appliquerAvisAccepte(ini(), { decision: DEC, avis: 'avec_reserves' })
    expect(premier.portes.b).toMatchObject({ avisArchi: DEC, avis: 'avec_reserves' })
    expect(appliquerAvisAccepte(premier, { decision: 'DEC-032' as DecisionId, avis: 'favorable' }).portes.b).toMatchObject({ avisArchi: 'DEC-032', avis: 'favorable' })
  })
  it('seule la livraison depuis la réalisation est directe', () => {
    expect(verifierLivraison({ id: 'INI-001', validation: 'en_realisation' })).toEqual({ ok: true, valeur: 'livree' })
    expect(verifierLivraison({ id: 'INI-001', validation: 'avant_projet' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('score indicatif des attendus (RG-GAT-04)', () => {
  const a = (code: string, statut: AttenduPorte['statut']): AttenduPorte => ({ code: code as never, statut, note: null })
  it('compte les attendus fournis : 4 sur 7 donnent 57 %, les partiels ne comptent pas', () => {
    const attendus = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7']
    expect(scoreAttendus(attendus, [a('a1', 'fourni'), a('a2', 'fourni'), a('a3', 'fourni'), a('a4', 'fourni'), a('a5', 'partiel')])).toEqual({ fournis: 4, total: 7, pourcent: 57 })
  })
  it('sans attendu paramétré : 100 % ; sans rien de déclaré : 0 %', () => {
    expect(scoreAttendus([], [])).toEqual({ fournis: 0, total: 0, pourcent: 100 })
    expect(scoreAttendus(['x', 'y'], [])).toEqual({ fournis: 0, total: 2, pourcent: 0 })
  })
  it('un attendu calculé par le code l\'emporte sur une déclaration', () => {
    expect(scoreAttendus(['valeur'], [a('valeur', 'non_demarre')], { valeur: 'fourni' }).fournis).toBe(1)
  })
  it('valeur, complexité, portefeuille/origine et lots se déduisent des données de l\'initiative', () => {
    expect(attendusDerives(ini())).toMatchObject({ complexite: 'non_demarre', portefeuille_origine: 'non_demarre', lots: 'non_demarre' })
    const riche = ini({ complexiteProposee: 'complexe', portefeuille: 'digital', origine: 'metier', valeur: { valeurAttendue: 'Gain' }, lots: [{ id: 'INI-009-L1', titre: 'x', statut: 'a_planifier' }], compteurLots: 1 })
    expect(attendusDerives(riche)).toEqual({ valeur: 'fourni', valeur_declaree: 'non_demarre', complexite: 'partiel', portefeuille_origine: 'fourni', lots: 'fourni' })
    expect(attendusDerives({ ...riche, complexite: 'complexe' }).complexite).toBe('fourni')
  })
})

describe('valeur déclarée, attendu calculé de la porte B (UX-E08-F02)', () => {
  const quatre = { valeurMetier: 4, urgence: 3, reductionRisque: 2, effetLevier: 5, taille: 3 }
  it('fourni : quatre notes, valeur attendue décrite ou non (décision du 7 décembre 2026) ; partiel : au moins une note ; non démarré sinon', () => {
    expect(attendusDerives(ini({ wsjf: quatre, valeur: { valeurAttendue: 'Image de marque' } })).valeur_declaree).toBe('fourni')
    expect(attendusDerives(ini({ wsjf: quatre, valeur: { valeurAttendue: null } })).valeur_declaree).toBe('fourni')
    expect(attendusDerives(ini({ wsjf: { ...quatre, effetLevier: null } })).valeur_declaree).toBe('partiel')
    expect(attendusDerives(ini({ wsjf: { urgence: 2 }, valeur: { valeurAttendue: 'x' } })).valeur_declaree).toBe('partiel')
    expect(attendusDerives(ini({ valeur: { valeurAttendue: 'Image de marque' } })).valeur_declaree).toBe('non_demarre')
    expect(attendusDerives(ini({ wsjf: { taille: 5 } })).valeur_declaree).toBe('non_demarre')
  })
  it('porte A inchangée ; porte B par défaut : après le chiffrage fermé', () => {
    expect(PARAM.portes.a.attendus).toEqual(['valeur', 'macro_chiffrage', 'complexite', 'archi_simple', 'portefeuille_origine'])
    expect(PARAM.portes.b.attendus).toEqual(['cadrage', 'chiffrage_ferme', 'valeur_declaree', 'hld', 'analyse_secu', 'lots', 'charge_transverse'])
    expect(ParametrageValidation.parse({ portes: { b: { libelle: 'Lancement' } } }).portes.b.attendus).toContain('valeur_declaree')
    // Un paramétrage qui liste ses propres attendus n'est pas complété (F02 Q2, défaut retenu).
    expect(ParametrageValidation.parse({ portes: { b: { attendus: ['hld'] } } }).portes.b.attendus).toEqual(['hld'])
  })
  it('compte dans le score de préparation, sans rien bloquer', () => {
    const b = PARAM.portes.b.attendus
    const sans = attendusDerives(ini())
    const avec = attendusDerives(ini({ wsjf: quatre, valeur: { valeurAttendue: 'x' } }))
    expect(scoreAttendus(b, [], avec).fournis - scoreAttendus(b, [], sans).fournis).toBe(1)
  })
  it('compte dans le score même sans valeur attendue décrite', () => {
    const b = PARAM.portes.b.attendus
    expect(scoreAttendus(b, [], attendusDerives(ini({ wsjf: quatre }))).fournis - scoreAttendus(b, [], attendusDerives(ini())).fournis).toBe(1)
  })
  it('porte B à 10 jours de sa séance, valeur non démarrée : alerte « attendus incomplets »', () => {
    const parametrage = ParametrageValidation.parse({ portes: { b: { attendus: ['valeur_declaree'] } } })
    const proche = { portes: { b: { prevue: '2026-12-11' } } }
    expect(alertesValidation(ini(proche), { aujourdhui: AUJ, parametrage })).toContain('attendus_incomplets_proche')
    expect(alertesValidation(ini({ ...proche, wsjf: quatre, valeur: { valeurAttendue: 'x' } }), { aujourdhui: AUJ, parametrage })).not.toContain('attendus_incomplets_proche')
  })
})

describe('on n\'engage pas sans valeur : porte B franchie seulement avec la valeur déclarée (UX-E08-F02, RG-VPB-06)', () => {
  const quatre = { valeurMetier: 4, urgence: 3, reductionRisque: 2, effetLevier: 5, taille: null }
  it('go et go avec réserves de la porte B refusés sans les quatre notes', () => {
    expect(refusFranchissement(ini(), 'b', 'go')).toBe('valeur_non_declaree')
    expect(refusFranchissement(ini({ wsjf: { ...quatre, urgence: null } }), 'b', 'go_reserves')).toBe('valeur_non_declaree')
  })
  it('permis avec les quatre notes, même sans valeur attendue décrite', () => {
    expect(refusFranchissement(ini({ wsjf: quatre }), 'b', 'go')).toBeNull()
    expect(refusFranchissement(ini({ wsjf: quatre }), 'b', 'go_reserves')).toBeNull()
  })
  it('les autres issues de la porte B et toute issue de la porte A restent libres', () => {
    expect(refusFranchissement(ini(), 'b', 'ajourne')).toBeNull()
    expect(refusFranchissement(ini(), 'b', 'no_go')).toBeNull()
    expect(refusFranchissement(ini(), 'a', 'go')).toBeNull()
  })
  it('acceptation d\'une décision de porte : refusée selon l\'issue du lien ; issue non fixée, rien à annoncer', () => {
    expect(refusAcceptationPorte({ porte: 'b', issue: 'go' }, ini())).toBe('valeur_non_declaree')
    expect(refusAcceptationPorte({ porte: 'b', issue: null }, ini())).toBeNull()
    expect(refusAcceptationPorte({ porte: 'b', issue: 'go' }, ini({ wsjf: quatre }))).toBeNull()
  })
})

describe('alertes de validation (RG-GAT-01 à 03) : jamais bloquantes', () => {
  const alertes = (i: object, extra: object = {}) => alertesValidation(ini(i), { aujourdhui: AUJ, parametrage: PARAM, ...extra })
  it('porte B prévue sans avis d\'architecture accepté : alerte rouge ; avec l\'avis, plus d\'alerte rouge', () => {
    expect(alertes({ portes: { b: { prevue: '2027-06-10' } } })).toContain('porte_b_sans_avis')
    expect(alertes({ portes: { b: { prevue: '2027-06-10', avisArchi: 'DEC-040', avis: 'favorable' } } })).not.toContain('porte_b_sans_avis')
  })
  it('porte B présentée (décision) ou cycle déjà en réalisation sans avis : alerte ; porte B ni prévue ni présentée : aucune', () => {
    expect(alertes({ portes: { b: { decision: DEC } } })).toContain('porte_b_sans_avis')
    expect(alertes({ validation: 'en_realisation' })).toContain('porte_b_sans_avis')
    expect(alertes({})).not.toContain('porte_b_sans_avis')
  })
  it('sans prérequis paramétré, pas d\'alerte d\'avis', () => {
    const sans = ParametrageValidation.parse({ portes: { b: { prerequis: null } } })
    expect(alertesValidation(ini({ portes: { b: { prevue: '2027-06-10' } } }), { aujourdhui: AUJ, parametrage: sans })).not.toContain('porte_b_sans_avis')
  })
  describe('chiffrage non fermé (RG-GAT-03) : budget figé par la porte B, fenêtre de 2 trimestres après la date franchie', () => {
    const SANS = { valeur: { cout: null } }
    const franchie = (le: string, extra: object = {}) => ({ ...SANS, portes: { b: { issue: 'go', decision: DEC, franchieLe: le } }, ...extra })
    const au = (jour: string, i: object) => alertesValidation(ini(i), { aujourdhui: jour as typeof AUJ, parametrage: PARAM })
    it('porte B non franchie (prévue, présentée, ajournée) : aucune alerte, budget donné ou non', () => {
      expect(alertes({ ...SANS, portes: { b: { prevue: '2027-06-10' } } })).not.toContain('chiffrage_non_ferme')
      expect(alertes({ ...SANS, portes: { b: { decision: DEC } } })).not.toContain('chiffrage_non_ferme')
      expect(alertes({ ...SANS, portes: { b: { issue: 'ajourne', decision: DEC } } })).not.toContain('chiffrage_non_ferme')
    })
    it('franchie sans budget, dans la fenêtre : alerte orange', () => {
      expect(alertes(franchie('2026-11-01'))).toContain('chiffrage_non_ferme')
      expect(alertes(franchie('2026-08-15'))).toContain('chiffrage_non_ferme')
      expect(alertes(franchie('2026-11-01', { portes: { b: { issue: 'go_reserves', decision: DEC, franchieLe: '2026-11-01' } } }))).toContain('chiffrage_non_ferme')
    })
    it('franchie avec budget donné : chiffrage fermé, aucune alerte', () => {
      expect(alertes({ portes: { b: { issue: 'go', decision: DEC, franchieLe: '2026-11-01' } }, valeur: { cout: { build: 1, runAnnuel: 0, devise: 'EUR' } } })).not.toContain('chiffrage_non_ferme')
    })
    it('franchie sans budget, hors fenêtre (après le 2e trimestre suivant) : aucune alerte', () => {
      expect(alertes(franchie('2026-03-01'))).not.toContain('chiffrage_non_ferme')
    })
    it('bords de trimestre : de la date franchie au dernier jour du 2e trimestre suivant celui du franchissement', () => {
      const f = franchie('2026-11-15')
      expect(au('2026-11-14', f)).not.toContain('chiffrage_non_ferme')
      expect(au('2026-11-15', f)).toContain('chiffrage_non_ferme')
      expect(au('2027-06-30', f)).toContain('chiffrage_non_ferme')
      expect(au('2027-07-01', f)).not.toContain('chiffrage_non_ferme')
      const fin = franchie('2026-12-31')
      expect(au('2026-12-31', fin)).toContain('chiffrage_non_ferme')
      expect(au('2027-06-30', fin)).toContain('chiffrage_non_ferme')
      expect(au('2027-07-01', fin)).not.toContain('chiffrage_non_ferme')
      expect(au('2027-01-01', franchie('2027-01-01'))).toContain('chiffrage_non_ferme')
    })
    it('la fenêtre se compte depuis la date franchie, jamais depuis la date prévue', () => {
      const i = franchie('2026-02-10', { portes: { b: { issue: 'go', decision: DEC, franchieLe: '2026-02-10', prevue: '2026-11-20' } } })
      expect(au('2026-12-01', i)).not.toContain('chiffrage_non_ferme')
      const j = franchie('2026-11-10', { portes: { b: { issue: 'go', decision: DEC, franchieLe: '2026-11-10', prevue: '2025-01-10' } } })
      expect(au('2026-12-01', j)).toContain('chiffrage_non_ferme')
    })
    it('dates absentes ou invalides : pas d\'alerte et pas d\'exception', () => {
      expect(alertes({ ...SANS, portes: { b: { issue: 'go', decision: DEC } } })).not.toContain('chiffrage_non_ferme')
      expect(alertes({ ...SANS, validation: 'en_realisation' })).not.toContain('chiffrage_non_ferme')
      const i = ini(franchie('2026-11-01'))
      expect(chiffrageNonFerme({ ...i, portes: { ...i.portes, b: { ...i.portes.b, franchieLe: '2026-13-45' as DateIso } } }, AUJ)).toBe(false)
      expect(chiffrageNonFerme(i, 'pas-une-date' as DateIso)).toBe(false)
      expect(chiffrageNonFerme(i, '2026-02-30' as DateIso)).toBe(false)
    })
    it('jamais bloquante : l\'alerte est une valeur de retour, l\'initiative n\'est pas modifiée', () => {
      const i = ini(franchie('2026-11-01'))
      const avant = JSON.stringify(i)
      expect(alertesValidation(i, { aujourdhui: AUJ, parametrage: PARAM })).toContain('chiffrage_non_ferme')
      expect(JSON.stringify(i)).toBe(avant)
    })
    it('le calcul est déterministe : même initiative et même date, même résultat', () => {
      const i = ini(franchie('2026-11-01'))
      expect(chiffrageNonFerme(i, AUJ)).toBe(chiffrageNonFerme(i, AUJ))
    })
    it('lot en construction avant la porte B : l\'autre branche de RG-GAT-03 reste indépendante du budget', () => {
      const lots = [{ id: 'INI-009-L1', titre: 'x', statut: 'en_cours' }]
      expect(alertes({ lots, compteurLots: 1, valeur: { cout: { build: 1, runAnnuel: 0, devise: 'EUR' } } })).toEqual(['lot_avant_porte_b'])
    })
  })
  it('lot en construction avant la porte B : alerte ; plus d\'alerte une fois la porte B atteinte', () => {
    const lots = [{ id: 'INI-009-L1', titre: 'x', statut: 'en_cours' }]
    expect(alertes({ lots, compteurLots: 1 })).toContain('lot_avant_porte_b')
    expect(alertes({ lots, compteurLots: 1, validation: 'en_realisation' })).not.toContain('lot_avant_porte_b')
    expect(alertes({ lots, compteurLots: 1, portes: { b: { issue: 'go', decision: DEC, franchieLe: '2026-11-01' } } })).not.toContain('lot_avant_porte_b')
  })
  it('lot placé avant le trimestre de la porte B prévue : alerte ; placé après : aucune ; lot livré ou abandonné ignoré', () => {
    const lots = [{ id: 'INI-009-L1', titre: 'x', statut: 'planifie' }]
    const base = { lots, compteurLots: 1, portes: { b: { prevue: '2027-06-10' } } }
    expect(alertes(base, { debutsLots: { 'INI-009-L1': '2027-T1' } })).toContain('lot_avant_porte_b')
    expect(alertes(base, { debutsLots: { 'INI-009-L1': '2027-T2' } })).not.toContain('lot_avant_porte_b')
    expect(alertes({ ...base, lots: [{ id: 'INI-009-L1', titre: 'x', statut: 'livre' }] }, { debutsLots: { 'INI-009-L1': '2027-T1' } })).not.toContain('lot_avant_porte_b')
  })
  it('attendus incomplets à moins d\'un mois de la séance prévue : alerte ; à plus d\'un mois ou séance tranchée : aucune', () => {
    expect(alertes({ portes: { a: { prevue: '2026-12-20' } } })).toContain('attendus_incomplets_proche')
    expect(alertes({ portes: { a: { prevue: '2027-02-20' } } })).not.toContain('attendus_incomplets_proche')
    expect(alertes({ portes: { a: { prevue: '2026-12-20', issue: 'go', decision: DEC, franchieLe: '2026-12-01' } } })).not.toContain('attendus_incomplets_proche')
    expect(alertes({ portes: { a: { prevue: '2026-11-20' } } })).toContain('attendus_incomplets_proche')
  })
  it('attendus tous fournis : pas d\'alerte de proximité', () => {
    const parametrage = ParametrageValidation.parse({ portes: { a: { attendus: ['hld'] } } })
    const i = ini({ portes: { a: { prevue: '2026-12-20', attendus: [{ code: 'hld', statut: 'fourni' }] } } })
    expect(alertesValidation(i, { aujourdhui: AUJ, parametrage })).not.toContain('attendus_incomplets_proche')
  })
  it('cycle avancé sans décision de porte : alerte « porte non tracée » (ordre non respecté), jamais un refus', () => {
    expect(alertes({ validation: 'avant_projet' })).toContain('porte_non_tracee')
    expect(alertes({ validation: 'avant_projet', portes: { a: { issue: 'go', decision: DEC, franchieLe: '2026-09-15' } } })).not.toContain('porte_non_tracee')
    expect(alertes({ validation: 'en_realisation', portes: { a: { issue: 'go', decision: DEC, franchieLe: '2026-09-15' } } })).toContain('porte_non_tracee')
    expect(alertes({ validation: 'idee' })).not.toContain('porte_non_tracee')
  })
  it('complexité proposée mais non validée : à valider', () => {
    expect(alertes({ complexiteProposee: 'complexe' })).toContain('complexite_a_valider')
    expect(alertes({ complexiteProposee: 'complexe', complexite: 'complexe' })).not.toContain('complexite_a_valider')
  })
  it('une initiative vierge ne lève aucune alerte', () => {
    expect(alertes({})).toEqual([])
  })
})

describe('états de porte, maturité du chiffrage et losanges (consommés par la roadmap)', () => {
  it('état : franchie, ajournée, refusée, prévue, à préparer', () => {
    expect([{ issue: 'go' }, { issue: 'go_reserves' }, { issue: 'ajourne' }, { issue: 'no_go' }, { issue: null, prevue: '2027-01-01' }, { issue: null, prevue: null }].map((p) => etatPorte({ prevue: null, ...p } as never)))
      .toEqual(['franchie', 'franchie', 'ajournee', 'refusee', 'prevue', 'a_preparer'])
  })
  it('maturité : indicative avant A, macro entre A et B, fermée après B', () => {
    expect(maturiteChiffrage(ini())).toBe('indicative')
    expect(maturiteChiffrage(ini({ portes: { a: { issue: 'go', decision: DEC, franchieLe: '2026-09-15' } } }))).toBe('macro')
    expect(maturiteChiffrage(ini({ portes: { a: { issue: 'go', decision: DEC, franchieLe: '2026-09-15' }, b: { issue: 'go', decision: DEC, franchieLe: '2027-01-21' } } }))).toBe('fermee')
  })
  it('losange plein si la porte est franchie, vide si prévue, rien sinon', () => {
    const i = ini({ portes: { a: { issue: 'go', decision: DEC, franchieLe: '2026-09-15' }, b: { prevue: '2027-06-10' } } })
    expect(losangesDePorte(i)).toEqual([{ porte: 'a', etat: 'franchie', date: '2026-09-15' }, { porte: 'b', etat: 'prevue', date: '2027-06-10' }])
    expect(losangesDePorte(ini())).toEqual([])
  })
  it('la porte B est atteinte par décision, ou par un cycle déjà en réalisation (initiative migrée)', () => {
    expect(porteBAtteinte(ini())).toBe(false)
    expect(porteBAtteinte(ini({ validation: 'en_realisation' }))).toBe(true)
    expect(porteBAtteinte(ini({ portes: { b: { issue: 'go', decision: DEC, franchieLe: '2027-01-21' } } }))).toBe(true)
  })
  it('joursEntre compte les jours calendaires, dans les deux sens', () => {
    expect([joursEntre('2026-12-01', '2026-12-31'), joursEntre('2026-12-31', '2026-12-01'), joursEntre('2026-02-28', '2026-03-01')]).toEqual([30, -30, 1])
  })
})
