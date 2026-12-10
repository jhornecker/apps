import { describe, expect, it } from 'vitest'
import {
  adrBloquantsNonTranches, Decision, avecCompletude, calculerCompletude, erreursCoherence, erreursTags, Initiative, Nc, verifierCoherence,
  verifierPassageInitiative, type ContexteCoherence,
} from '../src/index.ts'
import { ADR, INITIATIVE, NC } from './fixtures/exemples.ts'

const initiative = (surcharge: Record<string, unknown> = {}): Initiative => Initiative.parse({ ...INITIATIVE, liens: [], ...surcharge })
const adr = (id: string, statut: string, liens: unknown[]): Decision => Decision.parse({ ...ADR, id, statut, liens })
const nc = (surcharge: Record<string, unknown> = {}): Nc => Nc.parse({ ...NC, liens: [], ...surcharge })
const bloquant = (cible = 'INI-009', bloque = true) => ({ type: 'decide_pour', cible, bloquant: bloque })

const sans = (adrs: readonly Decision[]): ContexteCoherence => ({ adrs })
const VIDE = sans([])

describe('initiative non décidable avec un ADR bloquant non tranché', () => {
  const enArbitrage = initiative({ statut: 'en_arbitrage' })

  it('refuse decidee tant qu’un ADR bloquant est proposé', () => {
    const verdict = verifierPassageInitiative(enArbitrage, 'decidee', sans([adr('ADR-034', 'soumise', [bloquant()])]))
    expect(verdict).toEqual({ ok: false, erreur: { code: 'adr_bloquant_non_tranche', initiative: 'INI-009', adrs: ['ADR-034'] } })
  })

  it('un ADR bloquant encore en brouillon n’est pas tranché non plus', () => {
    expect(verifierPassageInitiative(enArbitrage, 'decidee', sans([adr('ADR-034', 'brouillon', [bloquant()])])).ok).toBe(false)
  })

  it('liste tous les ADR bloquants non tranchés', () => {
    const contexte = sans([adr('ADR-034', 'soumise', [bloquant()]), adr('ADR-035', 'brouillon', [bloquant()]), adr('ADR-036', 'acceptee', [bloquant()])])
    expect(adrBloquantsNonTranches(enArbitrage, contexte.adrs)).toEqual(['ADR-034', 'ADR-035'])
  })

  it.each(['acceptee', 'rejetee', 'remplacee', 'depreciee'])('autorise decidee quand l’ADR bloquant est %s', (statut) => {
    expect(verifierPassageInitiative(enArbitrage, 'decidee', sans([adr('ADR-034', statut, [bloquant()])]))).toEqual({ ok: true, valeur: 'decidee' })
  })

  it('un ADR non bloquant, ou lié à une autre initiative, ne bloque pas', () => {
    expect(verifierPassageInitiative(enArbitrage, 'decidee', sans([adr('ADR-034', 'soumise', [bloquant('INI-009', false)])])).ok).toBe(true)
    expect(verifierPassageInitiative(enArbitrage, 'decidee', sans([adr('ADR-034', 'soumise', [bloquant('INI-010')])])).ok).toBe(true)
    expect(verifierPassageInitiative(enArbitrage, 'decidee', VIDE).ok).toBe(true)
  })

  it('la transition interdite est signalée avant le verrou des ADR', () => {
    const verdict = verifierPassageInitiative(initiative({ statut: 'en_instruction' }), 'decidee', sans([adr('ADR-034', 'soumise', [bloquant()])]))
    expect(verdict).toEqual({ ok: false, erreur: { code: 'transition_interdite', type: 'initiative', de: 'en_instruction', vers: 'decidee' } })
  })

  it('le verrou ne s’applique qu’au passage en decidee', () => {
    const contexte = sans([adr('ADR-034', 'soumise', [bloquant()])])
    expect(verifierPassageInitiative(enArbitrage, 'en_instruction', contexte).ok).toBe(true)
    expect(verifierPassageInitiative(enArbitrage, 'abandonnee', contexte).ok).toBe(true)
  })

  it('une initiative enregistrée comme décidée avec un ADR bloquant proposé est incohérente', () => {
    const decidee = initiative({ statut: 'decidee' })
    expect(erreursCoherence(decidee, sans([adr('ADR-034', 'soumise', [bloquant()])]))).toEqual([
      { code: 'adr_bloquant_non_tranche', initiative: 'INI-009', adrs: ['ADR-034'] },
    ])
    expect(erreursCoherence(decidee, sans([adr('ADR-034', 'acceptee', [bloquant()])]))).toEqual([])
  })
})

describe('initiative transitoire', () => {
  it('exige une échéance de classement', () => {
    const sansEcheance = initiative({ classement: 'transitoire', classementEcheance: null })
    expect(erreursCoherence(sansEcheance, VIDE)).toEqual([{ code: 'initiative_transitoire_sans_echeance', initiative: 'INI-009' }])
    expect(erreursCoherence(initiative({ classement: 'transitoire', classementEcheance: '2028-T2' }), VIDE)).toEqual([])
  })

  it.each(['cible', 'tactique', 'hors_trajectoire', null])('classement %s : pas d’échéance requise', (classement) => {
    expect(erreursCoherence(initiative({ classement, classementEcheance: null }), VIDE)).toEqual([])
  })
})

describe('non-conformité acceptée', () => {
  const accepteeParAdr = (statut: string, cible = 'NC-014') => adr('ADR-034', statut, [{ type: 'accepte', cible, dateRevue: '2027-06-01' }])

  it('exige un ADR accepté qui cible la NC', () => {
    expect(erreursCoherence(nc({ statut: 'acceptee' }), sans([accepteeParAdr('acceptee')]))).toEqual([])
  })

  it.each(['brouillon', 'soumise', 'rejetee', 'remplacee', 'depreciee'])('refuse si l’ADR est %s', (statut) => {
    expect(erreursCoherence(nc({ statut: 'acceptee' }), sans([accepteeParAdr(statut)]))).toEqual([{ code: 'nc_acceptee_sans_adr', nc: 'NC-014' }])
  })

  it('refuse si l’ADR accepté cible une autre NC, ou s’il n’y a aucun ADR', () => {
    expect(erreursCoherence(nc({ statut: 'acceptee' }), sans([accepteeParAdr('acceptee', 'NC-099')])).map((e) => e.code)).toEqual(['nc_acceptee_sans_adr'])
    expect(erreursCoherence(nc({ statut: 'acceptee' }), VIDE).map((e) => e.code)).toEqual(['nc_acceptee_sans_adr'])
  })

  it('une NC ouverte n’a pas besoin d’ADR', () => {
    expect(erreursCoherence(nc({ statut: 'ouverte' }), VIDE)).toEqual([])
  })
})

describe('non-conformité en remédiation', () => {
  it('exige un lien remediee_par vers un gap', () => {
    expect(erreursCoherence(nc({ statut: 'en_remediation' }), VIDE)).toEqual([{ code: 'nc_remediation_sans_gap', nc: 'NC-014' }])
    expect(erreursCoherence(nc({ statut: 'en_remediation', liens: [{ type: 'remediee_par', cible: 'G-03' }] }), VIDE)).toEqual([])
  })

  it('un lien remediee_par vers autre chose qu’un gap est un couple interdit', () => {
    const erreurs = erreursCoherence(nc({ statut: 'en_remediation', liens: [{ type: 'remediee_par', cible: 'INI-009' }] }), VIDE)
    expect(erreurs.map((e) => e.code)).toEqual(['lien_couple_interdit'])
  })
})

describe('contrôle global', () => {
  it('cumule les violations de liens et de cohérence', () => {
    const fautive = nc({ statut: 'en_remediation', liens: [{ type: 'viole', cible: 'ENJ-02' }] })
    expect(erreursCoherence(fautive, VIDE).map((e) => e.code)).toEqual(['lien_couple_interdit', 'nc_remediation_sans_gap'])
  })

  it('verifierCoherence renvoie la première violation, ou l’objet intact', () => {
    const fautive = nc({ statut: 'en_remediation' })
    expect(verifierCoherence(fautive, VIDE)).toEqual({ ok: false, erreur: { code: 'nc_remediation_sans_gap', nc: 'NC-014' } })
    const saine = nc({ statut: 'ouverte' })
    expect(verifierCoherence(saine, VIDE)).toEqual({ ok: true, valeur: saine })
  })

  it('les types sans règle propre ne remontent que leurs erreurs de liens', () => {
    expect(erreursCoherence(adr('ADR-034', 'soumise', [bloquant()]), VIDE)).toEqual([])
  })
})

