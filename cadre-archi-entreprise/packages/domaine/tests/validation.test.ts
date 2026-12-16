import { describe, expect, it } from 'vitest'
import {
  alertesValidation, chiffrageNonFerme, ParametragePortefeuilles, ParametrageValidation, PARAMETRAGE_VALIDATION_PAR_DEFAUT, etatPorte, joursEntre, porteBAtteinte, porteFranchie, refusFranchissement,
  statutValeurDeclaree, validationApresPorte, validationDepuisStatut, verifierLivraison, issuePermise, Initiative, ALERTES_VALIDATION, NIVEAU_ALERTE_VALIDATION,
  type DateIso, type IssueDePorte,
} from '../src/index.ts'
import { INITIATIVE } from './fixtures/exemples.ts'
import { initiativeRevues, revue, revueTranchee } from './fixtures/revues.ts'

const ini = (surcharge: object = {}) => Initiative.parse({ ...INITIATIVE, ...surcharge })
const PARAM = PARAMETRAGE_VALIDATION_PAR_DEFAUT
const AUJ = '2026-12-01'
const QUATRE = { valeurMetier: 4, urgence: 3, reductionRisque: 2, effetLevier: 5, taille: 3 }

describe('cycle de validation : valeurs par défaut (RG-GAT-01)', () => {
  it('une initiative sans cycle est une idée, sans revue, sans complexité', () => {
    const i = ini()
    expect(i.validation).toBe('idee')
    expect(i.revues).toEqual([])
    expect([i.complexite, i.complexiteProposee, i.complexiteValidePar]).toEqual([null, null, null])
  })
  it('le champ `portes` n\'existe plus : un fichier qui le porte est refusé, sans conversion (Q6)', () => {
    expect(Initiative.safeParse({ ...INITIATIVE, portes: { a: { issue: 'go' } } }).success).toBe(false)
    expect(Initiative.safeParse({ ...INITIATIVE, portes: {} }).success).toBe(false)
  })
  it('rejette un cycle inconnu', () => {
    expect(Initiative.safeParse({ ...INITIATIVE, validation: 'pause' }).success).toBe(false)
  })
  it('étape d\'instruction → cycle : brouillon idée, instruction avant-projet, réalisation, clôturée livrée, abandonnée', () => {
    expect(['brouillon', 'en_qualification', 'en_instruction', 'en_arbitrage', 'decidee', 'en_realisation', 'cloturee', 'abandonnee', 'inconnue'].map(validationDepuisStatut))
      .toEqual(['idee', 'idee', 'avant_projet', 'avant_projet', 'avant_projet', 'en_realisation', 'livree', 'abandonnee', 'idee'])
  })
})

