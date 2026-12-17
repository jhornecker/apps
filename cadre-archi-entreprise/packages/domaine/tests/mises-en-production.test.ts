import { describe, expect, it } from 'vitest'
import {
  bloqueePar, documentsManquants, DocumentsGouvernance, erreursCoherence, erreursReleases, etatRelease, idReleaseSuivant, Initiative, Nc, ncDocumentsManquantsOuverte,
  DECISIONS_COMITE, Instance, Passage, Release, RelIniId, TYPES_DOCUMENT_GOUVERNANCE, releaseDecidable, releaseInscriptible, ROLES, sansMepVide, UrlHttps, verifierDecision, verifierReserves, versionDejaUtilisee,
} from '../src/index.ts'
import { INITIATIVE } from './fixtures/exemples.ts'

const initiative = (surcharge: Record<string, unknown> = {}): Initiative => Initiative.parse({ ...INITIATIVE, liens: [], ...surcharge })
const passage = (decision: string | null = null) => ({ seance: 'INS-01', inscritPar: 'a.durand', inscritLe: '2027-01-05', decision, ...(decision === null ? {} : { decidePar: 'p.lambert', decideLe: '2027-01-12' }) })
const release = (n: number, surcharge: Record<string, unknown> = {}) => ({ id: `INI-009-R${n}`, version: `v${n}`, ...surcharge })

describe('rôle du responsable de la production', () => {
  it('est le cinquième rôle, en fin de liste', () => expect(ROLES).toEqual(['architecte', 'decideur', 'porteur', 'lecteur', 'responsable_production']))
})

describe('UrlHttps (RG-MEP-014)', () => {
  it.each(['https://confluence.exemple.fr/pages/hld', 'https://exemple.fr:8443/a?b=c#d', 'https://exemple.fr'])('accepte %s', (v) => expect(UrlHttps.safeParse(v).success).toBe(true))
  it.each(['http://exemple.fr', 'ftp://exemple.fr', 'javascript:alert(1)', 'https://', 'https://u:p@exemple.fr/x', 'https://user@exemple.fr', 'https://exemple .fr', 'exemple.fr', `https://e.fr/${'a'.repeat(2000)}`, ''])('refuse %s', (v) => expect(UrlHttps.safeParse(v).success).toBe(false))
})

describe('documents de gouvernance', () => {
  it('lit les manquants dans l\'ordre', () => {
    const lien = { url: 'https://e.fr/x', libelle: 'x', par: 'a.durand', le: '2027-01-01' }
    expect(documentsManquants(DocumentsGouvernance.parse({}))).toEqual(['hld', 'securite', 'conformite'])
    expect(documentsManquants(DocumentsGouvernance.parse({ securite: lien }))).toEqual(['hld', 'conformite'])
    expect(documentsManquants(DocumentsGouvernance.parse({ hld: lien, securite: lien, conformite: lien }))).toEqual([])
  })
})

describe('ID de release', () => {
  it.each(['INI-009-R1', 'INI-1234-R12'])('accepte %s', (v) => expect(RelIniId.safeParse(v).success).toBe(true))
  it.each(['INI-009', 'INI-009-R0', 'INI-009-L1', 'INI-09-R1', 'REL-001', 'INI-009-R1/..'])('refuse %s', (v) => expect(RelIniId.safeParse(v).success).toBe(false))
  it('le suivant vient du compteur', () => {
    expect(idReleaseSuivant(initiative())).toBe('INI-009-R1')
    expect(idReleaseSuivant(initiative({ releases: [release(1)], compteurReleases: 2 }))).toBe('INI-009-R3')
  })
})

describe('état calculé d\'une release (RG-MEP-023)', () => {
  const r = (passages: unknown[]) => Release.parse({ id: 'INI-009-R1', version: 'v1', passages })
  it('suit le dernier passage', () => {
    expect(etatRelease(r([]))).toBe('pas_inscrite')
    expect(etatRelease(r([passage()]))).toBe('a_valider')
    expect(etatRelease(r([passage('validee')]))).toBe('validee')
    expect(etatRelease(r([passage('reportee'), passage()]))).toBe('a_valider')
    expect(etatRelease(r([passage('reportee')]))).toBe('reportee')
    expect(etatRelease(r([passage('rejetee')]))).toBe('rejetee')
  })
  it('inscriptible : jamais inscrite ou reportée, sans blocage (RG-MEP-032, 034)', () => {
    expect(releaseInscriptible(r([]), false)).toBe(true)
    expect(releaseInscriptible(r([passage('reportee')]), false)).toBe(true)
    expect(releaseInscriptible(r([]), true)).toBe(false)
    for (const d of ['validee', 'rejetee']) expect(releaseInscriptible(r([passage(d)]), false)).toBe(false)
    expect(releaseInscriptible(r([passage()]), false)).toBe(false)
  })
  it('décidable : seulement devant le comité', () => {
    expect(releaseDecidable(r([passage()]))).toBe(true)
    expect(releaseDecidable(r([]))).toBe(false)
    expect(releaseDecidable(r([passage('validee')]))).toBe(false)
  })
  it('version unique sans casse, hors la release elle-même', () => {
    const rs = [{ id: RelIniId.parse('INI-009-R1'), version: 'V1.0' }]
    expect(versionDejaUtilisee(rs, ' v1.0 ')).toBe(true)
    expect(versionDejaUtilisee(rs, 'v1.0', RelIniId.parse('INI-009-R1'))).toBe(false)
    expect(versionDejaUtilisee(rs, 'v2')).toBe(false)
  })
})

