import type { IniId, ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { AssistantFactice, JournalIaMemoire, narrationPorteDegradee, nomDossierPorte, preparerDossierPorte, versionSuivanteDossierPorte, type FaitsDossierPorte } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId
const NARRATION = JSON.stringify({ synthese: 'S', attendus: 'A', risques: 'R', recommandation: 'Rec' })
const avec = (assistant: AssistantFactice | undefined, roles: Parameters<typeof monde>[0] = ['architecte'], id = 'a.durand') => {
  const m = monde(roles, id)
  const traces = new JournalIaMemoire()
  return { m, traces, deps: { ...m.deps, assistant, traces } }
}
const poser = (m: ReturnType<typeof monde>, surcharge: object = {}) =>
  m.poser(objets.initiative({
    portefeuille: 'digital', origine: 'metier', validation: 'avant_projet', complexite: 'complexe', porteur: 'p.martin',
    portes: { a: { issue: 'go', decision: 'DEC-031', franchieLe: '2026-09-15' }, b: { prevue: '2027-06-10', attendus: [{ code: 'cadrage', statut: 'fourni' }, { code: 'hld', statut: 'partiel', note: 'v0.6' }] } },
    ...surcharge,
  }))
const pieces = async (m: ReturnType<typeof monde>) => {
  const r = await m.depot.lire(INI as ObjetId)
  if (!r.ok) throw new Error('introuvable')
  return r.valeur.piecesJointes
}

describe('preparerDossierPorte (F03)', () => {
  it('faits calculés par le code, narration de l\'assistant en brouillon, photographie v1 jointe à l\'initiative', async () => {
    const a = new AssistantFactice([NARRATION])
    const { m, deps, traces } = avec(a)
    await poser(m)
    const r = await preparerDossierPorte(deps)({ initiative: INI, porte: 'b' })
    expect(r).toMatchObject({ ok: true, valeur: { degrade: false, version: 1, piece: { nom: 'dossier-porte-INI-001-b-v1.pptx', ajoutePar: 'a.durand', date: '2026-11-29' } } })
    const d = m.rendu.dossiersPorte[0]
    expect(d).toMatchObject({
      porte: 'b', libelle: 'Lancement', etat: 'prevue', issue: null, prevue: '2027-06-10', instance: 'comite_dsi', narrationParIa: true,
      initiative: { id: INI, validation: 'avant_projet', complexite: 'complexe' }, photographie: { date: '2026-11-29', version: 1 },
      narration: { synthese: 'S', attendus: 'A', risques: 'R', recommandation: 'Rec' },
      score: { fournis: 1, total: 6, pourcent: 17 }, avis: { requis: true, decision: null, avis: null },
    })
    expect(d?.attendus).toContainEqual({ code: 'hld', statut: 'partiel', note: 'v0.6' })
    expect(d?.alertes.map((x) => x.code)).toEqual(['porte_b_sans_avis', 'chiffrage_non_ferme'])
    expect(traces.traces[0]).toMatchObject({ usage: 'dossier_porte', statut: 'ok' })
    // Faits en données délimitées, jamais en instructions ; le chiffre vient du code.
    const faits = a.demandes[0]?.donnees.find((x) => x.nom === 'faits')?.contenu ?? ''
    expect(faits).toContain('Score indicatif des attendus : 1 / 6 (17 %)')
    expect(faits).toContain('Alerte rouge : porte_b_sans_avis')
    expect(await pieces(m)).toHaveLength(1)
  })
  it('chaque préparation ajoute une version, jamais ne remplace ; une autre porte a sa propre suite', async () => {
    const { m, deps } = avec(new AssistantFactice([NARRATION, NARRATION, NARRATION]))
    await poser(m)
    await preparerDossierPorte(deps)({ initiative: INI, porte: 'b' })
    const v2 = await preparerDossierPorte(deps)({ initiative: INI, porte: 'b' })
    const a = await preparerDossierPorte(deps)({ initiative: INI, porte: 'a' })
    expect(v2.ok && v2.valeur.version).toBe(2)
    expect(a.ok && a.valeur.piece.nom).toBe('dossier-porte-INI-001-a-v1.pptx')
    expect((await pieces(m)).map((p) => p.nom).sort()).toEqual(['dossier-porte-INI-001-a-v1.pptx', 'dossier-porte-INI-001-b-v1.pptx', 'dossier-porte-INI-001-b-v2.pptx'])
  })
  it('sans assistant, indisponible, quota ou sortie invalide : le dossier existe quand même, narration faite des faits', async () => {
    for (const assistant of [undefined, new AssistantFactice([], false), new AssistantFactice([{ code: 'assistant_indisponible' }]), new AssistantFactice([{ code: 'quota_atteint' }])]) {
      const { m, deps } = avec(assistant)
      await poser(m)
      const r = await preparerDossierPorte(deps)({ initiative: INI, porte: 'b' })
      expect(r).toMatchObject({ ok: true, valeur: { degrade: true } })
      expect(m.rendu.dossiersPorte[0]).toMatchObject({ narrationParIa: false })
      expect(m.rendu.dossiersPorte[0]?.narration.synthese).toContain('INI-001')
    }
    const { m, deps } = avec(new AssistantFactice(['{}']))
    await poser(m)
    expect(await preparerDossierPorte(deps)({ initiative: INI, porte: 'b' })).toMatchObject({ ok: false, erreur: { detail: 'sortie_assistant_invalide' } })
    expect(await pieces(m)).toHaveLength(0)
  })
  it('rendu en échec : rien n\'est joint', async () => {
    const { m, deps } = avec(new AssistantFactice([NARRATION]))
    await poser(m)
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await preparerDossierPorte(deps)({ initiative: INI, porte: 'b' })).toMatchObject({ ok: false, erreur: { code: 'rendu_indisponible' } })
    expect(await pieces(m)).toHaveLength(0)
  })
  it('porte inconnue, initiative inconnue : erreurs métier ; rôles : porteur de l\'initiative oui, autre porteur et lecteur non', async () => {
    const { m, deps } = avec(undefined)
    await poser(m)
    expect(await preparerDossierPorte(deps)({ initiative: INI, porte: 'c' as never })).toMatchObject({ ok: false, erreur: { detail: 'porte_inconnue' } })
    expect(await preparerDossierPorte(deps)({ initiative: 'INI-099' as IniId, porte: 'a' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    const proprio = avec(undefined, ['porteur'], 'p.martin'); await poser(proprio.m)
    expect((await preparerDossierPorte(proprio.deps)({ initiative: INI, porte: 'a' })).ok).toBe(true)
    const autre = avec(undefined, ['porteur'], 'x.autre'); await poser(autre.m)
    expect(await preparerDossierPorte(autre.deps)({ initiative: INI, porte: 'a' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const lecteur = avec(undefined, ['lecteur']); await poser(lecteur.m)
    expect(await preparerDossierPorte(lecteur.deps)({ initiative: INI, porte: 'a' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
  it('noms et versions : prochain numéro par initiative et par porte', () => {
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
