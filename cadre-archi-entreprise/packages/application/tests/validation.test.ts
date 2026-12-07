import type { DecisionId, IniId, InstanceId, ObjetId } from '@cadre/domaine'
import { PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, ParametragePortefeuilles } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  AssistantFactice, deciderAdr, lireGestesDecision, demanderAvisArchitecture, IdentiteMemoire, JournalIaMemoire, lireAlertesDecision, lireLotsInitiative, lireValidation, marquerInitiativeLivree, planifierPorte,
  proposerComplexite, proposerPorte, renseignerAttendu, soumettreDecision, validerComplexite, type LecteurParametragePortefeuilles,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const INI = 'INI-001' as IniId
/** Valeur déclarée (quatre notes) : la porte B peut être franchie (UX-E08-F02, RG-VPB-06). */
const NOTEE = { wsjf: { valeurMetier: 4, urgence: 3, reductionRisque: 2, effetLevier: 5, taille: null } }
const decideur = (m: Monde) => ({ ...m.deps, identite: IdentiteMemoire.avecRoles('d.dsi', 'decideur') })
const lire = async (m: Monde, id: string) => {
  const r = await m.depot.lire(id as ObjetId)
  if (!r.ok) throw new Error(`absent : ${id}`)
  return r.valeur as unknown as Record<string, unknown> & { statut: string; validation: string; portes: { a: Record<string, unknown>; b: Record<string, unknown> }; complexiteProposee: unknown }
}
const parametrage = (brut: object): LecteurParametragePortefeuilles => ({ lire: async () => ({ parametrage: ParametragePortefeuilles.parse(brut), erreur: null, source: 'fichier' }) })

/** Propose, soumet puis accepte une décision de porte ; rend la décision. */
const trancher = async (m: Monde, porte: 'a' | 'b', issue: 'go' | 'go_reserves' | 'ajourne' | 'no_go', choix: { issuePorte?: 'go' | 'go_reserves' | 'ajourne' | 'no_go' } = {}) => {
  const p = await proposerPorte(m.deps)({ id: INI, porte, issue })
  if (!p.ok) throw new Error(JSON.stringify(p.erreur))
  await soumettreDecision(m.deps)({ id: p.valeur.id })
  return deciderAdr(decideur(m))({ id: p.valeur.id, issue: 'accepte', motif: 'Attendus suffisants', ...choix })
}

