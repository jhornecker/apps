import { describe, expect, it } from 'vitest'
import { apercuNotation, lireCarteTime, lireNotationParc, lireOngletNotation, lireSyntheseNotation } from '../src/index.ts'
import { mondeParc } from './parc-fictif.ts'

// UX-E10-L4 (F08, F09 ; LLD docs/lld/UX-E10-F09.md) : un test par requête, sur le parc fictif des maquettes 02 et 06.

const valeur = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: unknown }): T => {
  if (!r.ok) throw new Error(JSON.stringify(r.erreur))
  return r.valeur
}

describe('lireNotationParc', () => {
  it('tri par défaut : priorité de refonte puis utilisateurs (APP-006, APP-002, APP-001 en tête) ; compteurs ; options selon le rôle', async () => {
    const m = await mondeParc()
    const parc = valeur(await lireNotationParc(m.deps)())
    expect(parc.lignes.slice(0, 4).map((l) => l.application)).toEqual(['APP-006', 'APP-002', 'APP-001', 'APP-005'])
    expect(parc.tri).toBeNull()
    expect(parc.compteurs).toEqual({ applications: 10, placees: 8, sansNote: 2, aRevoir: 4, propositions: 0 })
    const app002 = parc.lignes.find((l) => l.application === 'APP-002')
    expect(app002).toMatchObject({ prioriteRefonte: 'haute', utilisateurs: 1400, marques: { forcee: true, placeeALaMain: false }, revue: { statut: 'a_revoir' } })
    expect(app002?.sante).toMatchObject({ retenue: 3, mode: 'forcee', proposee: 4, motif: 'Montée de version du socle planifiée en T1 2027 (INI-001)' })
    expect(app002?.sante.options.map((o) => `${o.valeur}:${o.mode}`)).toEqual(['proposee:proposee', '1:forcee', '2:forcee', '3:forcee', '5:forcee'])
    expect(app002?.revue.motifs[0]).toEqual({ motif: 'livraison', ref: 'INI-014', le: '2026-11-28', objet: null, fin: null, dansMois: null })
    expect(parc.lignes.find((l) => l.application === 'APP-007')?.revue.motifs[0]).toEqual({ motif: 'fin_support', ref: 'TEC-008:11', le: '2026-10-30', objet: 'Java 11', fin: '2027-04-30', dansMois: 4 })
    const app009 = parc.lignes.find((l) => l.application === 'APP-009')
    expect(app009?.sante.options.every((o) => o.mode === 'manuelle')).toBe(true)
    expect(parc.gestes.importer).toEqual({ permis: true, raison: null })
    expect(parc.gestes.assistant).toEqual({ permis: false, raison: 'assistant_inactif' })

    const lecteur = await mondeParc(['lecteur'])
    const lu = valeur(await lireNotationParc(lecteur.deps)())
    expect(lu.lignes.every((l) => !l.modifiable && l.sante.options.length === 0)).toBe(true)
  })

  it('tri par une colonne, valeurs vides en bas ; tri invalide refusé', async () => {
    const m = await mondeParc()
    const desc = valeur(await lireNotationParc(m.deps)({ tri: 'utilisateurs', sens: 'desc' }))
    expect(desc.lignes.map((l) => l.application)).toEqual(['APP-008', 'APP-006', 'APP-002', 'APP-001', 'APP-009', 'APP-003', 'APP-005', 'APP-007', 'APP-010', 'APP-004'])
    const asc = valeur(await lireNotationParc(m.deps)({ tri: 'sante', sens: 'asc' }))
    expect(asc.lignes.at(-1)?.application).toBe('APP-010')
    expect(asc.tri).toEqual({ cle: 'sante', sens: 'asc' })
    expect(await lireNotationParc(m.deps)({ tri: 'x' })).toMatchObject({ ok: false, erreur: { chemin: 'tri' } })
  })
})

describe('lireCarteTime', () => {
  it('place par les notes retenues ; APP-009 et APP-010 non placées ; APP-001 avec écart ; taille, tranches, panneaux', async () => {
    const m = await mondeParc()
    const carte = valeur(await lireCarteTime(m.deps)())
    expect(carte.compteurs).toEqual({ applications: 10, placees: 8, nonPlacees: 2, ecarts: 1, aRevoir: 4 })
    const app001 = carte.points.find((p) => p.application === 'APP-001')
    expect(app001).toMatchObject({ sante: 2, adequation: 2, propose: 'eliminate', decide: 'migrate', ecart: true, aRevoir: true, rayon: 16 })
    expect(carte.points.find((p) => p.application === 'APP-004')).toMatchObject({ rayon: null, utilisateurs: null })
    expect(carte.points.find((p) => p.application === 'APP-002')?.tranche).toBe('proche')
    expect(carte.points.find((p) => p.application === 'APP-003')?.tranche).toBe('sans_objet')
    expect(carte.points.map((p) => `${p.application}:${p.tranche}`)).toEqual(['APP-001:moyenne', 'APP-002:proche', 'APP-003:sans_objet', 'APP-004:sans_objet', 'APP-005:lointaine', 'APP-006:proche', 'APP-007:proche', 'APP-008:sans_objet'])
    expect(carte.points.filter((p) => p.marques.placeeALaMain)).toEqual([])
    expect(carte.aRevoir.find((a) => a.application === 'APP-007')?.motif).toMatchObject({ objet: 'Java 11', dansMois: 4 })
    expect(carte.nonPlacees).toEqual([
      { application: 'APP-009', titre: 'Application mobile terrain', decide: null, manques: [{ axe: 'sante', proposee: null, assistant: null }, { axe: 'adequation', proposee: 4, assistant: null }] },
      { application: 'APP-010', titre: 'GED documentaire', decide: 'tolerate', manques: [{ axe: 'sante', proposee: 5, assistant: null }, { axe: 'adequation', proposee: null, assistant: null }] },
    ])
    expect(carte.priorites.map((p) => p.application)).toEqual(['APP-006', 'APP-002', 'APP-001', 'APP-005'])
    expect(carte.ecarts).toEqual([{ application: 'APP-001', titre: 'ERP gestion commerciale', propose: 'eliminate', decide: 'migrate', justification: 'Remplacement par le futur ERP' }])
    expect(carte.aRevoir.map((a) => `${a.application}:${a.motif.motif}`)).toEqual(['APP-001:revue_planifiee', 'APP-002:livraison', 'APP-007:fin_support', 'APP-008:revue_planifiee'])
    expect(carte.legende.tranches[0]).toEqual({ code: 'proche', de: null, a: 2027 })
    expect(carte.legende.tailles.map((t) => t.utilisateurs)).toEqual([100, 1000, 3000])
    expect(carte.filtres.domaines).toContain('Ventes')
  })

  it('rang distinct dans une case : APP-001 et APP-006 en 2 × 2 ont les rangs 0 et 1, seules les autres cases restent à 0', async () => {
    const carte = valeur(await lireCarteTime((await mondeParc()).deps)())
    expect(carte.points.filter((p) => p.rang > 0).map((p) => p.application)).toEqual(['APP-006'])
    const cases = new Map<string, number[]>()
    for (const p of carte.points) cases.set(`${String(p.sante)}:${String(p.adequation)}`, [...(cases.get(`${String(p.sante)}:${String(p.adequation)}`) ?? []), p.rang])
    for (const rangs of cases.values()) expect(rangs).toEqual(rangs.map((_, i) => i))
    expect(cases.get('2:2')).toEqual([0, 1])
  })

  it('filtres domaine et criticité ; criticité inconnue refusée', async () => {
    const m = await mondeParc()
    const ventes = valeur(await lireCarteTime(m.deps)({ domaine: 'Ventes', criticite: 'haute' }))
    expect(ventes.points.map((p) => p.application)).toEqual(['APP-001', 'APP-002'])
    expect(ventes.filtres.domaines.length).toBeGreaterThan(2)
    expect(await lireCarteTime(m.deps)({ criticite: 'extreme' })).toMatchObject({ ok: false, erreur: { chemin: 'criticite' } })
  })
})

describe('apercuNotation', () => {
  it('dette forte : santé proposée plafonnée à 2 ; forcer demande un motif ; TIME et priorité suivent les choix', async () => {
    const m = await mondeParc()
    const ap = valeur(await apercuNotation(m.deps)({ id: 'APP-002', dette: 'forte', sante: 'proposee' }))
    expect(ap.sante.proposition).toMatchObject({ note: 2, plafonnee: true, criteresAuPlusBas: ['dette'] })
    expect(ap.sante.choix).toEqual({ mode: 'proposee', note: 2 })
    expect(ap.time.propose).toBe('migrate')
    expect(ap.time.ecart).toBe(true)
    const force = valeur(await apercuNotation(m.deps)({ id: 'APP-002', dette: 'forte', sante: '4', adequation: '2', utilisateurs: '200' }))
    expect(force.sante).toMatchObject({ choix: { mode: 'forcee', note: 4 }, motifDemande: true })
    expect(force.prioriteRefonte).toBe('basse')
    expect(force.finDeSupport).toMatchObject({ niveau: 'moins_de_2_ans', le: '2027-04-30', ref: 'TEC-001:22', objet: 'Node.js 22' })
  })

  it('note et avis d\'architecture non enregistrés entrent dans la santé ; saisie invalide refusée ; rien n\'est écrit', async () => {
    const m = await mondeParc()
    const avant = (await m.depot.versions('APP-002' as never)).length
    const ap = valeur(await apercuNotation(m.deps)({ id: 'APP-002', architecte: '1', familles: 'integration:ecart_majeur,securite:conforme' }))
    expect(ap.architecture).toEqual({ note: 3, niveau: 'familles' })
    expect(ap.sante.proposition.comptes.map((x) => x.critere)).toContain('architecture')
    expect(await apercuNotation(m.deps)({ id: 'APP-002', dette: 'enorme' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
    expect(await apercuNotation(m.deps)({ id: 'APP-002', sante: '9' })).toMatchObject({ ok: false, erreur: { chemin: 'sante' } })
    expect(await apercuNotation(m.deps)({ id: 'APP-002', familles: 'inconnue:conforme' })).toMatchObject({ ok: false, erreur: { chemin: 'familles' } })
    expect((await m.depot.versions('APP-002' as never)).length).toBe(avant)
  })
})

describe('lireOngletNotation', () => {
  it('notation, aperçu de l\'état lu, choix initiaux, technologies et leurs fins, gestes selon le rôle', async () => {
    const m = await mondeParc()
    const o = valeur(await lireOngletNotation(m.deps)({ id: 'APP-002' }))
    expect(o.choix).toEqual({ sante: '3', adequation: 'proposee' })
    expect(o.apercu.sante.choix).toEqual({ mode: 'forcee', note: 3 })
    expect(o.apercu.time.propose).toBe('invest')
    expect(o.technologies.map((t) => `${t.titre}:${t.niveau ?? '-'}`)).toEqual(['Node.js:moins_de_2_ans', 'PostgreSQL:moins_de_2_ans', 'Vue:-'])
    expect(o.gestes.noter).toEqual({ permis: true, raison: null })
    // Ajoutables (m9) : actives, pas déjà liées (TEC-007 retirée, TEC-001, 002, 005 liées).
    expect(o.ajoutables.map((a) => a.technologie)).toEqual(['TEC-006', 'TEC-008', 'TEC-004', 'TEC-003'])
    expect(o.ajoutables.find((a) => a.technologie === 'TEC-008')?.versions).toEqual(['8', '11', '21'])
    expect(o.signaux.map((s) => `${s.motif}:${s.objet ?? '-'}:${String(s.dansMois)}`)).toEqual(['livraison:-:null', 'fin_support:Node.js 22:4'])
    expect(o.gestes.assistant.raison).toBe('assistant_inactif')
    const lecteur = await mondeParc(['lecteur'])
    const lu = valeur(await lireOngletNotation(lecteur.deps)({ id: 'APP-002' }))
    expect([lu.gestes.noter, lu.gestes.revue, lu.gestes.architecture, lu.gestes.technologies].every((g) => g.raison === 'role')).toBe(true)
    expect(await lireOngletNotation(m.deps)({ id: 'APP-404' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('lireSyntheseNotation', () => {
  it('notation et décision qui a posé le TIME ; sans décision : nulle', async () => {
    const m = await mondeParc()
    const s = valeur(await lireSyntheseNotation(m.deps)({ id: 'APP-002' }))
    expect(s.decisionTime).toEqual({ id: 'DEC-016', le: '2026-03-18' })
    expect(s.notation.sante).toMatchObject({ retenue: 3, mode: 'forcee' })
    expect(valeur(await lireSyntheseNotation(m.deps)({ id: 'APP-003' })).decisionTime).toBeNull()
  })
})
