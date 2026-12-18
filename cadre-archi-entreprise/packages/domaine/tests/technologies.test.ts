import { describe, expect, it } from 'vitest'
import {
  Application, applicationsImpactees, catalogueTechnologies, datesCoherentes, DatesVersion, etatRevue, niveauVersion, SEUILS_NOTATION_PAR_DEFAUT, correspondancesStack, critereFinDeSupport, daterChangementsFin, detailTechnologie, enregistrerVersionDans, erreursLiens,
  finAtteinteALaDate, finDeSupportApplication, finRetenue, noteProposee, Objet, positionnerVersionDans, proposerProduit, sansNotationVide, signauxReferentielTechno, Technologie,
  versionsInconnues, type Lien,
} from '../src/index.ts'

// Données fictives de la maquette 07 ; date du jour : 6 décembre 2026.
const AUJ = '2026-12-06'
const communs = { tags: [], creeLe: '2026-11-20', creePar: 'a.durand', modifieLe: '2026-11-28', modifiePar: 'a.durand' }

const tech = (id: string, titre: string, versions: object[], surcharge: object = {}): Technologie =>
  Technologie.parse({ ...communs, id, type: 'technologie', statut: 'active', titre, categorie: 'socle_execution', versions, ...surcharge })

const NODE = tech('TEC-001', 'Node.js', [
  { cycle: '22', finSupportActif: '2025-10-21', finSecurite: '2027-04-30', source: 'endoflife', position: 'strategic' },
  { cycle: '24', finSecurite: '2028-04-30', source: 'endoflife', position: 'invest' },
], { produitEndoflife: 'nodejs' })
const PG = tech('TEC-002', 'PostgreSQL', [{ cycle: '15', finSecurite: '2027-11-11', source: 'endoflife' }], { categorie: 'base_de_donnees', produitEndoflife: 'postgresql' })
const WIN = tech('TEC-003', 'Windows Server', [{ cycle: '2016', finSecurite: '2027-01-12', source: 'endoflife', position: 'decommission' }], { categorie: 'systeme' })
const K8S = tech('TEC-004', 'Kubernetes managé', [{ cycle: 'plateforme', sansCalendrier: true, motif: 'service de la plateforme' }], { categorie: 'integration_plateforme' })
const TOUTES = [NODE, PG, WIN, K8S]

const utilise = (cible: string, ...versions: string[]): Lien => ({ type: 'utilise', cible, versions } as Lien)
const app = (id: string, liens: Lien[], surcharge: object = {}): Application =>
  Application.parse({ ...communs, id, type: 'application', statut: 'actuelle', nature: 'developpement', hebergement: 'cloud', criticite: 'haute', titre: id, liens, ...surcharge })

describe('UX-E10-F04 : schéma de la technologie', () => {
  it('lit une technologie, refuse un cycle en double, un cycle ou un produit hors motif', () => {
    expect(Objet.safeParse({ ...communs, id: 'TEC-001', type: 'technologie', statut: 'active', titre: 'Node.js', categorie: 'socle_execution' }).success).toBe(true)
    expect(Technologie.safeParse({ ...NODE, versions: [...NODE.versions, NODE.versions[0]] }).error?.issues[0]?.message).toBe('cycle_en_double')
    expect(Technologie.safeParse({ ...NODE, versions: [{ cycle: '../22' }] }).success).toBe(false)
    expect(Technologie.safeParse({ ...NODE, produitEndoflife: '../etc' }).success).toBe(false)
    expect(Technologie.safeParse({ ...NODE, produitEndoflife: 'node/js' }).success).toBe(false)
  })

  it('le lien `utilise` exige au moins une version, sans doublon, et le couple application → technologie', () => {
    const a = app('APP-002', [utilise('TEC-001', '22')])
    expect(erreursLiens(a)).toEqual([])
    expect(Application.safeParse({ ...a, liens: [{ type: 'utilise', cible: 'TEC-001', versions: [] }] }).success).toBe(false)
    expect(Application.safeParse({ ...a, liens: [{ type: 'utilise', cible: 'TEC-001', versions: ['22', '22'] }] }).success).toBe(false)
    expect(erreursLiens({ ...a, liens: [{ type: 'utilise', cible: 'APP-003', versions: ['1'] } as Lien] })[0]).toMatchObject({ code: 'lien_couple_interdit' })
    expect(versionsInconnues(utilise('TEC-001', '22', '18'), NODE)).toEqual(['18'])
  })

  it('fichier : versions sans leurs clés nulles ou fausses, produit nul omis', () => {
    const entete = sansNotationVide({ ...K8S } as Record<string, unknown>)
    expect(entete).not.toHaveProperty('produitEndoflife')
    expect(entete['versions']).toEqual([{ cycle: 'plateforme', sansCalendrier: true, source: 'manuelle', motif: 'service de la plateforme' }])
  })
})