describe('proposerPorte (F01) : décision de type porte en brouillon, rien n\'avance', () => {
  it('crée un brouillon relié à l\'initiative (porte, issue proposée), instance du paramétrage, corps de faits ; le cycle ne bouge pas', async () => {
    const m = monde(); await m.poser(objets.initiative({ portefeuille: 'digital', titre: 'Portail', ...NOTEE }))
    const r = await proposerPorte(m.deps)({ id: INI, porte: 'b', issue: 'go_reserves' })
    expect(r).toMatchObject({ ok: true, valeur: { id: 'DEC-001', typeDecision: 'porte', statut: 'brouillon', typeInstance: 'comite_dsi', portefeuille: 'digital', liens: [{ type: 'franchit', cible: INI, porte: 'b', issue: 'go_reserves' }] } })
    expect(r.ok && r.valeur.corps).toContain('Issue proposée : go_reserves')
    expect(r.ok && r.valeur.corps).toContain('Attendus fournis : 1 / 7')
    expect((await lire(m, INI)).validation).toBe('idee')
  })
  it('porte A : instance par défaut le comité du portefeuille ; instance paramétrable', async () => {
    const m = monde(); await m.poser(objets.initiative())
    expect(await proposerPorte(m.deps)({ id: INI, porte: 'a' })).toMatchObject({ ok: true, valeur: { typeInstance: 'comite_portefeuille', liens: [{ issue: null }] } })
    const p = monde(); await p.poser(objets.initiative())
    const deps = { ...p.deps, portefeuilles: parametrage({ portes: { A: { instance: 'comite_dsi' } } }) }
    expect(await proposerPorte(deps)({ id: INI, porte: 'a' })).toMatchObject({ ok: true, valeur: { typeInstance: 'comite_dsi' } })
  })
  it('refuse une issue que la porte ne propose pas (go avec réserves pour A), une porte ou une issue inconnues, une proposition ouverte doublée', async () => {
    const m = monde(); await m.poser(objets.initiative())
    expect(await proposerPorte(m.deps)({ id: INI, porte: 'a', issue: 'go_reserves' })).toMatchObject({ ok: false, erreur: { detail: 'issue_non_prevue' } })
    expect(await proposerPorte(m.deps)({ id: INI, porte: 'c' as never })).toMatchObject({ ok: false, erreur: { detail: 'porte_inconnue' } })
    expect(await proposerPorte(m.deps)({ id: INI, porte: 'a', issue: 'peut_etre' as never })).toMatchObject({ ok: false, erreur: { detail: 'issue_inconnue' } })
    expect((await proposerPorte(m.deps)({ id: INI, porte: 'a' })).ok).toBe(true)
    expect(await proposerPorte(m.deps)({ id: INI, porte: 'a' })).toMatchObject({ ok: false, erreur: { detail: 'porte_deja_proposee' } })
    expect((await proposerPorte(m.deps)({ id: INI, porte: 'b' })).ok).toBe(true)
  })
  it('initiative inconnue : introuvable ; porteur et lecteur refusés (rôle)', async () => {
    const m = monde()
    expect(await proposerPorte(m.deps)({ id: 'INI-099' as IniId, porte: 'a' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    for (const role of ['porteur', 'lecteur', 'decideur'] as const) {
      const autre = monde([role]); await autre.poser(objets.initiative())
      expect(await proposerPorte(autre.deps)({ id: INI, porte: 'a' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
  })
})

describe('deciderAdr : l\'acceptation d\'une porte fait avancer le cycle (RG-GAT-01)', () => {
  it('porte A go : idée → avant-projet, décision, issue et date renseignées', async () => {
    const m = monde(); await m.poser(objets.initiative())
    expect((await trancher(m, 'a', 'go')).ok).toBe(true)
    expect(await lire(m, INI)).toMatchObject({ validation: 'avant_projet', portes: { a: { decision: 'DEC-001', issue: 'go', franchieLe: '2026-11-29' } } })
  })
  it('porte B go avec réserves : avant-projet → réalisation ; l\'issue choisie à la décision l\'emporte sur la proposition, et est tracée dans le lien', async () => {
    const m = monde(); await m.poser(objets.initiative({ validation: 'avant_projet', ...NOTEE }))
    const r = await trancher(m, 'b', 'go', { issuePorte: 'go_reserves' })
    expect(r.ok && r.valeur.liens.find((l) => l.type === 'franchit')).toMatchObject({ issue: 'go_reserves' })
    expect(await lire(m, INI)).toMatchObject({ validation: 'en_realisation', portes: { b: { issue: 'go_reserves' } } })
  })
  it('ajourné puis no-go : ajournée, abandonnée', async () => {
    const m = monde(); await m.poser(objets.initiative({ validation: 'avant_projet' }))
    await trancher(m, 'b', 'ajourne')
    expect((await lire(m, INI)).validation).toBe('ajournee')
    await trancher(m, 'a', 'go')
    expect((await lire(m, INI)).validation).toBe('avant_projet')
    await trancher(m, 'b', 'no_go')
    expect((await lire(m, INI)).validation).toBe('abandonnee')
  })
  it('ordre non respecté : la porte B sur une idée est acceptée (jamais refusée), l\'alerte le dit', async () => {
    const m = monde(); await m.poser(objets.initiative(NOTEE))
    expect((await trancher(m, 'b', 'go')).ok).toBe(true)
    const v = await lireValidation(m.deps)({ id: INI })
    expect(v.ok && v.valeur.validation).toBe('en_realisation')
    expect(v.ok && v.valeur.alertes.map((a) => a.code)).toEqual(expect.arrayContaining(['porte_non_tracee', 'porte_b_sans_avis']))
  })
  it('une décision refusée ou sans issue de porte (aucune proposée, aucune choisie) n\'avance rien ; issue manquante : erreur avant toute écriture', async () => {
    const m = monde(); await m.poser(objets.initiative())
    const p = await proposerPorte(m.deps)({ id: INI, porte: 'a' })
    if (!p.ok) throw new Error('proposition')
    await soumettreDecision(m.deps)({ id: p.valeur.id })
    expect(await deciderAdr(decideur(m))({ id: p.valeur.id, issue: 'accepte', motif: 'Oui' })).toMatchObject({ ok: false, erreur: { detail: 'issue_porte_requise' } })
    expect((await lire(m, p.valeur.id)).statut).toBe('soumise')
    expect((await lire(m, INI)).validation).toBe('idee')
    expect((await deciderAdr(decideur(m))({ id: p.valeur.id, issue: 'refuse', motif: 'Pas prêt' })).ok).toBe(true)
    expect(await lire(m, INI)).toMatchObject({ validation: 'idee', portes: { a: { decision: null, issue: null } } })
  })
  it('une issue inconnue donnée à la décision est refusée', async () => {
    const m = monde(); await m.poser(objets.initiative())
    expect(await trancher(m, 'a', 'go', { issuePorte: 'bof' as never })).toMatchObject({ ok: false, erreur: { detail: 'issue_inconnue' } })
  })
  it('si l\'initiative ne porte plus la décision (écriture interrompue, correction à la main), l\'alerte « porte sans effet » le signale', async () => {
    const m = monde(); await m.poser(objets.initiative())
    await trancher(m, 'a', 'go')
    const ini = await lire(m, INI)
    await m.poser(objets.initiative({ ...ini, portes: { a: { decision: null, issue: null, franchieLe: null } } }))
    expect(await lireAlertesDecision(m.deps)({ id: 'DEC-001' as DecisionId })).toMatchObject({ ok: true, valeur: { alertes: ['porte_sans_effet'] } })
  })
  it('alerte « porte sans effet » absente quand l\'initiative porte la décision', async () => {
    const m = monde(); await m.poser(objets.initiative())
    await trancher(m, 'a', 'go')
    const r = await lireAlertesDecision(m.deps)({ id: 'DEC-001' as DecisionId })
    expect(r.ok && r.valeur.alertes).not.toContain('porte_sans_effet')
  })
})

describe('on n\'engage pas sans valeur : porte B franchie seulement avec la valeur déclarée (UX-E08-F02, RG-VPB-06)', () => {
  it('proposerPorte refuse go et go avec réserves de la porte B sans les quatre notes ; ajourné, no-go, issue à fixer et porte A restent libres', async () => {
    const m = monde(); await m.poser(objets.initiative({ wsjf: { ...NOTEE.wsjf, effetLevier: null }, valeur: { valeurAttendue: 'Gain' } }))
    expect(await proposerPorte(m.deps)({ id: INI, porte: 'b', issue: 'go' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'issue', detail: 'valeur_non_declaree' } })
    expect(await proposerPorte(m.deps)({ id: INI, porte: 'b', issue: 'go_reserves' })).toMatchObject({ ok: false, erreur: { detail: 'valeur_non_declaree' } })
    expect(await m.depot.lister('decision')).toHaveLength(0)
    expect((await proposerPorte(m.deps)({ id: INI, porte: 'a', issue: 'go' })).ok).toBe(true)
    expect((await proposerPorte(m.deps)({ id: INI, porte: 'b', issue: 'ajourne' })).ok).toBe(true)
    const n = monde(); await n.poser(objets.initiative())
    expect((await proposerPorte(n.deps)({ id: INI, porte: 'b', issue: 'no_go' })).ok).toBe(true)
    const o = monde(); await o.poser(objets.initiative())
    expect((await proposerPorte(o.deps)({ id: INI, porte: 'b' })).ok).toBe(true)
  })
  it('la règle s\'applique même quand le paramétrage de la porte B ne liste pas l\'attendu « valeur déclarée »', async () => {
    const m = monde(); await m.poser(objets.initiative())
    const deps = { ...m.deps, portefeuilles: parametrage({ portes: { B: { attendus: ['hld'] } } }) }
    expect(await proposerPorte(deps)({ id: INI, porte: 'b', issue: 'go' })).toMatchObject({ ok: false, erreur: { detail: 'valeur_non_declaree' } })
  })
  it('deciderAdr : une porte B « franchie » sans valeur au moment de la validation est refusée, la décision reste non validée, rien n\'est écrit', async () => {
    const m = monde(); await m.poser(objets.initiative({ validation: 'avant_projet' }))
    const p = await proposerPorte(m.deps)({ id: INI, porte: 'b' })
    if (!p.ok) throw new Error(JSON.stringify(p.erreur))
    await soumettreDecision(m.deps)({ id: p.valeur.id })
    const r = await deciderAdr(decideur(m))({ id: p.valeur.id, issue: 'accepte', motif: 'Go', issuePorte: 'go' })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'issuePorte', detail: 'valeur_non_declaree' } })
    expect((await lire(m, p.valeur.id)).statut).toBe('soumise')
    expect(await lire(m, INI)).toMatchObject({ validation: 'avant_projet', portes: { b: { issue: null, decision: null } } })
    // Ajournée : libre.
    expect((await deciderAdr(decideur(m))({ id: p.valeur.id, issue: 'accepte', motif: 'Ajourné', issuePorte: 'ajourne' })).ok).toBe(true)
    expect((await lire(m, INI)).validation).toBe('ajournee')
  })
  it('deciderAdr relit la valeur : une note effacée entre la proposition et la validation bloque le franchissement', async () => {
    const m = monde(); await m.poser(objets.initiative({ validation: 'avant_projet', ...NOTEE }))
    const p = await proposerPorte(m.deps)({ id: INI, porte: 'b', issue: 'go' })
    if (!p.ok) throw new Error(JSON.stringify(p.erreur))
    await soumettreDecision(m.deps)({ id: p.valeur.id })
    await m.poser(objets.initiative({ validation: 'avant_projet', wsjf: { ...NOTEE.wsjf, urgence: null } }))
    expect(await deciderAdr(decideur(m))({ id: p.valeur.id, issue: 'accepte', motif: 'Go' })).toMatchObject({ ok: false, erreur: { detail: 'valeur_non_declaree' } })
    expect((await lire(m, p.valeur.id)).statut).toBe('soumise')
  })
  it('lireValidation annonce les issues : go de la porte B désactivé avec sa raison, les autres permises ; un lecteur n\'a pas le geste (rôle)', async () => {
    const m = monde(); await m.poser(objets.initiative())
    const r = await lireValidation(m.deps)({ id: INI })
    const b = r.ok ? r.valeur.portes.find((p) => p.code === 'b') : undefined
    expect(b?.proposer).toEqual({ permis: true, raison: null })
    expect(b?.issuesProposables).toEqual([
      { issue: 'go', geste: { permis: false, raison: 'valeur_non_declaree' } },
      { issue: 'go_reserves', geste: { permis: false, raison: 'valeur_non_declaree' } },
      { issue: 'ajourne', geste: { permis: true, raison: null } },
      { issue: 'no_go', geste: { permis: true, raison: null } },
    ])
    expect(r.ok && r.valeur.portes.find((p) => p.code === 'a')?.issuesProposables.every((i) => i.geste.permis)).toBe(true)
    const n = monde(); await n.poser(objets.initiative(NOTEE))
    const notee = await lireValidation(n.deps)({ id: INI })
    expect(notee.ok && notee.valeur.portes.find((p) => p.code === 'b')?.issuesProposables.every((i) => i.geste.permis)).toBe(true)
    const l = monde(['lecteur']); await l.poser(objets.initiative(NOTEE))
    const lu = await lireValidation(l.deps)({ id: INI })
    expect(lu.ok && lu.valeur.portes[1]?.proposer).toEqual({ permis: false, raison: 'role' })
    expect(lu.ok && lu.valeur.portes[1]?.issuesProposables[0]?.geste).toEqual({ permis: false, raison: 'role' })
  })
  it('lireValidation : sans le rôle, la raison role passe avant valeur_non_declaree', async () => {
    const l = monde(['lecteur']); await l.poser(objets.initiative())
    const r = await lireValidation(l.deps)({ id: INI })
    const b = r.ok ? r.valeur.portes.find((p) => p.code === 'b') : undefined
    expect(b?.issuesProposables.find((i) => i.issue === 'go')?.geste).toEqual({ permis: false, raison: 'role' })
    expect(b?.issuesProposables.every((i) => i.geste.raison === 'role')).toBe(true)
  })
})

describe('lireGestesDecision : l\'écran de décision annonce l\'acceptation refusée (UX-E08-F02, RG-VPB-06)', () => {
  const gestes = async (m: Monde, id: string, roles: readonly string[] = ['decideur']) => {
    const r = await lireGestesDecision({ ...m.deps, identite: IdentiteMemoire.avecRoles('d.dsi', ...(roles as ['decideur'])) })({ id: id as ObjetId })
    if (!r.ok) throw new Error(JSON.stringify(r.erreur))
    return Object.fromEntries(r.valeur.issues.map((i) => [i.issue, i.geste]))
  }
  it('porte B proposée en go, valeur effacée depuis : accepter refusé (valeur_non_declaree), les autres issues permises ; valeur déclarée : tout permis', async () => {
    const m = monde(); await m.poser(objets.initiative({ validation: 'avant_projet', ...NOTEE }))
    const p = await proposerPorte(m.deps)({ id: INI, porte: 'b', issue: 'go' })
    if (!p.ok) throw new Error(JSON.stringify(p.erreur))
    expect(Object.values(await gestes(m, p.valeur.id)).every((g) => g.permis)).toBe(true)
    await m.poser(objets.initiative({ validation: 'avant_projet', wsjf: { ...NOTEE.wsjf, urgence: null } }))
    expect(await gestes(m, p.valeur.id)).toEqual({
      accepte: { permis: false, raison: 'valeur_non_declaree' }, refuse: { permis: true, raison: null }, reporte: { permis: true, raison: null }, complement_demande: { permis: true, raison: null },
    })
  })
  it('porte B ajournée, porte A, issue non fixée et autre décision : rien à annoncer ; hors rôle : refusé (rôle) ; introuvable', async () => {
    const m = monde(); await m.poser(objets.initiative(), objets.adr())
    const ajourne = await proposerPorte(m.deps)({ id: INI, porte: 'b', issue: 'ajourne' })
    const a = await proposerPorte(m.deps)({ id: INI, porte: 'a', issue: 'go' })
    for (const d of [ajourne, a]) expect(d.ok && (await gestes(m, d.valeur.id)).accepte).toEqual({ permis: true, raison: null })
    expect((await gestes(m, 'ADR-001')).accepte).toEqual({ permis: true, raison: null })
    expect((await gestes(m, 'ADR-001', ['lecteur'])).accepte).toEqual({ permis: false, raison: 'role' })
    expect(await lireGestesDecision(decideur(m))({ id: 'DEC-099' as ObjetId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('alerte « avis sans effet »', () => {
  it('un avis accepté que l\'initiative ne porte plus est signalé ; porté, aucune alerte', async () => {
    const m = monde(); await m.poser(objets.initiative())
    await demanderAvisArchitecture(m.deps)({ id: INI })
    await deciderAdr(decideur(m))({ id: 'DEC-001' as DecisionId, issue: 'accepte', motif: 'Revue', avis: 'favorable' })
    expect(await lireAlertesDecision(m.deps)({ id: 'DEC-001' as DecisionId })).toMatchObject({ valeur: { alertes: [] } })
    const ini = await lire(m, INI)
    await m.poser(objets.initiative({ ...ini, portes: { b: { avisArchi: null, avis: null } } }))
    expect(await lireAlertesDecision(m.deps)({ id: 'DEC-001' as DecisionId })).toMatchObject({ valeur: { alertes: ['avis_sans_effet'] } })
  })
})

describe('demanderAvisArchitecture (F02) : « Demander un avis DA »', () => {
  const revue = (id: string, date: string, extra: object = {}) => objets.revue({ id, date, ...extra })
  it('crée l\'avis soumis et l\'inscrit à la prochaine séance de la revue d\'architecture', async () => {
    const m = monde(); await m.poser(objets.initiative({ portefeuille: 'digital' }), revue('REV-2026-12', '2026-12-03'), revue('REV-2027-01', '2027-01-12'), revue('REV-2026-11', '2026-11-05'))
    const r = await demanderAvisArchitecture(m.deps)({ id: INI })
    expect(r).toMatchObject({
      ok: true, valeur: { typeDecision: 'avis_architecture', statut: 'soumise', typeInstance: 'revue_architecture', portefeuille: 'digital' },
    })
    expect(r.ok && r.valeur.liens).toEqual([{ type: 'avis_sur', cible: INI, avis: null }, { type: 'inscrit_a', cible: 'REV-2026-12', ordre: null, dureeMin: null, issue: null }])
    expect(r.ok && r.valeur.trace).toHaveLength(1)
  })
  it('sans séance prévue : la demande existe, l\'alerte « aucune séance prévue » le dit ; une demande ouverte n\'est pas doublée', async () => {
    const m = monde(); await m.poser(objets.initiative())
    const r = await demanderAvisArchitecture(m.deps)({ id: INI })
    expect(r.ok && r.valeur.liens.some((l) => l.type === 'inscrit_a')).toBe(false)
    expect(await lireAlertesDecision(m.deps)({ id: 'DEC-001' as DecisionId })).toMatchObject({ valeur: { alertes: ['aucune_seance_prevue'] } })
    expect(await demanderAvisArchitecture(m.deps)({ id: INI })).toMatchObject({ ok: false, erreur: { detail: 'avis_deja_demande' } })
  })
  it('sans l\'extension Architecture, l\'avis est tracé au comité DSI', async () => {
    const m = monde(); await m.poser(objets.initiative(), revue('INS-04', '2027-01-21', { typeInstance: 'comite_dsi', organe: null }))
    const r = await demanderAvisArchitecture({ ...m.deps, extensions: [] })({ id: INI })
    expect(r).toMatchObject({ ok: true, valeur: { typeInstance: 'comite_dsi' } })
    expect(r.ok && r.valeur.liens.some((l) => l.type === 'inscrit_a' && l.cible === 'INS-04')).toBe(true)
  })
  it('porteur de l\'initiative : autorisé ; autre porteur et lecteur : refusés', async () => {
    const proprio = monde(['porteur'], 'p.martin'); await proprio.poser(objets.initiative({ porteur: 'p.martin' }))
    expect((await demanderAvisArchitecture(proprio.deps)({ id: INI })).ok).toBe(true)
    const autre = monde(['porteur'], 'p.martin'); await autre.poser(objets.initiative({ porteur: 'l.petit', creePar: 'l.petit' }))
    expect(await demanderAvisArchitecture(autre.deps)({ id: INI })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const lecteur = monde(['lecteur']); await lecteur.poser(objets.initiative())
    expect(await demanderAvisArchitecture(lecteur.deps)({ id: INI })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('l\'avis accepté remplit le prérequis de la porte B ; sans teneur, erreur avant toute écriture', async () => {
    const m = monde(); await m.poser(objets.initiative())
    await demanderAvisArchitecture(m.deps)({ id: INI })
    expect(await deciderAdr(decideur(m))({ id: 'DEC-001' as DecisionId, issue: 'accepte', motif: 'Revue du 3 décembre' })).toMatchObject({ ok: false, erreur: { detail: 'avis_requis' } })
    expect((await lire(m, INI)).portes.b.avisArchi).toBeNull()
    expect((await deciderAdr(decideur(m))({ id: 'DEC-001' as DecisionId, issue: 'accepte', motif: 'Revue du 3 décembre', avis: 'avec_reserves' })).ok).toBe(true)
    expect(await lire(m, INI)).toMatchObject({ portes: { b: { avisArchi: 'DEC-001', avis: 'avec_reserves' } } })
  })
})

describe('planifierPorte et renseignerAttendu (F01, F02)', () => {
  it('date prévue et instance : posées, effaçables, refusées si mal formées ou si la porte est tranchée', async () => {
    const m = monde(); await m.poser(objets.initiative())
    expect(await planifierPorte(m.deps)({ id: INI, porte: 'b', prevue: '2027-06-10', instance: 'comite_dsi' })).toMatchObject({ ok: true, valeur: { portes: { b: { prevue: '2027-06-10', instance: 'comite_dsi' } } } })
    expect(await planifierPorte(m.deps)({ id: INI, porte: 'b', prevue: null })).toMatchObject({ ok: true, valeur: { portes: { b: { prevue: null, instance: 'comite_dsi' } } } })
    expect(await planifierPorte(m.deps)({ id: INI, porte: 'b', prevue: '2027-02-30' })).toMatchObject({ ok: false, erreur: { detail: 'date_invalide' } })
    expect(await planifierPorte(m.deps)({ id: INI, porte: 'b', instance: 'conseil' as never })).toMatchObject({ ok: false, erreur: { detail: 'instance_inconnue' } })
    await trancher(m, 'a', 'go')
    expect(await planifierPorte(m.deps)({ id: INI, porte: 'a', prevue: '2027-01-01' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('revue d\'architecture refusée comme instance sans l\'extension Architecture', async () => {
    const m = monde(); await m.poser(objets.initiative())
    expect(await planifierPorte({ ...m.deps, extensions: [] })({ id: INI, porte: 'b', instance: 'revue_architecture' })).toMatchObject({ ok: false, erreur: { code: 'extension_inactive' } })
  })
  it('un initiative terminée ne se replanifie pas', async () => {
    const m = monde(); await m.poser(objets.initiative({ statut: 'cloturee' }))
    expect(await planifierPorte(m.deps)({ id: INI, porte: 'b', prevue: '2027-06-10' })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
  it('un attendu se déclare (fourni, partiel, note), se corrige, s\'efface quand il redevient « non démarré » sans note', async () => {
    const m = monde(); await m.poser(objets.initiative())
    const un = await renseignerAttendu(m.deps)({ id: INI, porte: 'b', code: 'hld', statut: 'partiel', note: 'v0.6' })
    expect(un.ok && un.valeur.portes.b.attendus).toEqual([{ code: 'hld', statut: 'partiel', note: 'v0.6' }])
    const deux = await renseignerAttendu(m.deps)({ id: INI, porte: 'b', code: 'hld', statut: 'fourni' })
    expect(deux.ok && deux.valeur.portes.b.attendus).toEqual([{ code: 'hld', statut: 'fourni', note: null }])
    const vide = await renseignerAttendu(m.deps)({ id: INI, porte: 'b', code: 'hld', statut: 'non_demarre' })
    expect(vide.ok && vide.valeur.portes.b.attendus).toEqual([])
  })
  it('refuse un attendu hors paramétrage, un attendu calculé par le code, une note trop longue, une porte inconnue', async () => {
    const m = monde(); await m.poser(objets.initiative())
    expect(await renseignerAttendu(m.deps)({ id: INI, porte: 'b', code: 'inconnu', statut: 'fourni' })).toMatchObject({ ok: false, erreur: { detail: 'attendu_inconnu' } })
    expect(await renseignerAttendu(m.deps)({ id: INI, porte: 'a', code: 'complexite', statut: 'fourni' })).toMatchObject({ ok: false, erreur: { detail: 'attendu_calcule' } })
    expect(await renseignerAttendu(m.deps)({ id: INI, porte: 'b', code: 'hld', statut: 'fourni', note: 'x'.repeat(501) })).toMatchObject({ ok: false, erreur: { detail: 'trop_long' } })
    expect(await renseignerAttendu(m.deps)({ id: INI, porte: 'z' as never, code: 'hld', statut: 'fourni' })).toMatchObject({ ok: false, erreur: { detail: 'porte_inconnue' } })
  })
})

describe('complexité proposée par l\'assistant, validée par un humain (RG-TRV-04)', () => {
  const sortie = JSON.stringify({ complexite: 'complexe', justification: 'Trois intégrations.' })
  const avec = (assistant: AssistantFactice | undefined, roles: Parameters<typeof monde>[0] = ['architecte']) => {
    const m = monde(roles); const traces = new JournalIaMemoire()
    return { m, traces, deps: { ...m.deps, assistant, traces } }
  }
  it('la proposition est un brouillon (non prise en compte) ; la validation humaine la retient avec son auteur', async () => {
    const assistant = new AssistantFactice([sortie])
    const { m, deps, traces } = avec(assistant); await m.poser(objets.initiative())
    expect(await proposerComplexite(deps)({ id: INI })).toEqual({ ok: true, valeur: { propose: 'complexe', justification: 'Trois intégrations.', mode: 'propose' } })
    expect(await lire(m, INI)).toMatchObject({ complexite: null, complexiteProposee: 'complexe', complexiteValidePar: null })
    expect(traces.traces[0]).toMatchObject({ usage: 'complexite', statut: 'ok' })
    expect(assistant.demandes[0]?.donnees[0]?.contenu).toContain('Complexités possibles : simple, moyenne, complexe')
    expect(await validerComplexite(m.deps)({ id: INI, complexite: 'moyenne' })).toMatchObject({ ok: true, valeur: { complexite: 'moyenne', complexiteValidePar: 'a.durand', complexiteProposee: 'complexe' } })
  })
  it('sans assistant, indisponible ou quota : mode dégradé, rien d\'écrit ; sortie invalide ou hors liste : rejetée, rien d\'écrit', async () => {
    for (const assistant of [undefined, new AssistantFactice([], false), new AssistantFactice([{ code: 'assistant_indisponible' }]), new AssistantFactice([{ code: 'quota_atteint' }])]) {
      const { m, deps } = avec(assistant); await m.poser(objets.initiative())
      expect(await proposerComplexite(deps)({ id: INI })).toEqual({ ok: true, valeur: { propose: null, justification: null, mode: 'indisponible' } })
      expect((await lire(m, INI)).complexiteProposee).toBeNull()
    }
    for (const mauvaise of ['{}', JSON.stringify({ complexite: 'enorme', justification: 'x' }), 'pas du json']) {
      const { m, deps } = avec(new AssistantFactice([mauvaise])); await m.poser(objets.initiative())
      expect(await proposerComplexite(deps)({ id: INI })).toMatchObject({ ok: false, erreur: { detail: 'sortie_assistant_invalide' } })
      expect((await lire(m, INI)).complexiteProposee).toBeNull()
    }
  })
  it('la liste de complexités est paramétrable ; seules les réponses de qualification validées sont transmises', async () => {
    const assistant = new AssistantFactice([JSON.stringify({ complexite: 'xl', justification: 'x' })])
    const m = monde(); const deps = { ...m.deps, assistant, portefeuilles: parametrage({ complexites: ['s', 'xl'] }) }
    await m.poser(objets.initiative({ qualification: { enjeu: { reponse: 'Valide', valide: true }, sponsor: { reponse: 'Brouillon IA', valide: false } } }))
    expect(await proposerComplexite(deps)({ id: INI })).toMatchObject({ ok: true, valeur: { propose: 'xl' } })
    const envoye = assistant.demandes[0]?.donnees.map((d) => d.contenu).join('\n') ?? ''
    expect(envoye).toContain('Complexités possibles : s, xl')
    expect(envoye).toContain('enjeu : Valide')
    expect(envoye).not.toContain('Brouillon IA')
  })
  it('valider : un code hors liste est accepté (rien ne bloque), un code mal formé refusé ; lecteur refusé', async () => {
    const m = monde(); await m.poser(objets.initiative())
    expect(await validerComplexite(m.deps)({ id: INI, complexite: 'extreme' })).toMatchObject({ ok: true, valeur: { complexite: 'extreme' } })
    expect(await validerComplexite(m.deps)({ id: INI, complexite: 'Extrême !' })).toMatchObject({ ok: false, erreur: { detail: 'complexite_invalide' } })
    const l = monde(['lecteur']); await l.poser(objets.initiative())
    expect(await validerComplexite(l.deps)({ id: INI, complexite: 'simple' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})

describe('marquerInitiativeLivree', () => {
  it('seule la réalisation peut être livrée', async () => {
    const m = monde(); await m.poser(objets.initiative({ validation: 'en_realisation' }))
    expect(await marquerInitiativeLivree(m.deps)({ id: INI })).toMatchObject({ ok: true, valeur: { validation: 'livree' } })
    const n = monde(); await n.poser(objets.initiative({ validation: 'avant_projet' }))
    expect(await marquerInitiativeLivree(n.deps)({ id: INI })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})

describe('lireValidation (F02) : parcours, cartes de porte, score, alertes', () => {
  const complet = () => objets.initiative({
    portefeuille: 'digital', origine: 'metier', validation: 'avant_projet', complexite: 'complexe', complexiteProposee: 'complexe', complexiteValidePar: 'a.durand',
    valeur: { valeurAttendue: 'Gain estimé' },
    portes: {
      a: { decision: 'DEC-031', issue: 'go', franchieLe: '2026-09-15', prevue: '2026-09-15' },
      b: { prevue: '2027-06-10', attendus: [{ code: 'cadrage', statut: 'fourni' }, { code: 'hld', statut: 'partiel', note: 'v0.6' }] },
    },
  })
  it('le parcours, les cartes et les alertes sont calculés', async () => {
    const m = monde(); await m.poser(complet())
    const r = await lireValidation(m.deps)({ id: INI })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    const v = r.valeur
    expect(v.validation).toBe('avant_projet')
    expect(v.parcours.map((e) => `${e.code}:${e.etat}`)).toEqual(['idee:fait', 'porte_a:fait', 'avant_projet:courant', 'porte_b:a_venir', 'construction:a_venir', 'livree:a_venir'])
    expect(v.maturiteChiffrage).toBe('macro')
    expect(v.complexite).toEqual({ valeur: 'complexe', proposee: 'complexe', validePar: 'a.durand', choix: ['simple', 'moyenne', 'complexe'] })
    const [a, b] = v.portes
    expect(a).toMatchObject({ code: 'a', libelle: 'Opportunité', etat: 'franchie', issue: 'go', decision: 'DEC-031', avis: null })
    expect(a?.score).toEqual({ fournis: 3, total: 5, pourcent: 60 })
    expect(a?.attendus.find((x) => x.code === 'valeur')).toMatchObject({ statut: 'fourni', calcule: true })
    expect(b).toMatchObject({ code: 'b', etat: 'prevue', prevue: '2027-06-10', instance: 'comite_dsi', avis: { requis: true, decision: null, demande: null, prochaineSeance: null } })
    expect(b?.score).toEqual({ fournis: 1, total: 7, pourcent: 14 })
    expect(b?.attendus.find((x) => x.code === 'hld')).toEqual({ code: 'hld', statut: 'partiel', calcule: false, note: 'v0.6' })
    expect(v.alertes).toEqual([{ code: 'porte_b_sans_avis', niveau: 'rouge' }])
    expect(v.modifiable).toBe(true)
    // Météo calculée par le serveur à la date de l'horloge (alerte rouge, échéance de la porte B lointaine).
    expect(v.gouvernance).toMatchObject({ etape: 'avant_projet', meteo: 'orage', raison: 'alerte_rouge', prochaine: { porte: 'b', date: '2027-06-10', pourcent: 14 } })
    expect(v.gouvernance.prochaine?.jours).toBe(Math.round((Date.parse('2027-06-10T00:00:00Z') - Date.parse(`${m.horloge.aujourdhui()}T00:00:00Z`)) / 86_400_000))
  })
  it('l\'avis demandé et la prochaine séance de l\'instance d\'architecture sont rendus ; l\'avis accepté lève l\'alerte rouge', async () => {
    const m = monde(); await m.poser(complet(), objets.revue({ id: 'REV-2027-01', date: '2027-01-12' }))
    const avant = await lireValidation(m.deps)({ id: INI })
    expect(avant.ok && avant.valeur.portes[1]?.avis?.prochaineSeance).toEqual({ id: 'REV-2027-01' as InstanceId, date: '2027-01-12' })
    await demanderAvisArchitecture(m.deps)({ id: INI })
    const demande = await lireValidation(m.deps)({ id: INI })
    expect(demande.ok && demande.valeur.portes[1]?.avis?.demande).toEqual({ id: 'DEC-001', statut: 'soumise' })
    await deciderAdr(decideur(m))({ id: 'DEC-001' as DecisionId, issue: 'accepte', motif: 'Revue de janvier', avis: 'favorable' })
    const apres = await lireValidation(m.deps)({ id: INI })
    expect(apres.ok && apres.valeur.portes[1]?.avis).toMatchObject({ decision: 'DEC-001', avis: 'favorable', demande: null })
    expect(apres.ok && apres.valeur.alertes.map((x) => x.code)).not.toContain('porte_b_sans_avis')
  })
  it('une décision de porte en cours est rendue sur sa carte', async () => {
    const m = monde(); await m.poser(complet())
    await proposerPorte(m.deps)({ id: INI, porte: 'b' })
    const r = await lireValidation(m.deps)({ id: INI })
    expect(r.ok && r.valeur.portes[1]?.decisionOuverte).toEqual({ id: 'DEC-001', statut: 'brouillon' })
  })
  it('lecture ouverte à tout rôle ; lecteur non modifiable ; initiative inconnue : introuvable', async () => {
    const l = monde(['lecteur']); await l.poser(complet())
    expect(await lireValidation(l.deps)({ id: INI })).toMatchObject({ ok: true, valeur: { modifiable: false } })
    expect(await lireValidation(l.deps)({ id: 'INI-099' as IniId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
  it('sans l\'extension Architecture : l\'avis se demande au comité DSI, rien n\'est masqué ni inventé', async () => {
    const m = monde(); await m.poser(complet(), objets.revue({ id: 'INS-04', typeInstance: 'comite_dsi', organe: null, date: '2027-01-21' }))
    const r = await lireValidation({ ...m.deps, extensions: [] })({ id: INI })
    expect(r.ok && r.valeur.portes[1]?.avis?.prochaineSeance).toEqual({ id: 'INS-04', date: '2027-01-21' })
  })
  it('lot en construction avant la porte B et lot placé avant elle : alerte orange (scénario élu)', async () => {
    const m = monde()
    await m.poser(
      objets.initiative({ ...JSON.parse(JSON.stringify({ portefeuille: 'digital' })), portes: { b: { prevue: '2027-06-10' } }, lots: [{ id: 'INI-001-L1', titre: 'L1', statut: 'planifie' }], compteurLots: 1 }),
      objets.scenario({ id: 'SCN-001', statut: 'elu', placements: [{ lot: 'INI-001-L1', debut: '2027-T1', duree: 2 }] }),
    )
    const r = await lireValidation(m.deps)({ id: INI })
    expect(r.ok && r.valeur.alertes.map((x) => x.code)).toContain('lot_avant_porte_b')
  })
  it('RG-LOT-03 : consolidation et onglet Validation concordent sur la porte B atteinte', async () => {
    const m = monde()
    await m.poser(objets.initiative({ validation: 'en_realisation', portes: { a: { issue: 'go', decision: 'DEC-031', franchieLe: '2026-09-15' }, b: { issue: 'go', decision: 'DEC-032', franchieLe: '2026-11-01', avisArchi: 'DEC-033', avis: 'favorable' } }, lots: [{ id: 'INI-001-L1', titre: 'L1', statut: 'en_cours' }], compteurLots: 1 }))
    expect((await lireLotsInitiative(m.deps)({ id: INI })).ok).toBe(true)
    const v = await lireValidation(m.deps)({ id: INI })
    expect(v.ok && v.valeur.alertes).toEqual([{ code: 'chiffrage_non_ferme', niveau: 'orange' }])
  })
})
void PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT
