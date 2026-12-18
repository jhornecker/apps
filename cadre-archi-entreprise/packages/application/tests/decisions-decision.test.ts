import type { DecisionId, ObjetId, InstanceId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { changerStatut, deciderAdr, gererTacheAdr, inscrireAdrARevue, soumettreDecision, proposerOrdreDuJour, remplacerAdr, validerOrdreDuJour } from '../src/index.ts'
import { IdentiteMemoire } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const ADR = 'ADR-001' as DecisionId
const REV = 'REV-2026-12' as InstanceId
const TACHE = { libelle: 'Chiffrer l\'option SaaS', responsable: 'm.martin', echeance: '2027-01-15' }
const relu = async (m: ReturnType<typeof monde>, id = ADR) => ((await m.depot.lire(id as unknown as ObjetId)) as unknown as { valeur: { statut: string; validePar: string | null; trace: Record<string, unknown>[]; taches: Record<string, unknown>[]; liens: Record<string, unknown>[] } }).valeur

const seance = async (m: ReturnType<typeof monde>, adr: object = {}) => {
  await m.poser(objets.adr({ statut: 'soumise', corps: 'x', ...adr }), objets.revue())
  const architecte = { ...m.deps, identite: IdentiteMemoire.avecRoles('a.durand', 'architecte') }
  await inscrireAdrARevue(architecte)({ id: ADR, revue: REV, ordre: 1 })
  await validerOrdreDuJour(architecte)({ revue: REV, sujets: [{ id: ADR, ordre: 1 }] })
}

describe('DeciderAdr : motif, trace, validation', () => {
  it('le motif est obligatoire pour toute issue', async () => {
    const m = monde(['decideur']); await seance(m)
    for (const issue of ['accepte', 'refuse'] as const) {
      expect(await deciderAdr(m.deps)({ id: ADR, revue: REV, issue, motif: '  ' }), issue).toMatchObject({ ok: false, erreur: { chemin: 'motif', detail: 'motif_requis' } })
    }
    expect((await relu(m)).trace).toEqual([])
  })
  it('accepter : trace (auteur, date, revue, motif, de → vers), validePar renseigné', async () => {
    const m = monde(['decideur'], 'd.dsi'); await seance(m)
    expect((await deciderAdr(m.deps)({ id: ADR, revue: REV, issue: 'accepte', motif: 'Conforme à la cible' })).ok).toBe(true)
    const a = await relu(m)
    expect(a.validePar).toBe('d.dsi')
    expect(a.trace).toEqual([{ date: '2026-11-29', auteur: 'd.dsi', nature: 'issue', issue: 'accepte', de: 'soumise', vers: 'acceptee', revue: REV, motif: 'Conforme à la cible', pour: null }])
  })
  it('reporter ou demander un complément exige au moins une tâche ; elle est identifiée et rattachée à la revue et à l\'issue', async () => {
    const m = monde(['decideur'], 'd.dsi'); await seance(m)
    expect(await deciderAdr(m.deps)({ id: ADR, revue: REV, issue: 'reporte', motif: 'Chiffrage manquant' })).toMatchObject({ ok: false, erreur: { chemin: 'taches', detail: 'taches_requises' } })
    expect((await deciderAdr(m.deps)({ id: ADR, revue: REV, issue: 'reporte', motif: 'Chiffrage manquant', taches: [TACHE, { ...TACHE, libelle: 'Avis sécurité' }] })).ok).toBe(true)
    const a = await relu(m)
    expect(a.statut).toBe('soumise')
    expect(a.taches).toMatchObject([
      { id: 'T-01', libelle: TACHE.libelle, statut: 'todo', revue: REV, issue: 'reporte', creePar: 'd.dsi', creeLe: '2026-11-29' },
      { id: 'T-02', libelle: 'Avis sécurité', statut: 'todo', revue: REV, issue: 'reporte' },
    ])
    expect(a.validePar).toBeNull()
  })
  it('décision hors séance : sans revue, tracée comme telle ; le report n\'existe qu\'en séance', async () => {
    const m = monde(['decideur'], 'd.dsi'); await m.poser(objets.adr({ statut: 'soumise', corps: 'x' }))
    expect(await deciderAdr(m.deps)({ id: ADR, issue: 'reporte', motif: 'x', taches: [TACHE] })).toMatchObject({ ok: false, erreur: { detail: 'report_hors_seance' } })
    expect((await deciderAdr(m.deps)({ id: ADR, issue: 'refuse', motif: 'Hors périmètre, arbitré par écrit' })).ok).toBe(true)
    const a = await relu(m)
    expect(a.statut).toBe('rejetee')
    expect(a.trace).toMatchObject([{ nature: 'issue', issue: 'refuse', revue: null, motif: 'Hors périmètre, arbitré par écrit', auteur: 'd.dsi' }])
    expect(a.liens.filter((l) => l['type'] === 'inscrit_a')).toEqual([])
  })
  it('un complément demandé hors séance crée ses tâches hors séance (revue absente)', async () => {
    const m = monde(['decideur']); await m.poser(objets.adr({ statut: 'soumise', corps: 'x' }))
    expect((await deciderAdr(m.deps)({ id: ADR, issue: 'complement_demande', motif: 'Précisions attendues', taches: [TACHE] })).ok).toBe(true)
    expect((await relu(m)).taches).toMatchObject([{ id: 'T-01', revue: null, issue: 'complement_demande' }])
  })
})

describe('transitions d\'ADR tracées', () => {
  it('proposer trace la transition (motif facultatif)', async () => {
    const m = monde(); await m.poser(objets.adr({ options: [{ id: 'O1', titre: 'Option 1', recommandee: false, effet: null }, { id: 'O2', titre: 'Option 2', recommandee: false, effet: null }], compteurOptions: 2, corps: 'x' }))
    expect((await soumettreDecision(m.deps)({ id: ADR })).ok).toBe(true)
    expect((await relu(m)).trace).toMatchObject([{ nature: 'transition', de: 'brouillon', vers: 'soumise', revue: null, motif: '', auteur: 'a.durand' }])
  })
  it('retour en brouillon et dépréciation exigent un motif ; les autres transitions directes non', async () => {
    const m = monde(); await m.poser(objets.adr({ statut: 'soumise', corps: 'x' }))
    expect(await changerStatut(m.deps)({ id: ADR as unknown as ObjetId, vers: 'brouillon' })).toMatchObject({ ok: false, erreur: { detail: 'motif_requis' } })
    expect((await changerStatut(m.deps)({ id: ADR as unknown as ObjetId, vers: 'brouillon', motif: 'Texte à reprendre' })).ok).toBe(true)
    expect((await relu(m)).trace).toMatchObject([{ nature: 'transition', de: 'soumise', vers: 'brouillon', motif: 'Texte à reprendre' }])
    const d = monde(); await d.poser(objets.adr({ statut: 'acceptee', corps: 'x' }))
    expect(await changerStatut(d.deps)({ id: ADR as unknown as ObjetId, vers: 'depreciee' })).toMatchObject({ ok: false, erreur: { detail: 'motif_requis' } })
    expect((await changerStatut(d.deps)({ id: ADR as unknown as ObjetId, vers: 'depreciee', motif: 'Remplacé par une pratique plus récente' })).ok).toBe(true)
  })
  it('le remplacement trace la transition de l\'ancien ADR', async () => {
    const m = monde(); await m.poser(objets.adr({ id: 'ADR-001', statut: 'acceptee' }), objets.adr({ id: 'ADR-002', statut: 'acceptee' }))
    expect((await remplacerAdr(m.deps)({ id: ADR, remplacePar: 'ADR-002' as DecisionId })).ok).toBe(true)
    expect((await relu(m)).trace).toMatchObject([{ nature: 'transition', de: 'acceptee', vers: 'remplacee', motif: 'Remplacé par ADR-002' }])
  })
})

describe('GererTacheAdr (hors séance, suivi)', () => {
  const tache = (m: ReturnType<typeof monde>, e: object) => gererTacheAdr(m.deps)({ adr: ADR, ...e } as never)
  it('ajoute une tâche hors séance, identifiée T-nn ; la corrige tant qu\'elle est à faire', async () => {
    const m = monde(); await m.poser(objets.adr({ statut: 'acceptee' }))
    expect((await tache(m, { operation: 'ajouter', tache: TACHE })).ok).toBe(true)
    expect((await relu(m)).taches).toMatchObject([{ id: 'T-01', revue: null, issue: null, statut: 'todo', creePar: 'a.durand' }])
    expect((await tache(m, { operation: 'modifier', id: 'T-01', tache: { responsable: 'k.leroy' } })).ok).toBe(true)
    expect((await relu(m)).taches).toMatchObject([{ responsable: 'k.leroy', libelle: TACHE.libelle }])
  })
  it('done, abandonnée (motif obligatoire) : une tâche close est définitive, ses traces restent ; les numéros ne sont jamais réutilisés', async () => {
    const m = monde(); await m.poser(objets.adr({ statut: 'soumise' }))
    await tache(m, { operation: 'ajouter', tache: TACHE }); await tache(m, { operation: 'ajouter', tache: TACHE })
    expect(await tache(m, { operation: 'statut', id: 'T-01', statut: 'abandonnee' })).toMatchObject({ ok: false, erreur: { detail: 'motif_requis' } })
    expect((await tache(m, { operation: 'statut', id: 'T-01', statut: 'abandonnee', motif: 'Plus pertinent' })).ok).toBe(true)
    expect((await tache(m, { operation: 'statut', id: 'T-02', statut: 'done' })).ok).toBe(true)
    expect((await relu(m)).taches).toMatchObject([
      { id: 'T-01', statut: 'abandonnee', motif: 'Plus pertinent', clotureLe: '2026-11-29', cloturePar: 'a.durand' },
      { id: 'T-02', statut: 'done', clotureLe: '2026-11-29' },
    ])
    // Close : ni modification, ni réouverture, ni nouveau statut — le motif et l'auteur de l'abandon ne se perdent pas.
    expect(await tache(m, { operation: 'modifier', id: 'T-02', tache: { libelle: 'x' } })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    for (const statut of ['todo', 'done', 'abandonnee']) {
      expect(await tache(m, { operation: 'statut', id: 'T-01', statut, motif: 'autre' }), statut).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    }
    expect((await relu(m)).taches[0]).toMatchObject({ statut: 'abandonnee', motif: 'Plus pertinent', cloturePar: 'a.durand' })
    await tache(m, { operation: 'ajouter', tache: TACHE })
    expect((await relu(m)).taches.map((t) => t['id'])).toEqual(['T-01', 'T-02', 'T-03'])
  })
  it('tâche inconnue refusée ; réservé à l\'architecte et au décideur', async () => {
    const m = monde(); await m.poser(objets.adr())
    expect(await tache(m, { operation: 'statut', id: 'T-09', statut: 'done' })).toMatchObject({ ok: false, erreur: { detail: 'tache_introuvable' } })
    const p = monde(['porteur']); await p.poser(objets.adr())
    expect(await gererTacheAdr(p.deps)({ adr: ADR, operation: 'ajouter', tache: TACHE })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const d = monde(['decideur']); await d.poser(objets.adr())
    expect((await gererTacheAdr(d.deps)({ adr: ADR, operation: 'ajouter', tache: TACHE })).ok).toBe(true)
  })
})

describe('ordre du jour : un ADR reporté revient avec ses tâches ouvertes', () => {
  it('raison « reporté précédemment » et nombre de tâches à faire', async () => {
    const m = monde(['decideur']); await seance(m)
    await deciderAdr(m.deps)({ id: ADR, revue: REV, issue: 'reporte', motif: 'Chiffrage manquant', taches: [TACHE, { ...TACHE, libelle: 'Avis sécurité' }] })
    const suivante = monde(); void suivante
    const architecte = { ...m.deps, identite: IdentiteMemoire.avecRoles('a.durand', 'architecte') }
    await m.poser(objets.revue({ id: 'REV-2027-01', date: '2027-01-21' }))
    const r = await proposerOrdreDuJour(architecte)({ revue: 'REV-2027-01' as InstanceId })
    const sujet = r.ok ? r.valeur.sujets.find((s) => s.id === ADR) : undefined
    expect(sujet).toMatchObject({ tachesOuvertes: 2 })
    expect(sujet?.raisons).toContain('reporte_precedent')
  })
})

describe('revue de l\'epic : garde-fous', () => {
  const INI = 'INI-001'
  it('un écart ne s\'accepte pas avec une date de revue déjà passée (lien préparé)', async () => {
    const m = monde(['decideur']); await m.poser(objets.adr({ statut: 'soumise', corps: 'x', liens: [{ type: 'agit_sur', cible: 'REG-SAAS-02', action: 'modifie' }, { type: 'accepte', cible: 'NC-001', dateRevue: '2020-01-01' }] }), objets.nc(), objets.regle(), objets.initiative())
    expect(await deciderAdr(m.deps)({ id: ADR, issue: 'accepte', motif: 'x' })).toMatchObject({ ok: false, erreur: { detail: 'date_revue_passee' } })
    const g = monde(); await g.poser(objets.adr({ statut: 'soumise' }), objets.nc())
    expect(await gererTacheAdr(g.deps)({ adr: ADR, operation: 'ajouter', tache: TACHE })).toMatchObject({ ok: true })
    const { gererLien } = await import('../src/index.ts')
    expect(await gererLien(g.deps)({ id: ADR as unknown as ObjetId, action: 'ajouter', lien: { type: 'accepte', cible: 'NC-001' as never, dateRevue: '2020-01-01' as never } })).toMatchObject({ ok: false, erreur: { detail: 'date_revue_passee' } })
  })
  it('déprécier un ADR dont une NC acceptée dépend est refusé', async () => {
    const m = monde(); await m.poser(objets.adr({ statut: 'acceptee', corps: 'x', liens: [{ type: 'accepte', cible: 'NC-001', dateRevue: '2027-06-30' }] }), objets.nc({ statut: 'acceptee' }))
    expect(await changerStatut(m.deps)({ id: ADR as unknown as ObjetId, vers: 'depreciee', motif: 'Obsolète' })).toMatchObject({ ok: false, erreur: { detail: 'nc_acceptee_dependante' } })
    expect((await relu(m)).statut).toBe('acceptee')
  })
  it('un ADR bloquant ne se rédige pas sur une initiative déjà décidée', async () => {
    const { redigerBrouillonDecision } = await import('../src/index.ts')
    const m = monde(); await m.poser(objets.initiative({ statut: 'decidee' }))
    expect(await redigerBrouillonDecision(m.deps)({ titre: 'x', decideur: 'DSI', initiative: { id: INI as never, bloquant: true } })).toMatchObject({ ok: false, erreur: { code: 'adr_bloquant_non_tranche' } })
    expect((await redigerBrouillonDecision(m.deps)({ titre: 'x', decideur: 'DSI', initiative: { id: INI as never, bloquant: false } })).ok).toBe(true)
  })
  it('modifier ne vide pas le texte d\'un ADR proposé ; un brouillon peut l\'être', async () => {
    const { modifierObjet } = await import('../src/index.ts')
    const m = monde(); await m.poser(objets.adr({ statut: 'soumise', corps: 'x' }))
    expect(await modifierObjet(m.deps)({ id: ADR as unknown as ObjetId, champs: { corps: '' } })).toMatchObject({ ok: false, erreur: { detail: 'decision_sans_texte' } })
    const b = monde(); await b.poser(objets.adr({ statut: 'brouillon', corps: 'x' }))
    expect((await modifierObjet(b.deps)({ id: ADR as unknown as ObjetId, champs: { corps: '' } })).ok).toBe(true)
  })
  it('des tâches ne s\'attachent qu\'à un report ou à un complément demandé', async () => {
    const m = monde(['decideur']); await m.poser(objets.adr({ statut: 'soumise', corps: 'x' }))
    expect(await deciderAdr(m.deps)({ id: ADR, issue: 'refuse', motif: 'x', taches: [TACHE] })).toMatchObject({ ok: false, erreur: { detail: 'taches_non_attendues' } })
  })
  it('restaurer une version d\'un ADR garde sa trace, ses tâches et qui a validé, et se trace', async () => {
    const { restaurerVersion } = await import('../src/index.ts')
    const m = monde(['decideur'], 'd.dsi'); await m.poser(objets.adr({ statut: 'soumise', corps: 'x' }))
    expect((await deciderAdr(m.deps)({ id: ADR, issue: 'refuse', motif: 'Hors périmètre' })).ok).toBe(true)
    const versions = await m.depot.versions(ADR as unknown as ObjetId)
    const avant = versions[0]
    expect(avant).toBeDefined()
    const architecte = { ...m.deps, identite: IdentiteMemoire.avecRoles('a.durand', 'architecte') }
    expect((await restaurerVersion(architecte)({ id: ADR as unknown as ObjetId, ref: avant?.ref ?? '' })).ok).toBe(true)
    const a = await relu(m)
    expect(a.statut).toBe('soumise')
    expect(a.validePar).toBe('d.dsi')
    expect(a.trace).toMatchObject([{ nature: 'issue', issue: 'refuse', motif: 'Hors périmètre' }, { nature: 'transition', de: 'rejetee', vers: 'soumise' }])
  })
  it('on ne retire pas une inscription d\'une revue tenue ni n\'inscrit un brouillon par la liste gérable', async () => {
    const { gererLien } = await import('../src/index.ts')
    const m = monde(); await m.poser(objets.revue({ statut: 'tenue' }), objets.adr({ statut: 'soumise', corps: 'x', liens: [{ type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: null, issue: null }] }))
    expect(await gererLien(m.deps)({ id: ADR as unknown as ObjetId, action: 'retirer', lien: { type: 'inscrit_a', cible: REV } as never })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const b = monde(); await b.poser(objets.revue(), objets.adr({ statut: 'brouillon' }))
    expect(await gererLien(b.deps)({ id: ADR as unknown as ObjetId, action: 'ajouter', lien: { type: 'inscrit_a', cible: REV, ordre: null, dureeMin: null, issue: null } as never })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
  })
})