describe('décision (RG-MEP-033)', () => {
  const devant = Release.parse({ id: 'INI-009-R1', version: 'v1', passages: [passage()] })
  it('refuse hors comité', () => {
    const r = verifierDecision(Release.parse({ id: 'INI-009-R1', version: 'v1' }), 'validee', undefined)
    expect(r.ok).toBe(false)
  })
  it('le rejet exige une NC', () => {
    expect(verifierDecision(devant, 'rejetee', undefined)).toMatchObject({ ok: false, erreur: { code: 'nc_obligatoire_au_rejet' } })
    expect(verifierDecision(devant, 'rejetee', { intitule: '', bloquante: true }).ok).toBe(false)
    expect(verifierDecision(devant, 'rejetee', { intitule: 'RGPD absent', bloquante: true })).toMatchObject({ ok: true, valeur: { intitule: 'RGPD absent', bloquante: true } })
  })
  it('valider ou reporter ne prend pas de NC', () => {
    expect(verifierDecision(devant, 'validee', undefined)).toEqual({ ok: true, valeur: null })
    expect(verifierDecision(devant, 'reportee', { intitule: 'x', bloquante: false }).ok).toBe(false)
  })
})

describe('NC du comité (RG-MEP-042, 045)', () => {
  const nc = (id: string, surcharge: Record<string, unknown> = {}) => ({ id, source: 'comite_mep', bloquante: false, statut: 'ouverte', ...surcharge }) as never
  it('bloque tant qu\'une NC bloquante du comité n\'est pas levée', () => {
    expect(bloqueePar([nc('NC-001'), nc('NC-002', { bloquante: true })])).toBe('NC-002')
    expect(bloqueePar([nc('NC-002', { bloquante: true, statut: 'levee' })])).toBeNull()
    expect(bloqueePar([nc('NC-003', { bloquante: true, source: 'audit' })])).toBeNull()
  })
  it('repère la NC « documents manquants » ouverte', () => {
    expect(ncDocumentsManquantsOuverte([nc('NC-001', { motif: 'documents_manquants' })])).toBe('NC-001')
    expect(ncDocumentsManquantsOuverte([nc('NC-001', { motif: 'documents_manquants', statut: 'levee' })])).toBeNull()
  })
})

describe('cohérence et fichiers', () => {
  it('une initiative sans release se relit comme avant', () => {
    const i = initiative()
    expect(i.releases).toEqual([])
    expect(i.compteurReleases).toBe(0)
    expect(i.documentsGouvernance).toEqual({ cadrage: null, hld: null, securite: null, conformite: null, pv_recette: null, retour_arriere: null })
    expect(erreursCoherence(i, { adrs: [] })).toEqual([])
  })
  it('signale compteur en retard, version en double, lot inconnu et passages mal ordonnés', () => {
    const i = initiative({ releases: [release(1, { lot: 'INI-009-L1', passages: [passage(), passage()] }), release(2, { version: 'V1' })], compteurReleases: 1 })
    const details = erreursReleases(i).map((e) => (e as { detail: string }).detail)
    expect(details).toEqual(expect.arrayContaining(['lot_inconnu', 'passage_sans_decision', 'version_en_double', 'compteur_en_retard']))
  })
  it('omet les champs vides à l\'écriture', () => {
    const vide = sansMepVide(initiative() as unknown as Record<string, unknown>)
    expect(vide).not.toHaveProperty('releases')
    expect(vide).not.toHaveProperty('compteurReleases')
    expect(vide).not.toHaveProperty('documentsGouvernance')
    const lien = { url: 'https://e.fr/x', libelle: 'x', par: 'a.durand', le: '2027-01-01' }
    const plein = sansMepVide(initiative({ documentsGouvernance: { hld: lien }, releases: [release(1, { passages: [passage()] })], compteurReleases: 1 }) as unknown as Record<string, unknown>)
    expect(plein['documentsGouvernance']).toEqual({ hld: lien })
    expect(plein['releases']).toEqual([{ id: 'INI-009-R1', version: 'v1', passages: [{ seance: 'INS-01', inscritPar: 'a.durand', inscritLe: '2027-01-05' }] }])
  })
  it('une NC existante garde ses valeurs par défaut', () => {
    const nc = Nc.parse({ id: 'NC-001', type: 'nc', statut: 'ouverte', gravite: 'mineure', source: 'audit', titre: 't', creeLe: '2027-01-01', creePar: 'a', modifieLe: '2027-01-01', modifiePar: 'a' })
    expect(nc).toMatchObject({ bloquante: false, motif: null, release: null })
    const omise = sansMepVide(nc as unknown as Record<string, unknown>)
    expect(omise).not.toHaveProperty('bloquante')
    expect(sansMepVide({ ...nc, bloquante: true, release: 'INI-009-R1' } as unknown as Record<string, unknown>)).toMatchObject({ bloquante: true, release: 'INI-009-R1' })
  })
})