describe('UX-E10-F04 : fin de support calculée', () => {
  it('APP-002 : Node.js 22 (avril 2027) et PostgreSQL 15 → avril 2027, critère « moins de 2 ans » (3)', () => {
    const a = app('APP-002', [utilise('TEC-001', '22'), utilise('TEC-002', '15')])
    const fin = finDeSupportApplication(a, TOUTES)
    expect(fin).toEqual({ le: '2027-04-30', atteinte: false, connueLe: null, ref: 'TEC-001:22', source: 'technologie' })
    expect(critereFinDeSupport(fin, AUJ)).toBe('moins_de_2_ans')
  })

  it('APP-006 : Windows Server 2016 passé au 1er février 2027 → hors support, santé plafonnée à 2', () => {
    const a = app('APP-006', [utilise('TEC-003', '2016')], { criteres: { dette: { valeur: 'faible', provenance: 'saisi', par: 'a', le: AUJ }, stabilite: { valeur: 'bonne', provenance: 'saisi', par: 'a', le: AUJ } } })
    const niveau = critereFinDeSupport(finDeSupportApplication(a, TOUTES), '2027-02-01')
    expect(niveau).toBe('hors_support')
    expect(noteProposee('sante', { criteres: a.criteres, finDeSupport: niveau, noteArchitecture: null })).toMatchObject({ note: 2, plafonnee: true })
  })

  it('Kubernetes sans calendrier seul et pas d\'année : critère vide ; repli sur l\'année saisie sinon', () => {
    expect(finDeSupportApplication(app('APP-007', [utilise('TEC-004', 'plateforme')]), TOUTES)).toBeNull()
    expect(critereFinDeSupport(null, AUJ)).toBeNull()
    expect(finDeSupportApplication(app('APP-007', [utilise('TEC-004', 'plateforme')], { finSupport: 2030 }), TOUTES)).toEqual({ le: '2030-12-31', atteinte: false, connueLe: null, ref: null, source: 'repli' })
    expect(finDeSupportApplication(app('APP-008', []), TOUTES)).toBeNull()
    expect(finRetenue({ finSecurite: '2027-01-01', sansCalendrier: true, finAtteinte: false })).toBeNull()
  })

  it('critère aux bornes : aujourd\'hui (pas encore passé), deux ans pile (supportée)', () => {
    expect(critereFinDeSupport({ le: AUJ, atteinte: false }, AUJ)).toBe('moins_de_2_ans')
    expect(critereFinDeSupport({ le: '2026-12-05', atteinte: false }, AUJ)).toBe('hors_support')
    expect(critereFinDeSupport({ le: '2028-12-06', atteinte: false }, AUJ)).toBe('supportee')
    expect(critereFinDeSupport({ le: '2028-12-05', atteinte: false }, AUJ)).toBe('moins_de_2_ans')
  })
})

