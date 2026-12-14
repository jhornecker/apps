import type { IniId, ObjetId, RevueIniId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AssistantFactice, JournalIaMemoire, narrationPorteDegradee, nomDossierPorte, nomDossierRevue, preparerDossierRevue, versionSuivanteDossierPorte, versionSuivanteDossierRevue, type FaitsDossierPorte } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const NARRATION = JSON.stringify({ synthese: 'S', attendus: 'A', risques: 'R', recommandation: 'Rec' })
const avec = (assistant: AssistantFactice | undefined, roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand') => {
  const m = monde(roles, id)
  const traces = new JournalIaMemoire()
  return { m, traces, deps: { ...m.deps, assistant, traces } }
}
const A = 'INI-001-E1' as RevueIniId
const B = 'INI-001-E2' as RevueIniId
const I = 'INI-001-E3' as RevueIniId
const ATTENDUS_B = [{ code: 'cadrage', statut: 'fourni' }, { code: 'hld', statut: 'partiel', note: 'v0.6' }]
const revuesOuvertes = [
  { id: A, type: 'a', creeLe: '2026-09-01', creePar: 'a.durand', seance: 'INS-01' },
  { id: B, type: 'b', creeLe: '2026-09-02', creePar: 'a.durand', seance: 'INS-01', attendus: ATTENDUS_B },
]
const poser = (m: ReturnType<typeof monde>, surcharge: object = {}) =>
  m.poser(
    objets.revue({ id: 'INS-01', typeInstance: 'comite_investissement', organe: null, date: '2027-06-10' }),
    objets.initiative({
      portefeuille: 'digital', origine: 'metier', validation: 'avant_projet', complexite: 'complexe', porteur: 'p.martin',
      revues: revuesOuvertes, compteurRevues: 2,
      ...surcharge,
    }),
  )
/** Réalisation avec une revue intermédiaire ouverte (motif, périmètre, budget demandé). */
const poserIntermediaire = (m: ReturnType<typeof monde>) =>
  poser(m, {
    validation: 'en_realisation', compteurRevues: 3,
    revues: [
      { id: A, type: 'a', creeLe: '2026-09-01', creePar: 'a.durand', issue: 'go', trancheeLe: '2026-09-15', decision: 'DEC-031' },
      { id: B, type: 'b', creeLe: '2026-09-20', creePar: 'a.durand', issue: 'go', trancheeLe: '2026-10-15', decision: 'DEC-032' },
      { id: I, type: 'intermediaire', motif: 'budget', precision: 'Surcoût de migration', creeLe: '2027-01-05', creePar: 'a.durand', seance: 'INS-01', budgetPropose: { ecart: { montant: 40000, dureeTrimestres: 1 } } },
    ],
  })
const pieces = async (m: ReturnType<typeof monde>) => {
  const r = await m.depot.lire(INI as ObjetId)
  if (!r.ok) throw new Error('introuvable')
  return r.valeur.piecesJointes
}