describe('paramétrage des portes (clés `portes.a` et `portes.b` conservées)', () => {
  it('défauts de la spec : A 3 issues, B 5 issues (dont validé en partie) avec prérequis avis d\'architecture, trois complexités, comité d\'investissement', () => {
    expect(PARAM.complexites).toEqual(['simple', 'moyenne', 'complexe'])
    expect(PARAM.portes.a).toMatchObject({ libelle: 'Opportunité', issues: ['go', 'ajourne', 'no_go'], instance: 'comite_investissement', prerequis: null })
    expect(PARAM.portes.b).toMatchObject({ libelle: 'Lancement', issues: ['go', 'go_reserves', 'go_partiel', 'ajourne', 'no_go'], instance: 'comite_investissement', prerequis: 'avis_architecture' })
    expect(PARAM.portes.b.attendus).toEqual(['macro_chiffrage', 'lots', 'charge_transverse', 'hld', 'analyse_secu', 'conformite', 'avis_da', 'complexite', 'cadrage'])
  })
  it('le fichier peut nommer A et B en majuscules, ne renseigner que le libellé : le reste prend le défaut de la porte', () => {
    const p = ParametrageValidation.parse({ portes: { A: { libelle: 'Idée retenue' }, B: { attendus: ['hld'], prerequis: null } }, complexites: ['s', 'm'] })
    expect(p.portes.a).toMatchObject({ libelle: 'Idée retenue', issues: ['go', 'ajourne', 'no_go'], instance: 'comite_investissement' })
    expect(p.portes.b).toMatchObject({ libelle: 'Lancement', attendus: ['hld'], prerequis: null, instance: 'comite_investissement' })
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

describe('issue d\'une porte (effet sur le cycle)', () => {
  const cas: [string, 'a' | 'b', IssueDePorte, string, string][] = [
    ['idee', 'a', 'go', 'avant_projet', 'A go fait avancer'],
    ['avant_projet', 'a', 'ajourne', 'ajournee', 'ajourné'],
    ['avant_projet', 'a', 'no_go', 'abandonnee', 'no-go'],
    ['avant_projet', 'b', 'go', 'en_realisation', 'B go'],
    ['avant_projet', 'b', 'go_reserves', 'en_realisation', 'B go avec réserves'],
    ['avant_projet', 'b', 'go_partiel', 'en_realisation', 'B validé en partie'],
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
  it('seule la livraison depuis la réalisation est directe', () => {
    expect(verifierLivraison({ id: 'INI-001', validation: 'en_realisation' })).toEqual({ ok: true, valeur: 'livree' })
    expect(verifierLivraison({ id: 'INI-001', validation: 'avant_projet' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('valeur déclarée (UX-E08-F02)', () => {
  it('fournie : quatre notes, valeur attendue décrite ou non ; partielle : au moins une note ; non démarrée sinon', () => {
    expect(statutValeurDeclaree(ini({ wsjf: QUATRE, valeur: { valeurAttendue: 'Image de marque' } }))).toBe('fourni')
    expect(statutValeurDeclaree(ini({ wsjf: QUATRE, valeur: { valeurAttendue: null } }))).toBe('fourni')
    expect(statutValeurDeclaree(ini({ wsjf: { ...QUATRE, effetLevier: null } }))).toBe('partiel')
    expect(statutValeurDeclaree(ini({ wsjf: { urgence: 2 } }))).toBe('partiel')
    expect(statutValeurDeclaree(ini({ valeur: { valeurAttendue: 'Image de marque' } }))).toBe('non_demarre')
    expect(statutValeurDeclaree(ini({ wsjf: { taille: 5 } }))).toBe('non_demarre')
  })
})

describe('on n\'engage pas sans valeur : porte B franchie seulement avec la valeur déclarée (RG-VPB-06)', () => {
  it('go, go avec réserves et validé en partie de la porte B refusés sans les quatre notes', () => {
    for (const issue of ['go', 'go_reserves', 'go_partiel'] as const) expect(refusFranchissement(ini(), 'b', issue)).toBe('valeur_non_declaree')
    expect(refusFranchissement(ini({ wsjf: { urgence: 2 } }), 'b', 'go')).toBe('valeur_non_declaree')
  })
  it('permis avec les quatre notes, même sans valeur attendue décrite', () => {
    expect(refusFranchissement(ini({ wsjf: QUATRE }), 'b', 'go')).toBeNull()
  })
  it('les autres issues de la porte B et toute issue de la porte A restent libres', () => {
    expect(refusFranchissement(ini(), 'b', 'ajourne')).toBeNull()
    expect(refusFranchissement(ini(), 'b', 'no_go')).toBeNull()
    expect(refusFranchissement(ini(), 'a', 'go')).toBeNull()
  })
})

describe('alertes de validation : jamais bloquantes', () => {
  const alertes = (i: object) => alertesValidation(ini(i), { aujourdhui: AUJ as DateIso, parametrage: PARAM })
  it('porte B préparée avec une séance sans avis d\'architecture rattaché : alerte rouge ; avec l\'avis, plus d\'alerte', () => {
    expect(alertes({ revues: [revue({ id: 'INI-009-E1', type: 'b', seance: 'REV-2027-01' })], compteurRevues: 1 })).toContain('porte_b_sans_avis')
    expect(alertes({ revues: [revue({ id: 'INI-009-E1', type: 'b', seance: 'REV-2027-01', avisArchi: 'DEC-040', avis: 'favorable' })], compteurRevues: 1 })).not.toContain('porte_b_sans_avis')
  })
  it('porte B présentée (décision) ou franchie sans avis : alerte ; sans séance ni décision, ou « non passée » : aucune', () => {
    expect(alertes({ revues: [revueTranchee({ id: 'INI-009-E1', type: 'b' })], compteurRevues: 1 })).toContain('porte_b_sans_avis')
    expect(alertes({ revues: [revue({ id: 'INI-009-E1', type: 'b' })], compteurRevues: 1 })).not.toContain('porte_b_sans_avis')
    expect(alertes({ validation: 'en_realisation' })).not.toContain('porte_b_sans_avis')
    expect(alertes({})).not.toContain('porte_b_sans_avis')
  })
  it('sans prérequis paramétré, pas d\'alerte d\'avis', () => {
    const sans = ParametrageValidation.parse({ portes: { b: { prerequis: null } } })
    expect(alertesValidation(ini({ revues: [revueTranchee({ type: 'b' })], compteurRevues: 1 }), { aujourdhui: AUJ as DateIso, parametrage: sans })).not.toContain('porte_b_sans_avis')
  })

  describe('chiffrage non fermé (RG-GAT-03) : fenêtre de 2 trimestres après la décision de la revue B', () => {
    const franchie = (le: string, extra: object = {}) => ({ revues: [revueTranchee({ id: 'INI-009-E1', type: 'b', trancheeLe: le })], compteurRevues: 1, ...extra })
    const au = (jour: string, i: object) => alertesValidation(ini(i), { aujourdhui: jour as DateIso, parametrage: PARAM })
    it('porte B non franchie (préparée, ajournée) : aucune alerte', () => {
      expect(alertes({ revues: [revue({ type: 'b' })], compteurRevues: 1 })).not.toContain('chiffrage_non_ferme')
      expect(alertes({ revues: [revueTranchee({ type: 'b', issue: 'ajourne' })], compteurRevues: 1 })).not.toContain('chiffrage_non_ferme')
    })
    it('franchie sans budget, dans la fenêtre : alerte orange ; hors fenêtre : aucune', () => {
      expect(alertes(franchie('2026-11-01'))).toContain('chiffrage_non_ferme')
      expect(alertes(franchie('2026-08-15'))).toContain('chiffrage_non_ferme')
      expect(alertes(franchie('2026-03-01'))).not.toContain('chiffrage_non_ferme')
    })
    it('franchie avec budget saisi : chiffrage fermé, aucune alerte', () => {
      expect(alertes(franchie('2026-11-01', { sousEnveloppes: [{ libelle: null, montant: 1, nature: 'capex', source: 'interne' }] }))).not.toContain('chiffrage_non_ferme')
    })
    it('bords de trimestre : de la date de la décision au dernier jour du 2e trimestre suivant', () => {
      const f = franchie('2026-11-15')
      expect(au('2026-11-14', f)).not.toContain('chiffrage_non_ferme')
      expect(au('2026-11-15', f)).toContain('chiffrage_non_ferme')
      expect(au('2027-06-30', f)).toContain('chiffrage_non_ferme')
      expect(au('2027-07-01', f)).not.toContain('chiffrage_non_ferme')
    })
    it('dates invalides : pas d\'alerte et pas d\'exception', () => {
      const i = ini(franchie('2026-11-01'))
      expect(chiffrageNonFerme(i, 'pas-une-date' as DateIso)).toBe(false)
      expect(chiffrageNonFerme(i, '2026-02-30' as DateIso)).toBe(false)
      expect(chiffrageNonFerme({ ...i, revues: [revue({ type: 'b' })] }, AUJ as DateIso)).toBe(false)
    })
  })

  describe('lot en cours d\'une initiative suspendue (§ 2.4)', () => {
    const lots = (statut: string) => ({ lots: [{ id: 'INI-009-L1', titre: 'x', statut }], compteurLots: 1 })
    it('alerte orange seulement si l\'initiative est suspendue et qu\'un lot est en cours', () => {
      expect(alertes({ ...lots('en_cours'), validation: 'suspendue' })).toContain('lot_en_cours_suspendue')
      expect(alertes({ ...lots('planifie'), validation: 'suspendue' })).not.toContain('lot_en_cours_suspendue')
      expect(alertes({ ...lots('en_cours'), validation: 'en_realisation' })).not.toContain('lot_en_cours_suspendue')
    })
  })

  describe('lot hors périmètre (RG-REV-27) : remplace « lot en cours avant la porte B »', () => {
    const lots = (statut: string) => ({ lots: [{ id: 'INI-009-L1', titre: 'x', statut }], compteurLots: 1 })
    it('lot en cours sans porte B franchie : alerte ; lot qui ne démarre pas : aucune', () => {
      expect(alertes(lots('en_cours'))).toContain('lot_hors_perimetre')
      expect(alertes(lots('planifie'))).not.toContain('lot_hors_perimetre')
    })
    it('couvert par la porte B (initiative, ou lot du périmètre) ou porte B non passée : aucune alerte', () => {
      expect(alertes({ ...lots('en_cours'), revues: [revueTranchee({ type: 'b' })], compteurRevues: 1 })).not.toContain('lot_hors_perimetre')
      expect(alertes({ ...lots('en_cours'), revues: [revueTranchee({ type: 'b', perimetre: { portee: 'lots', lots: ['INI-009-L1'] } })], compteurRevues: 1 })).not.toContain('lot_hors_perimetre')
      expect(alertes({ ...lots('en_cours'), validation: 'en_realisation' })).not.toContain('lot_hors_perimetre')
    })
    it('couvert seulement pour d\'autres lots : alerte', () => {
      const b = revueTranchee({ type: 'b', perimetre: { portee: 'lots', lots: ['INI-009-L2'] } })
      expect(alertes({ ...lots('en_cours'), revues: [b], compteurRevues: 1 })).toContain('lot_hors_perimetre')
    })
  })

  it('l\'alerte « porte non tracée » est retirée : une porte non passée n\'est pas une anomalie (§ 2.6)', () => {
    expect(ALERTES_VALIDATION).not.toContain('porte_non_tracee')
    expect(ALERTES_VALIDATION).not.toContain('lot_avant_porte_b')
    expect(alertes({ validation: 'avant_projet' })).toEqual([])
    expect(alertes({ validation: 'en_realisation' })).toEqual([])
    expect(Object.keys(NIVEAU_ALERTE_VALIDATION).sort()).toEqual([...ALERTES_VALIDATION].sort())
  })
  it('complexité proposée mais non validée : à valider', () => {
    expect(alertes({ complexiteProposee: 'complexe' })).toContain('complexite_a_valider')
    expect(alertes({ complexiteProposee: 'complexe', complexite: 'complexe' })).not.toContain('complexite_a_valider')
  })
  it('une initiative vierge ne lève aucune alerte', () => {
    expect(alertes({})).toEqual([])
  })
})

describe('états de porte lus sur les revues, porte atteinte', () => {
  const de = (revues: ReturnType<typeof revue>[], validation = 'avant_projet') => initiativeRevues({ validation, revues, compteurRevues: revues.length })
  it('état : franchie, ajournée, refusée, prévue (séance choisie), à préparer (aucune revue ou sans séance)', () => {
    expect(etatPorte(de([revueTranchee({ type: 'b' })]), 'b')).toBe('franchie')
    expect(etatPorte(de([revueTranchee({ type: 'b', issue: 'go_partiel' })]), 'b')).toBe('franchie')
    expect(etatPorte(de([revueTranchee({ type: 'b', issue: 'ajourne' })]), 'b')).toBe('ajournee')
    expect(etatPorte(de([revueTranchee({ type: 'b', issue: 'no_go' })]), 'b')).toBe('refusee')
    expect(etatPorte(de([revue({ type: 'b', seance: 'REV-2027-01' })]), 'b')).toBe('prevue')
    expect(etatPorte(de([revue({ type: 'b' })]), 'b')).toBe('a_preparer')
    expect(etatPorte(de([]), 'a')).toBe('a_preparer')
  })
  it('un projet lancé sans revue franchie : porte « non passée », sans statut', () => {
    expect(etatPorte(de([], 'en_realisation'), 'a')).toBe('non_passee')
    expect(etatPorte(de([revueTranchee({ id: 'INI-009-E1', type: 'b' })], 'en_realisation'), 'a')).toBe('non_passee')
    expect(etatPorte(de([revueTranchee({ id: 'INI-009-E1', type: 'b' })], 'en_realisation'), 'b')).toBe('franchie')
  })
  it('porteFranchie lit les revues du type', () => {
    expect(porteFranchie(de([revueTranchee({ type: 'a' })]), 'a')).toBe(true)
    expect(porteFranchie(de([revueTranchee({ type: 'a' })]), 'b')).toBe(false)
    expect(porteFranchie(de([revue({ type: 'a' })]), 'a')).toBe(false)
  })
  it('la porte B est atteinte par une revue franchie, ou « non passée » sur un projet lancé (B5)', () => {
    expect(porteBAtteinte(de([]))).toBe(false)
    expect(porteBAtteinte(de([], 'en_realisation'))).toBe(true)
    expect(porteBAtteinte(de([], 'suspendue'))).toBe(true)
    expect(porteBAtteinte(de([revueTranchee({ type: 'b' })]))).toBe(true)
    expect(porteBAtteinte(de([revueTranchee({ type: 'b', issue: 'ajourne' })]))).toBe(false)
  })
  it('joursEntre compte les jours calendaires, dans les deux sens', () => {
    expect([joursEntre('2026-12-01', '2026-12-31'), joursEntre('2026-12-31', '2026-12-01'), joursEntre('2026-02-28', '2026-03-01')]).toEqual([30, -30, 1])
  })
})