describe('UX-E10-F05 : fin atteinte sans date (`eol: true`, LLD N5-5)', () => {
  const ATTEINTE = tech('TEC-009', 'Vieux socle', [
    { cycle: '1', finAtteinte: true, source: 'endoflife', synchroniseeLe: '2026-11-29' },
    { cycle: '2', finSecurite: '2030-01-01', source: 'endoflife' },
  ])
  it('hors support sans date fabriquée : critère, fin de l\'application, niveau de version, catalogue en alerte', () => {
    const a = app('APP-020', [utilise('TEC-009', '1', '2')])
    const fin = finDeSupportApplication(a, [ATTEINTE])
    expect(fin).toEqual({ le: null, atteinte: true, connueLe: '2026-11-29', ref: 'TEC-009:1', source: 'technologie' })
    expect(critereFinDeSupport(fin, AUJ)).toBe('hors_support')
    expect(finRetenue({ finSecurite: null, sansCalendrier: false, finAtteinte: true })).toBeNull()
    expect(niveauVersion({ finSecurite: null, sansCalendrier: false, finAtteinte: true }, AUJ)).toBe('hors_support')
    const cat = catalogueTechnologies([ATTEINTE], [{ ...a, criticite: 'haute' }], AUJ)
    expect(cat.lignes[0]).toMatchObject({ cycle: '1', finRetenue: null, finAtteinte: true, niveau: 'hors_support', sansCalendrier: false, applications: 1 })
    expect(cat.alerte).toMatchObject({ versions: 1, applications: 1, criticiteHaute: 1 })
  })
  it('signal `fin_support` le jour où le fait est connu, après la revue seulement', () => {
    const fin = { le: null, connueLe: '2026-11-29', ref: 'TEC-009:1' }
    const revue = (revueNotationLe: string) => etatRevue({ app: app('APP-020', [], { santeTechnique: 3, revueNotationLe }), evenements: [], finDeSupport: fin, aujourdhui: AUJ, seuils: SEUILS_NOTATION_PAR_DEFAUT })
    expect(revue('2026-11-01').motifs).toEqual([{ motif: 'fin_support', ref: 'TEC-009:1', le: '2026-11-29' }])
    expect(revue('2026-11-29').aRevoir).toBe(false)
  })
  it('incohérent : fin atteinte avec une date de fin ou « sans calendrier » ; support terminé avec sa date', () => {
    expect(datesCoherentes(DatesVersion.parse({ finAtteinte: true, finSecurite: '2025-01-01' }))).toBe(false)
    expect(datesCoherentes(DatesVersion.parse({ finAtteinte: true, sansCalendrier: true }))).toBe(false)
    expect(datesCoherentes(DatesVersion.parse({ supportActifTermine: true, finSupportActif: '2025-01-01' }))).toBe(false)
    expect(datesCoherentes(DatesVersion.parse({ finAtteinte: true, supportActifTermine: true }))).toBe(true)
  })
  it('daterChangementsFin : passer en fin atteinte est un changement daté', () => {
    const avant = tech('TEC-009', 'Vieux socle', [{ cycle: '1', sansCalendrier: true, source: 'endoflife' }])
    const apres = { ...avant, versions: avant.versions.map((v) => ({ ...v, sansCalendrier: false, finAtteinte: true })) }
    expect(daterChangementsFin(avant, apres, AUJ).versions[0]?.finModifieeLe).toBe(AUJ)
  })
})