describe('preparerDossierRevue : dossier de porte A, deck de la porte B, dossier de revue intermédiaire', () => {
  it('porte A (dossier texte inchangé) : faits calculés par le code, narration de l\'assistant en brouillon, photographie v1 jointe', async () => {
    const a = new AssistantFactice([NARRATION])
    const { m, deps, traces } = avec(a)
    await poser(m)
    const r = await preparerDossierRevue(deps)({ revue: A })
    expect(r).toMatchObject({ ok: true, valeur: { degrade: false, version: 1, piece: { nom: 'dossier-porte-INI-001-a-v1.pptx', ajoutePar: 'a.durand', date: '2026-11-29' } } })
    expect(m.rendu.decksPorteB).toHaveLength(0)
    const d = m.rendu.dossiersPorte[0]
    expect(d).toMatchObject({
      porte: 'a', narrationParIa: true, initiative: { id: INI, validation: 'avant_projet', complexite: 'complexe' }, photographie: { date: '2026-11-29', version: 1 },
      narration: { synthese: 'S', attendus: 'A', risques: 'R', recommandation: 'Rec' },
    })
    expect(traces.traces[0]).toMatchObject({ usage: 'dossier_porte', statut: 'ok' })
    // Faits en données délimitées, jamais en instructions ; le chiffre vient du code.
    const faits = a.demandes[0]?.donnees.find((x) => x.nom === 'faits')?.contenu ?? ''
    expect(faits).toContain('Score indicatif des attendus')
    expect(await pieces(m)).toHaveLength(1)
  })
  it('chaque préparation ajoute une version, jamais ne remplace ; une autre porte a sa propre suite', async () => {
    const { m, deps } = avec(new AssistantFactice([NARRATION, NARRATION, NARRATION]))
    await poser(m)
    await preparerDossierRevue(deps)({ revue: B })
    const v2 = await preparerDossierRevue(deps)({ revue: B })
    const a = await preparerDossierRevue(deps)({ revue: A })
    expect(v2.ok && v2.valeur.version).toBe(2)
    expect(a.ok && a.valeur.piece.nom).toBe('dossier-porte-INI-001-a-v1.pptx')
    expect((await pieces(m)).map((p) => p.nom).sort()).toEqual(['dossier-porte-INI-001-a-v1.pptx', 'dossier-porte-INI-001-b-v1.pptx', 'dossier-porte-INI-001-b-v2.pptx'])
  })
  it('sans assistant, indisponible, quota ou sortie invalide : le dossier existe quand même, narration faite des faits', async () => {
    for (const assistant of [undefined, new AssistantFactice([], false), new AssistantFactice([{ code: 'assistant_indisponible' }]), new AssistantFactice([{ code: 'quota_atteint' }])]) {
      const { m, deps } = avec(assistant)
      await poser(m)
      const r = await preparerDossierRevue(deps)({ revue: A })
      expect(r).toMatchObject({ ok: true, valeur: { degrade: true } })
      expect(m.rendu.dossiersPorte[0]).toMatchObject({ narrationParIa: false })
      expect(m.rendu.dossiersPorte[0]?.narration.synthese).toContain('INI-001')
    }
    const { m, deps } = avec(new AssistantFactice(['{}']))
    await poser(m)
    expect(await preparerDossierRevue(deps)({ revue: A })).toMatchObject({ ok: false, erreur: { detail: 'sortie_assistant_invalide' } })
    expect(await pieces(m)).toHaveLength(0)
  })
  it('rendu en échec : rien n\'est joint', async () => {
    const { m, deps } = avec(new AssistantFactice([NARRATION]))
    await poser(m)
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await preparerDossierRevue(deps)({ revue: B })).toMatchObject({ ok: false, erreur: { code: 'rendu_indisponible' } })
    expect(await pieces(m)).toHaveLength(0)
  })
  it('revue mal formée, d\'une autre initiative, inconnue ou tranchée : erreurs métier ; rôles : porteur de l\'initiative oui, autre porteur et lecteur non', async () => {
    const { m, deps } = avec(undefined)
    await poser(m)
    expect(await preparerDossierRevue(deps)({ revue: 'porte-c' as RevueIniId })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'revue' } })
    expect(await preparerDossierRevue(deps)({ id: INI, revue: 'INI-002-E1' as RevueIniId })).toMatchObject({ ok: false, erreur: { detail: 'revue_hors_initiative' } })
    expect(await preparerDossierRevue(deps)({ revue: 'INI-099-E1' as RevueIniId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await preparerDossierRevue(deps)({ revue: 'INI-001-E9' as RevueIniId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    const tranchee = avec(undefined); await poserIntermediaire(tranchee.m)
    expect(await preparerDossierRevue(tranchee.deps)({ revue: A })).toMatchObject({ ok: false, erreur: { code: 'revue_refusee', raison: 'revue_tranchee' } })
    const proprio = avec(undefined, ['porteur'], 'p.martin'); await poser(proprio.m)
    expect((await preparerDossierRevue(proprio.deps)({ revue: A })).ok).toBe(true)
    const autre = avec(undefined, ['porteur'], 'x.autre'); await poser(autre.m)
    expect(await preparerDossierRevue(autre.deps)({ revue: A })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const lecteur = avec(undefined, ['lecteur']); await poser(lecteur.m)
    expect(await preparerDossierRevue(lecteur.deps)({ revue: A })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('revue intermédiaire : dossier sans récit de l\'assistant, avec le motif, les lots couverts et le volet budget ; nommé par revue, version suivante, jamais remplacé', async () => {
    const a = new AssistantFactice([NARRATION])
    const { m, deps, traces } = avec(a)
    await poserIntermediaire(m)
    const r = await preparerDossierRevue(deps)({ revue: I })
    expect(r).toMatchObject({ ok: true, valeur: { degrade: true, version: 1, piece: { nom: 'dossier-revue-INI-001-E3-v1.pptx' } } })
    expect(a.demandes).toHaveLength(0)
    expect(traces.traces).toHaveLength(0)
    expect(m.rendu.decksPorteB).toHaveLength(0)
    expect(m.rendu.dossiersPorte[0]).toMatchObject({
      porte: 'intermediaire', narrationParIa: false, initiative: { id: INI, validation: 'en_realisation' },
      revue: { id: I, motif: 'budget', precision: 'Surcoût de migration', nature: 'supplementaire', lots: { tous: true, lots: [] } },
    })
    const v2 = await preparerDossierRevue(deps)({ revue: I })
    expect(v2.ok && v2.valeur.piece.nom).toBe('dossier-revue-INI-001-E3-v2.pptx')
    expect((await pieces(m)).map((p) => p.nom)).toEqual(['dossier-revue-INI-001-E3-v1.pptx', 'dossier-revue-INI-001-E3-v2.pptx'])
  })
  it('noms et versions : prochain numéro par initiative et par porte, par revue pour l\'intermédiaire', () => {
    expect(nomDossierRevue('INI-001-E3', 2)).toBe('dossier-revue-INI-001-E3-v2.pptx')
    expect(versionSuivanteDossierRevue([{ nom: 'dossier-revue-INI-001-E3-v4.pptx' }, { nom: 'dossier-revue-INI-001-E4-v9.pptx' }], 'INI-001-E3')).toBe(5)
    expect(nomDossierPorte('INI-001', 'a', 3)).toBe('dossier-porte-INI-001-a-v3.pptx')
    expect(versionSuivanteDossierPorte([], 'INI-001', 'a')).toBe(1)
    expect(versionSuivanteDossierPorte([{ nom: 'dossier-porte-INI-001-a-v7.pptx' }, { nom: 'dossier-porte-INI-001-b-v9.pptx' }, { nom: 'dossier-INI-001-v12.pptx' }], 'INI-001', 'a')).toBe(8)
  })
  it('narration dégradée : « À compléter » sans attendu manquant ni alerte', () => {
    const faits: FaitsDossierPorte = {
      porte: 'a', libelle: 'Opportunité', etat: 'franchie', issue: 'go', prevue: null, instance: 'comite_portefeuille',
      initiative: { id: 'INI-001', titre: 'T', validation: 'avant_projet', complexite: null }, photographie: { date: '2026-11-29', version: 1 },
      score: { fournis: 1, total: 1, pourcent: 100 }, attendus: [{ code: 'valeur', statut: 'fourni', note: null }], alertes: [], avis: null,
    }
    expect(narrationPorteDegradee(faits)).toMatchObject({ attendus: '_À compléter._', risques: '_À compléter._', recommandation: '_À compléter._' })
  })
})