describe('complétude : indicative, jamais bloquante', () => {
  const vide = initiative({ qualification: {}, statut: 'en_qualification', completude: 0 })

  it('compte les réponses validées sur 10', () => {
    expect(calculerCompletude(initiative().qualification)).toBe(8)
    expect(calculerCompletude(vide.qualification)).toBe(0)
  })

  it('une réponse non validée ou vide ne compte pas', () => {
    const q = initiative({ qualification: { enjeu: { reponse: 'x', valide: false }, sponsor: { reponse: null, valide: true }, nature: { reponse: 'ok', valide: true } } }).qualification
    expect(calculerCompletude(q)).toBe(1)
  })

  it('la complétude recalculée vient de la qualification, pas du champ stocké', () => {
    const menteur = initiative({ completude: 10 })
    expect(menteur.completude).toBe(10)
    expect(avecCompletude(menteur).completude).toBe(8)
  })

  it('ne bloque aucun passage d’étape, même à 0 sur 10', () => {
    expect(vide.completude).toBe(0)
    expect(verifierPassageInitiative(vide, 'en_instruction', VIDE)).toEqual({ ok: true, valeur: 'en_instruction' })
    const enInstruction = initiative({ qualification: {}, statut: 'en_instruction', completude: 0 })
    expect(verifierPassageInitiative(enInstruction, 'en_arbitrage', VIDE).ok).toBe(true)
    expect(erreursCoherence(enInstruction, VIDE)).toEqual([])
  })
})

describe('accepte_hors_adr : seul un ADR accepte un écart', () => {
  const decision = (typeDecision: string) => Decision.parse({ ...ADR, typeDecision, liens: [{ type: 'accepte', cible: 'NC-014', dateRevue: '2027-06-01' }] })
  it('refuse le lien accepte sur un arbitrage', () => {
    expect(erreursCoherence(decision('arbitrage'), VIDE)).toEqual([{ code: 'accepte_hors_adr', decision: 'ADR-034' }])
  })
  it('l\'admet sur un ADR', () => {
    expect(erreursCoherence(decision('adr'), VIDE)).toEqual([])
  })
})

describe('lien direct initiative → enjeu (RG-IEJ-01, RG-IEJ-02)', () => {
  const sert = (n: number, couverture: string | null = null) => ({ type: 'sert', cible: `ENJ-${String(n).padStart(2, '0')}`, couverture })

  it('accepte un lien direct sans couverture', () => {
    expect(erreursCoherence(initiative({ liens: [sert(1), sert(2)] }), VIDE)).toEqual([])
  })

  it('refuse une couverture sur le lien direct (RG-IEJ-01)', () => {
    expect(erreursCoherence(initiative({ liens: [sert(1, 'totale')] }), VIDE)).toEqual([{ code: 'validation', chemin: 'lien.couverture', detail: 'couverture_sur_initiative' }])
  })

  it('refuse le même enjeu deux fois', () => {
    expect(erreursCoherence(initiative({ liens: [sert(1), sert(1)] }), VIDE).map((e) => e.code)).toEqual(['lien_en_double'])
  })

  it('accepte 10 enjeux directs et refuse le onzième (RG-IEJ-02)', () => {
    const dix = Array.from({ length: 10 }, (_, i) => sert(i + 1))
    expect(erreursCoherence(initiative({ liens: dix }), VIDE)).toEqual([])
    expect(erreursCoherence(initiative({ liens: [...dix, sert(11)] }), VIDE)).toEqual([{ code: 'validation', chemin: 'liens', detail: 'trop_d_enjeux' }])
  })
})

describe('bornes des tags à l’écriture (RG-TAG-03)', () => {
  it('la lecture d’un objet hors bornes reste permise, la cohérence ne le contrôle pas (les bornes se contrôlent quand les tags changent)', () => {
    const long = `Famille : ${'x'.repeat(90)}`
    const lu = initiative({ tags: [long] })
    expect(lu.tags).toEqual([long])
    expect(erreursCoherence(lu, VIDE)).toEqual([])
    expect(erreursTags(lu.tags)).toEqual([{ code: 'validation', chemin: 'tags.0', detail: 'tag_trop_long' }])
  })

  it('refuse plus de 30 tags et une famille de plus de 40 caractères', () => {
    expect(erreursTags(Array.from({ length: 31 }, (_, i) => `t${String(i)}`))).toEqual([{ code: 'validation', chemin: 'tags', detail: 'trop_de_tags' }])
    expect(erreursTags([`${'F'.repeat(41)} : v`])).toEqual([{ code: 'validation', chemin: 'tags.0', detail: 'famille_trop_longue' }])
  })

  it('accepte 30 tags de 80 caractères', () => {
    expect(erreursTags(Array.from({ length: 30 }, (_, i) => `${String(i).padStart(2, '0')}${'x'.repeat(78)}`))).toEqual([])
  })
})
