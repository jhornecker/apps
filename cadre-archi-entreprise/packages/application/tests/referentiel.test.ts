import { Objet, type DecisionId, type AppId, type GapId, type IniId, type NcId, type RegId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  accepterNcParAdr, creerApplication, creerEnjeu, creerGap, creerRegle, leverNc, mettreAJourApplication, modifierRegle, ouvrirNc, rattacherNcAGap,
} from '../src/index.ts'
import { gap } from '../src/contrats/index.ts'
import { monde, objets } from './outils.ts'

const NC = 'NC-001' as NcId
const REGLE = 'REG-SAAS-02' as RegId

describe('OuvrirNC', () => {
  it('ouvre une NC liée à la règle violée et à l\'initiative concernée', async () => {
    const m = monde()
    await m.poser(objets.regle(), objets.initiative())
    const r = await ouvrirNc(m.deps)({ titre: 'Pas de réversibilité', regle: REGLE, concerne: 'INI-001' as IniId, gravite: 'majeure', source: 'instruction' })
    expect(r.ok && r.valeur).toMatchObject({
      id: 'NC-001', statut: 'ouverte', gravite: 'majeure', liens: [{ type: 'viole', cible: REGLE }, { type: 'concerne', cible: 'INI-001' }],
    })
  })
  it('accepte une application, refuse un objet d\'un autre type et une règle inconnue', async () => {
    const m = monde()
    await m.poser(objets.regle(), objets.application())
    expect((await ouvrirNc(m.deps)({ titre: 'x', regle: REGLE, concerne: 'APP-001' as AppId, gravite: 'mineure', source: 'audit' })).ok).toBe(true)
    expect(await ouvrirNc(m.deps)({ titre: 'x', regle: REGLE, concerne: 'G-03' as never, gravite: 'mineure', source: 'audit' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'concerne' } })
    expect(await ouvrirNc(m.deps)({ titre: 'x', regle: 'REG-SAAS-99' as RegId, concerne: 'APP-001' as AppId, gravite: 'mineure', source: 'audit' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('AccepterNCParAdr', () => {
  const AGIT = { type: 'agit_sur', cible: REGLE, action: 'modifie' }
  const scene = async (adrStatut: 'acceptee' | 'soumise' = 'acceptee', liens: object[] = [AGIT], typeDecision = 'adr') => {
    const m = monde(['decideur'])
    await m.poser(objets.regle(), objets.initiative(), objets.nc(), objets.adr({ statut: adrStatut, typeDecision, liens }))
    return m
  }
  it('lie l\'ADR accepté à la NC (avec sa date de revue) et passe la NC à acceptée', async () => {
    const m = await scene()
    const r = await accepterNcParAdr(m.deps)({ nc: NC, adr: 'ADR-001' as DecisionId, dateRevue: '2027-06-30' })
    expect(r.ok && r.valeur.statut).toBe('acceptee')
    const adr = await m.depot.lire('ADR-001' as never)
    expect(adr.ok && adr.valeur.liens).toEqual([AGIT, { type: 'accepte', cible: NC, dateRevue: '2027-06-30' }])
  })
  it('exige une date de revue, sauf si l\'ADR la porte déjà', async () => {
    const sans = await scene()
    expect(await accepterNcParAdr(sans.deps)({ nc: NC, adr: 'ADR-001' as DecisionId })).toMatchObject({ ok: false, erreur: { detail: 'date_revue_requise' } })
    const avec = await scene('acceptee', [{ type: 'accepte', cible: NC, dateRevue: '2027-01-01' }])
    expect((await accepterNcParAdr(avec.deps)({ nc: NC, adr: 'ADR-001' as DecisionId })).ok).toBe(true)
  })
  it('accepte un ADR en rapport avec la NC par l\'initiative commune (decide_pour)', async () => {
    const m = await scene('acceptee', [{ type: 'decide_pour', cible: 'INI-001', bloquant: false }])
    expect((await accepterNcParAdr(m.deps)({ nc: NC, adr: 'ADR-001' as DecisionId, dateRevue: '2027-06-30' })).ok).toBe(true)
  })
  it('refuse un ADR sans rapport avec la NC (ni lien, ni initiative, ni règle)', async () => {
    const m = await scene('acceptee', [])
    expect(await accepterNcParAdr(m.deps)({ nc: NC, adr: 'ADR-001' as DecisionId, dateRevue: '2027-06-30' })).toMatchObject({ ok: false, erreur: { code: 'validation', detail: 'adr_sans_rapport_avec_nc' } })
    const autre = monde(['decideur'])
    await autre.poser(objets.regle(), objets.initiative(), objets.initiative({ id: 'INI-002' }), objets.nc(), objets.adr({ statut: 'acceptee', liens: [{ type: 'decide_pour', cible: 'INI-002', bloquant: false }] }))
    expect(await accepterNcParAdr(autre.deps)({ nc: NC, adr: 'ADR-001' as DecisionId, dateRevue: '2027-06-30' })).toMatchObject({ ok: false, erreur: { detail: 'adr_sans_rapport_avec_nc' } })
  })
  it('refuse une décision qui n\'est pas un ADR (accepte_hors_adr)', async () => {
    const m = await scene('acceptee', [AGIT], 'arbitrage')
    expect(await accepterNcParAdr(m.deps)({ nc: NC, adr: 'ADR-001' as DecisionId, dateRevue: '2027-06-30' })).toMatchObject({ ok: false, erreur: { code: 'accepte_hors_adr', decision: 'ADR-001' } })
    const nc = await m.depot.lire(NC)
    expect(nc.ok && nc.valeur.statut).toBe('ouverte')
  })
  it('sans l\'extension Architecture, la commande n\'existe pas (extension_inactive) et rien n\'est écrit', async () => {
    const m = await scene()
    expect(await accepterNcParAdr({ ...m.deps, extensions: [] })({ nc: NC, adr: 'ADR-001' as DecisionId, dateRevue: '2027-06-30' })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive', extension: 'architecture' } })
    const nc = await m.depot.lire(NC)
    expect(nc.ok && nc.valeur.statut).toBe('ouverte')
    const adr = await m.depot.lire('ADR-001' as never)
    expect(adr.ok && adr.valeur.liens).toEqual([AGIT])
  })
  it('refuse un rôle autre que décideur, même sur un ADR en rapport', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.regle(), objets.initiative(), objets.nc(), objets.adr({ statut: 'acceptee', liens: [AGIT] }))
    expect(await accepterNcParAdr(m.deps)({ nc: NC, adr: 'ADR-001' as DecisionId, dateRevue: '2027-06-30' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('refuse une date de revue passée', async () => {
    const s = await scene()
    expect(await accepterNcParAdr(s.deps)({ nc: NC, adr: 'ADR-001' as DecisionId, dateRevue: '2026-11-29' })).toMatchObject({ ok: false, erreur: { detail: 'date_revue_passee' } })
    const nc = await s.depot.lire(NC)
    expect(nc.ok && nc.valeur.statut).toBe('ouverte')
  })
  it('refuse un ADR non accepté, et une NC déjà levée', async () => {
    const m = await scene('soumise')
    expect(await accepterNcParAdr(m.deps)({ nc: NC, adr: 'ADR-001' as DecisionId, dateRevue: '2027-01-01' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const levee = monde(['decideur'])
    await levee.poser(objets.regle(), objets.initiative(), objets.nc({ statut: 'levee' }), objets.adr({ statut: 'acceptee', liens: [AGIT] }))
    expect(await accepterNcParAdr(levee.deps)({ nc: NC, adr: 'ADR-001' as DecisionId, dateRevue: '2027-01-01' })).toMatchObject({ ok: false, erreur: { code: 'transition_interdite' } })
  })
})

describe('RattacherNCAGap et LeverNC', () => {
  it('rattache à un gap : lien remediee_par, statut en remédiation ; puis lève', async () => {
    const m = monde()
    await m.poser(objets.regle(), objets.initiative(), objets.nc(), gap())
    const r = await rattacherNcAGap(m.deps)({ nc: NC, gap: 'G-03' as GapId })
    expect(r.ok && r.valeur).toMatchObject({ statut: 'en_remediation' })
    expect(r.ok && r.valeur.liens).toContainEqual({ type: 'remediee_par', cible: 'G-03' })
    const levee = await leverNc(m.deps)({ nc: NC })
    expect(levee.ok && levee.valeur.statut).toBe('levee')
    expect(await leverNc(m.deps)({ nc: NC })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('refuse un gap inconnu et une NC levée', async () => {
    const m = monde()
    await m.poser(objets.regle(), objets.initiative(), objets.nc())
    expect(await rattacherNcAGap(m.deps)({ nc: NC, gap: 'G-77' as GapId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    await m.poser(objets.nc({ statut: 'levee' }), gap())
    expect(await rattacherNcAGap(m.deps)({ nc: NC, gap: 'G-03' as GapId })).toMatchObject({ ok: false, erreur: { code: 'transition_interdite' } })
    const fini = monde()
    await fini.poser(objets.regle(), objets.initiative(), objets.nc(), Objet.parse({ ...gap('Résorbé'), statut: 'resorbe' }))
    expect(await rattacherNcAGap(fini.deps)({ nc: NC, gap: 'G-03' as GapId })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('Règles', () => {
  const champs = { titre: 'Réversibilité', niveau: 'standard_technique', force: 'obligatoire', verification: 'entretien', critere: 'Clause présente' } as const

  it('crée une règle active, version 1, ID par famille', async () => {
    const m = monde()
    const a = await creerRegle(m.deps)({ famille: 'saas', ...champs, applicabilite: ['saas'] })
    const b = await creerRegle(m.deps)({ famille: 'saas', ...champs })
    const c = await creerRegle(m.deps)({ famille: 'donnees', ...champs, statut: 'brouillon' })
    expect(a.ok && a.valeur).toMatchObject({ id: 'REG-SAAS-01', statut: 'active', version: 1, origine: 'architecte', applicabilite: ['saas'] })
    expect([b, c].map((r) => r.ok && r.valeur.id)).toEqual(['REG-SAAS-02', 'REG-DON-01'])
    expect(c.ok && c.valeur.statut).toBe('brouillon')
  })
  it('des créations simultanées ne partagent pas d\'ID', async () => {
    const m = monde()
    const rs = await Promise.all(Array.from({ length: 5 }, () => creerRegle(m.deps)({ famille: 'code', ...champs })))
    expect(new Set(rs.map((r) => r.ok && r.valeur.id)).size).toBe(5)
  })
  it('refuse une applicabilité mal formée et un critère vide', async () => {
    const m = monde()
    expect(await creerRegle(m.deps)({ famille: 'saas', ...champs, applicabilite: ['Données Client'] })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await creerRegle(m.deps)({ famille: 'saas', ...champs, critere: ' ' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('modifie : version +1, origine architecte, ancienne version dans l\'historique ; sans changement, rien ne bouge', async () => {
    const m = monde()
    await m.poser(objets.regle({ origine: 'adr', version: 3 }))
    const r = await modifierRegle(m.deps)({ id: REGLE, critere: 'Nouvelle clause' })
    expect(r.ok && r.valeur).toMatchObject({ version: 4, origine: 'architecte', critere: 'Nouvelle clause', modifiePar: 'a.durand' })
    expect(await m.depot.versions(REGLE)).toHaveLength(1)
    const idem = await modifierRegle(m.deps)({ id: REGLE, critere: 'Nouvelle clause' })
    expect(idem.ok && idem.valeur.version).toBe(4)
    // Rien n'est écrit : pas de version d'historique de plus, même avec des espaces de bord que le schéma retire.
    const espaces = await modifierRegle(m.deps)({ id: REGLE, critere: '  Nouvelle clause ' })
    expect(espaces.ok && espaces.valeur.version).toBe(4)
    expect(await m.depot.versions(REGLE)).toHaveLength(1)
  })
  it('ignore les champs hors liste blanche (version, origine, liens, auteur)', async () => {
    const m = monde()
    await m.poser(objets.regle())
    const r = await modifierRegle(m.deps)({ id: REGLE, critere: 'Autre', version: 99, origine: 'adr', creePar: 'pirate', liens: [] } as never)
    expect(r.ok && r.valeur).toMatchObject({ version: 2, origine: 'architecte', creePar: 'a.durand' })
  })
  it('retire une règle, puis refuse de la modifier ; refuse un appel vide et un statut impossible', async () => {
    const m = monde()
    await m.poser(objets.regle())
    expect(await modifierRegle(m.deps)({ id: REGLE })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await modifierRegle(m.deps)({ id: REGLE, statut: 'brouillon' })).toMatchObject({ ok: false, erreur: { code: 'transition_interdite' } })
    expect((await modifierRegle(m.deps)({ id: REGLE, statut: 'retiree' })).ok).toBe(true)
    expect(await modifierRegle(m.deps)({ id: REGLE, critere: 'x' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('Gaps, enjeux, applications', () => {
  it('crée un enjeu validé (SDSI) ou proposé (initiative)', async () => {
    const m = monde()
    const a = await creerEnjeu(m.deps)({ titre: 'Distribution', origine: 'sdsi', horizon: 2028 })
    const b = await creerEnjeu(m.deps)({ titre: 'Nouveau', origine: 'initiative' })
    expect([a, b].map((r) => r.ok && [r.valeur.id, r.valeur.statut])).toEqual([['ENJ-01', 'valide'], ['ENJ-02', 'propose']])
    expect(await creerEnjeu(m.deps)({ titre: 'x', origine: 'sdsi', horizon: 1999 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
  it('crée un gap lié à son enjeu et à ses applications', async () => {
    const m = monde()
    await creerEnjeu(m.deps)({ titre: 'Distribution', origine: 'sdsi' })
    await m.poser(objets.application())
    const r = await creerGap(m.deps)({ titre: 'Souscription manuelle', priorite: 'haute', etatActuel: 'PDF', etatCible: 'En ligne', enjeu: 'ENJ-01' as never, applications: ['APP-001' as AppId] })
    expect(r.ok && r.valeur).toMatchObject({ id: 'G-01', statut: 'ouvert', liens: [{ type: 'sert', cible: 'ENJ-01' }, { type: 'porte_sur', cible: 'APP-001' }] })
    expect(await creerGap(m.deps)({ titre: 'x', priorite: 'basse', etatActuel: 'a', etatCible: 'b', enjeu: 'ENJ-77' as never })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('crée une application sous le prochain ID libre, jamais en écrasant une existante, avec le nombre d\'utilisateurs', async () => {
    const m = monde()
    await m.poser(objets.application({ domaine: 'Contrats', titre: 'Existante' }))
    const r = await creerApplication(m.deps)({ titre: 'Téléconsultation', nature: 'saas', hebergement: 'saas', criticite: 'haute', editeur: 'Doctolib', utilisateurs: 800 })
    expect(r.ok && r.valeur).toMatchObject({ id: 'APP-002', titre: 'Téléconsultation', editeur: 'Doctolib', nombreUtilisateurs: { valeur: 800, provenance: 'saisi' } })
    const lue = await m.deps.depot.lire('APP-001' as AppId)
    expect(lue.ok && lue.valeur).toMatchObject({ titre: 'Existante', domaine: 'Contrats' })
  })
  it('met à jour une application (TIME en simple champ) sans effacer ce qui n\'est pas fourni', async () => {
    const m = monde()
    await m.poser(objets.application({ domaine: 'Contrats' }))
    const r = await mettreAJourApplication(m.deps)({ id: 'APP-001' as AppId, time: 'migrate', timeJustification: 'Fin de support 2027' })
    expect(r.ok && r.valeur).toMatchObject({ time: 'migrate', timeJustification: 'Fin de support 2027', domaine: 'Contrats', modifiePar: 'a.durand' })
    const efface = await mettreAJourApplication(m.deps)({ id: 'APP-001' as AppId, domaine: null })
    expect(efface.ok && efface.valeur.domaine).toBeNull()
  })
  it('crée l\'application si elle n\'existe pas (champs obligatoires requis), refuse une transition impossible', async () => {
    const m = monde()
    expect(await mettreAJourApplication(m.deps)({ id: 'APP-002' as AppId, time: 'invest' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    const cree = await mettreAJourApplication(m.deps)({ id: 'APP-002' as AppId, titre: 'CRM', statut: 'cible', nature: 'saas', hebergement: 'saas', criticite: 'moyenne' })
    expect(cree.ok && cree.valeur).toMatchObject({ id: 'APP-002', creePar: 'a.durand', statut: 'cible' })
    expect(await mettreAJourApplication(m.deps)({ id: 'APP-002' as AppId, statut: 'decommissionnee' })).toMatchObject({ ok: false, erreur: { code: 'transition_interdite' } })
    expect(await mettreAJourApplication(m.deps)({ id: 'APP-002' as AppId, finSupport: 1900 })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})