describe('UX-E10-F04 : versions, positions, fait daté', () => {
  it('corriger une version synchronisée exige un motif et garde la valeur de la source ; suivreSource la rétablit', () => {
    expect(enregistrerVersionDans(NODE, { cycle: '22', dates: { finSecurite: '2027-10-31' } })).toMatchObject({ ok: false, erreur: { detail: 'motif_requis' } })
    const corrige = enregistrerVersionDans(NODE, { cycle: '22', dates: { finSecurite: '2027-10-31' }, motif: 'contrat éditeur' })
    if (!corrige.ok) throw new Error('refus')
    const v = corrige.valeur.versions[0]
    expect(v).toMatchObject({ source: 'manuelle', motif: 'contrat éditeur', finSecurite: '2027-10-31', position: 'strategic' })
    expect(v?.valeurSource).toMatchObject({ finSecurite: '2027-04-30', finSupportActif: '2025-10-21' })
    const retour = enregistrerVersionDans(corrige.valeur, { cycle: '22', suivreSource: true })
    expect(retour.ok && retour.valeur.versions[0]).toMatchObject({ source: 'endoflife', motif: null, valeurSource: null, finSecurite: '2027-04-30' })
  })

  it('ajout manuel ou suivi de la source ; refus : produit absent, dates incohérentes, cycle invalide', () => {
    const ajout = enregistrerVersionDans(WIN, { cycle: '2019', dates: { sortie: '2018-10-02', finSecurite: '2029-01-09' } })
    expect(ajout.ok && ajout.valeur.versions.map((v) => v.cycle)).toEqual(['2016', '2019'])
    expect(enregistrerVersionDans(NODE, { cycle: '26', suivreSource: true }).ok).toBe(true)
    expect(enregistrerVersionDans(WIN, { cycle: '2022', suivreSource: true })).toMatchObject({ ok: false, erreur: { detail: 'produit_absent' } })
    expect(enregistrerVersionDans(WIN, { cycle: '2022', dates: { finSupportActif: '2030-01-01', finSecurite: '2029-01-01' } })).toMatchObject({ ok: false, erreur: { detail: 'dates_incoherentes' } })
    expect(enregistrerVersionDans(WIN, { cycle: '2022', dates: { sortie: '2031-01-01', finSecurite: '2029-01-01' } })).toMatchObject({ ok: false, erreur: { detail: 'dates_incoherentes' } })
    expect(enregistrerVersionDans(WIN, { cycle: 'a b', dates: {} })).toMatchObject({ ok: false, erreur: { chemin: 'cycle' } })
    expect(enregistrerVersionDans(WIN, { cycle: '2022', dates: { finSecurite: '2029-02-30' } })).toMatchObject({ ok: false, erreur: { detail: 'valeur_invalide' } })
  })

  it('position : posée, effacée, version inconnue refusée', () => {
    const r = positionnerVersionDans(NODE, '22', 'tolerate')
    expect(r.ok && r.valeur.versions[0]?.position).toBe('tolerate')
    const n = positionnerVersionDans(NODE, '22', null)
    expect(n.ok && n.valeur.versions[0]?.position).toBeNull()
    expect(positionnerVersionDans(NODE, '18', 'invest')).toMatchObject({ ok: false, erreur: { detail: 'version_inconnue' } })
  })

  it('daterChangementsFin : changement effectif daté, jamais à la création, ni pour la dernière version, ni pour la source seule', () => {
    expect(daterChangementsFin(null, NODE, AUJ)).toBe(NODE)
    const plusTard = { ...NODE, versions: NODE.versions.map((v) => (v.cycle === '22' ? { ...v, finSecurite: '2027-06-30' } : v)) }
    expect(daterChangementsFin(NODE, plusTard, AUJ).versions[0]?.finModifieeLe).toBe(AUJ)
    expect(daterChangementsFin(NODE, plusTard, AUJ).versions[1]?.finModifieeLe).toBeNull()
    const mineure = { ...NODE, versions: NODE.versions.map((v) => ({ ...v, derniereVersion: '22.12.0' })) }
    expect(daterChangementsFin(NODE, mineure, AUJ)).toBe(mineure)
    const source = { ...NODE, versions: NODE.versions.map((v) => ({ ...v, valeurSource: { sortie: null, finSupportActif: null, finSecurite: '2030-01-01', supportEtendu: null, lts: false, derniereVersion: null, sansCalendrier: false, finAtteinte: false, supportActifTermine: false, supportEtenduTermine: false } })) }
    expect(daterChangementsFin(NODE, source, AUJ)).toBe(source)
  })

  it('signal `referentiel_techno` des seules versions utilisées et changées', () => {
    const date = { ...NODE, versions: NODE.versions.map((v) => (v.cycle === '22' ? { ...v, finModifieeLe: '2026-12-01' } : v)) }
    expect(signauxReferentielTechno(app('APP-002', [utilise('TEC-001', '22')]), [date])).toEqual([{ motif: 'referentiel_techno', ref: 'TEC-001:22', le: '2026-12-01' }])
    expect(signauxReferentielTechno(app('APP-003', [utilise('TEC-001', '24')]), [date])).toEqual([])
  })
})