describe('UX-E37 : documents, verdict, passage et release étendus', () => {
  it('les deux documents de la checklist s\'ajoutent sans élargir ceux du comité', () => {
    expect(TYPES_DOCUMENT_GOUVERNANCE).toEqual(['cadrage', 'hld', 'securite', 'conformite', 'pv_recette', 'retour_arriere'])
    const docs = DocumentsGouvernance.parse({})
    expect(docs).toMatchObject({ pv_recette: null, retour_arriere: null })
    expect(documentsManquants(docs)).toEqual(['hld', 'securite', 'conformite'])
  })
  it('le verdict gagne « acceptée sous réserve »', () => {
    expect(DECISIONS_COMITE).toEqual(['validee', 'validee_sous_reserve', 'reportee', 'rejetee'])
    expect(etatRelease({ passages: [{ seance: 'INS-01' as never, decision: 'validee_sous_reserve' }] })).toBe('validee_sous_reserve')
  })
  it('un passage et une release d\'avant se relisent avec les défauts', () => {
    const p = Passage.parse(passage())
    expect(p).toMatchObject({ reponses: [], ajouts: [], figee: null })
    expect(Release.parse(release(1))).toMatchObject({ heureBascule: null })
  })
  it('l\'heure de bascule suit la règle de l\'heure d\'une séance', () => {
    expect(Release.safeParse(release(1, { heureBascule: '21:00' })).success).toBe(true)
    expect(Release.safeParse(release(1, { heureBascule: '24:00' })).success).toBe(false)
    expect(Release.safeParse(release(1, { heureBascule: '9h' })).success).toBe(false)
  })
  it('une action de séance porte une release facultative, nulle par défaut', () => {
    const base = { libelle: 'l', responsable: 'a', echeance: '2027-02-01', statut: 'a_faire' }
    const actions = Instance.shape.actions
    expect(actions.parse([base])[0]).toMatchObject({ release: null })
    expect(actions.parse([{ ...base, release: 'INI-001-R1' }])[0]).toMatchObject({ release: 'INI-001-R1' })
    expect(actions.safeParse([{ ...base, release: 'INI-001' }]).success).toBe(false)
  })
})

describe('verdict sous réserve et verdict refait (UX-E37)', () => {
  const reserve = { libelle: 'Fournir le formulaire', responsable: 'p.morel', echeance: '2027-01-23' }
  it('acceptée sous réserve exige au moins une réserve valide ; les autres verdicts n\'en acceptent aucune', () => {
    expect(verifierReserves('validee_sous_reserve', undefined)).toMatchObject({ ok: false, erreur: { detail: 'reserve_obligatoire' } })
    expect(verifierReserves('validee_sous_reserve', [])).toMatchObject({ ok: false, erreur: { detail: 'reserve_obligatoire' } })
    expect(verifierReserves('validee_sous_reserve', [reserve])).toMatchObject({ ok: true, valeur: [reserve] })
    expect(verifierReserves('validee_sous_reserve', [{ ...reserve, libelle: 'x'.repeat(301) }]).ok).toBe(false)
    expect(verifierReserves('validee_sous_reserve', [{ ...reserve, responsable: { annuaire: 'u-ines' } }]).ok).toBe(true)
    expect(verifierReserves('validee', [reserve])).toMatchObject({ ok: false, erreur: { detail: 'inattendues' } })
    expect(verifierReserves('reportee', undefined)).toEqual({ ok: true, valeur: [] })
  })
  it('un passage déjà jugé de la séance se rejuge ; celui d\'une autre séance non', () => {
    const jugee = Release.parse({ id: 'INI-009-R1', version: 'v1', passages: [{ seance: 'INS-01', inscritPar: 'a', inscritLe: '2027-01-01', decision: 'validee', decidePar: 'a', decideLe: '2027-01-02' }] })
    expect(verifierDecision(jugee, 'reportee', undefined).ok).toBe(false)
    expect(verifierDecision(jugee, 'reportee', undefined, 'INS-01' as never).ok).toBe(true)
    expect(verifierDecision(jugee, 'reportee', undefined, 'INS-02' as never).ok).toBe(false)
  })
})