describe('UX-E10-F04 : produit proposé, reprise de la stack, catalogue', () => {
  it('proposerProduit', () => {
    expect(proposerProduit('Node.js')).toBe('nodejs')
    expect(proposerProduit('Windows Server')).toBe('windows-server')
    expect(proposerProduit('PostgreSQL')).toBe('postgresql')
    expect(proposerProduit('Élan')).toBe('elan')
    expect(proposerProduit('—')).toBeNull()
  })

  it('correspondancesStack : nom et version reconnus, déjà liée signalée', () => {
    const a = app('APP-002', [utilise('TEC-002', '15')], { stack: ['Node.js 22', 'PostgreSQL 15', 'Redis', 'Vue 3'] })
    expect(correspondancesStack(a, TOUTES)).toEqual([
      { texte: 'Node.js 22', technologie: 'TEC-001', titre: 'Node.js', cycle: '22', dejaLiee: false },
      { texte: 'PostgreSQL 15', technologie: 'TEC-002', titre: 'PostgreSQL', cycle: '15', dejaLiee: true },
    ])
  })

  it('catalogue : lignes, compteurs, alerte (versions en fin avant aujourd\'hui + 24 mois, applications, criticité haute)', () => {
    const apps = [
      app('APP-002', [utilise('TEC-001', '22'), utilise('TEC-002', '15')]),
      app('APP-006', [utilise('TEC-003', '2016')], { criticite: 'moyenne' }),
      app('APP-009', [utilise('TEC-001', '22')]),
    ]
    const c = catalogueTechnologies([...TOUTES, tech('TEC-005', 'Kafka', [], { categorie: 'integration_plateforme', statut: 'retiree' })], apps, AUJ)
    expect(c.lignes.map((l) => `${l.technologie}:${l.cycle ?? '-'}`)).toEqual(['TEC-001:22', 'TEC-001:24', 'TEC-002:15', 'TEC-003:2016', 'TEC-005:-', 'TEC-004:plateforme'])
    expect(c.lignes[0]).toMatchObject({ applications: 2, niveau: 'moins_de_2_ans', finRetenue: '2027-04-30', position: 'strategic' })
    expect(c.compteurs).toEqual({ technologies: 4, versions: 5, parPosition: { invest: 1, strategic: 1, tolerate: 0, decommission: 1 }, nonPositionnees: 2, classees: 2, dates: { endoflife: 4, manuelle: 1 } })
    expect(c.alerte).toEqual({ avant: '2028-12-06', versions: 3, applications: 3, criticiteHaute: 2 })
  })

  it('finAtteinteALaDate : vrai si la fin est atteinte sans date ou si la fin retenue est passée, faux sinon (jamais le seul drapeau stocké)', () => {
    const v = (d: object) => DatesVersion.parse(d)
    expect(finAtteinteALaDate(v({ finSecurite: '2025-04-30' }), AUJ)).toBe(true)
    expect(finAtteinteALaDate(v({ finSecurite: '2026-12-06' }), AUJ)).toBe(false)
    expect(finAtteinteALaDate(v({ finSecurite: '2027-04-30' }), AUJ)).toBe(false)
    expect(finAtteinteALaDate(v({ finAtteinte: true }), AUJ)).toBe(true)
    expect(finAtteinteALaDate(v({}), AUJ)).toBe(false)
    expect(finAtteinteALaDate(v({ sansCalendrier: true, finSecurite: '2020-01-01' }), AUJ)).toBe(false)
    // Détail lu : le drapeau stocké reste faux, le champ rendu suit la date du jour.
    const vieille = tech('TEC-010', 'Ancien', [{ cycle: '1', finSecurite: '2024-01-01', source: 'endoflife' }])
    expect(vieille.versions[0]?.finAtteinte).toBe(false)
    expect(detailTechnologie(vieille, [], AUJ).versions[0]).toMatchObject({ finRetenue: '2024-01-01', finAtteinte: true, niveau: 'hors_support' })
  })

  it('détail : applications par version, produit proposé', () => {
    const d = detailTechnologie(WIN, [app('APP-006', [utilise('TEC-003', '2016')])], AUJ)
    expect(d).toEqual({ produitPropose: 'windows-server', versions: [{ cycle: '2016', finRetenue: '2027-01-12', finAtteinte: false, niveau: 'moins_de_2_ans', applications: [{ id: 'APP-006', titre: 'APP-006' }] }] })
    expect(detailTechnologie(NODE, [], AUJ).produitPropose).toBeNull()
  })

  it('applications impactées : hors support, moins de 2 ans, à décommissionner, tri gravité puis criticité, aucune', () => {
    const vieille = tech('TEC-010', 'Ancien', [{ cycle: '1', finSecurite: '2024-08-01', source: 'endoflife' }, { cycle: '2', finSecurite: '2030-01-01', source: 'endoflife' }])
    const apps = [
      app('APP-001', [utilise('TEC-010', '2')], { criticite: 'basse' }),
      app('APP-002', [utilise('TEC-010', '1')], { criticite: 'basse' }),
      app('APP-003', [utilise('TEC-010', '1')], { criticite: 'haute' }),
      app('APP-004', [utilise('TEC-010', '2')], { criticite: 'moyenne', statut: 'a_decommissionner' }),
      app('APP-005', [utilise('TEC-003', '2016')]),
      app('APP-006', [utilise('TEC-010', '1')], { statut: 'decommissionnee' }),
    ]
    expect(applicationsImpactees(vieille, apps, AUJ).map((a) => [a.id, a.raison])).toEqual([['APP-003', 'hors_support'], ['APP-002', 'hors_support'], ['APP-004', 'a_decommissionner']])
    expect(applicationsImpactees(WIN, apps, AUJ).map((a) => [a.id, a.raison, a.finRetenue])).toEqual([['APP-005', 'moins_de_2_ans', '2027-01-12']])
    expect(applicationsImpactees(NODE, [], AUJ)).toEqual([])
    expect(applicationsImpactees(PG, apps, AUJ)).toEqual([])
  })

  it('ajout d’une version déjà au catalogue : refusé (cycle_en_double), la correction reste permise', () => {
    const t1 = tech('TEC-020', 'Lib', [{ cycle: '1.0', source: 'manuelle' }])
    const r = enregistrerVersionDans(t1, { cycle: '1.0', ajout: true, dates: {} })
    expect(r.ok).toBe(false)
    expect(r.ok ? '' : JSON.stringify(r.erreur)).toContain('cycle_en_double')
    expect(enregistrerVersionDans(t1, { cycle: '1.0', dates: { sortie: '2026-01-01' } }).ok).toBe(true)
    expect(enregistrerVersionDans(t1, { cycle: '2.0', ajout: true, dates: {} }).ok).toBe(true)
  })
})

describe('decouperSaisieTechnologie', () => {
  it('coupe au premier mot qui commence par un chiffre', async () => {
    const { decouperSaisieTechnologie: d } = await import('../src/technologies.ts')
    expect(d('redis 6.2')).toEqual({ nom: 'redis', version: '6.2' })
    expect(d('Windows Server 2019')).toEqual({ nom: 'windows server', version: '2019' })
    expect(d('node.js')).toEqual({ nom: 'node.js', version: '' })
    expect(d('')).toEqual({ nom: '', version: '' })
  })
})
