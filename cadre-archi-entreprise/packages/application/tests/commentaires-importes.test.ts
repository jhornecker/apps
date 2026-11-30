import type { ObjetId, InstanceId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { importerCommentaires, importerTranscription, reperePassage, SourceTranscriptionsMemoire, texteCommentaireImporte } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const REV = 'REV-2026-12' as InstanceId
const SEGMENTS = [
  { locuteur: 'Alice', debut: '00:00:05', texte: 'Bonjour.' },
  { locuteur: 'Bob', debut: '00:02:10', texte: "Nous acceptons l'ADR-001." },
  { locuteur: 'Carole', debut: null, texte: '**gras** et <b>html</b>' },
  { locuteur: '', debut: null, texte: 'Sans nom.' },
]
const obj = (id: string) => id as ObjetId

const installer = async (roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(
    objets.revue({ statut: 'tenue', liens: [{ type: 'traite', cible: 'INI-001', sujet: 'information' }] }),
    objets.adr({ id: 'ADR-001', statut: 'soumise', liens: [{ type: 'inscrit_a', cible: REV, ordre: 1, dureeMin: null, issue: null }] }),
    objets.adr({ id: 'ADR-002', statut: 'soumise' }),
    objets.initiative(),
  )
  const deps = { ...m.deps, transcriptions: { manuel: new SourceTranscriptionsMemoire('manuel', { reference: 'r', intervenants: [], segments: SEGMENTS }) } }
  await importerTranscription({ ...deps, identite: m.deps.identite })({ revue: REV, fournisseur: 'manuel', fichier: { nom: 'a.txt', contenu: new Uint8Array([65]) } })
  return { m, deps }
}
const lire = async (m: Awaited<ReturnType<typeof installer>>['m'], id: string) => {
  const r = await m.depot.lire(id as never)
  if (!r.ok) throw new Error('introuvable')
  return r.valeur
}

describe('ImporterCommentaires', () => {
  it('écrit le commentaire : auteur, date, source = revue, repère et passage de la transcription', async () => {
    const { m, deps } = await installer()
    const r = await importerCommentaires(deps)({ revue: REV, commentaires: [{ objet: obj('ADR-001'), segments: [2, 1], note: 'À suivre' }, { objet: obj('INI-001'), segments: [3] }] })
    expect(r).toEqual({ ok: true, valeur: { importes: [{ objet: 'ADR-001', segments: [1, 2] }, { objet: 'INI-001', segments: [3] }], ignores: [] } })
    const adr = await lire(m, 'ADR-001')
    expect(adr.commentaires).toEqual([{
      auteur: 'a.durand', date: '2026-11-29', source: REV,
      texte: "Transcription REV-2026-12 · segments 1, 2 · 00:00:05\n\n> Alice (00:00:05) : Bonjour.\n> Bob (00:02:10) : Nous acceptons l'ADR-001.\n\nNote : À suivre",
    }])
    const ini = await lire(m, 'INI-001')
    expect(ini.commentaires[0]?.texte).toBe('Transcription REV-2026-12 · segment 3\n\n> Carole : **gras** et <b>html</b>')
  })

  it('un passage déjà importé sur le même objet est ignoré ; un autre passage s\'ajoute', async () => {
    const { m, deps } = await installer()
    const un = { revue: REV, commentaires: [{ objet: obj('ADR-001'), segments: [2] }] }
    await importerCommentaires(deps)(un)
    expect(await importerCommentaires(deps)(un)).toEqual({ ok: true, valeur: { importes: [], ignores: [{ objet: 'ADR-001', segments: [2] }] } })
    await importerCommentaires(deps)({ revue: REV, commentaires: [{ objet: obj('ADR-001'), segments: [4] }] })
    expect((await lire(m, 'ADR-001')).commentaires.map((c) => c.texte.split('\n')[0])).toEqual(['Transcription REV-2026-12 · segment 2 · 00:02:10', 'Transcription REV-2026-12 · segment 4'])
  })

  it('refus sans écriture : objet hors revue, segments invalides, inconnus, trop nombreux, note longue, aucun, trop de commentaires', async () => {
    const { m, deps } = await installer()
    const un = (c: object) => importerCommentaires(deps)({ revue: REV, commentaires: [{ objet: obj('ADR-001'), segments: [1] }, c as never] })
    const cas: [object, string][] = [
      [{ objet: 'ADR-002', segments: [1] }, 'objet_hors_revue'],
      [{ objet: '../x', segments: [1] }, 'objet_hors_revue'],
      [{ objet: 'ADR-001', segments: [] }, 'segments_invalides'],
      [{ objet: 'ADR-001', segments: [1, 1] }, 'segments_invalides'],
      [{ objet: 'ADR-001', segments: [1, 2, 3, 4, 5, 6] }, 'segments_invalides'],
      [{ objet: 'ADR-001', segments: [9] }, 'segment_inconnu'],
      [{ objet: 'ADR-001', segments: [0] }, 'segment_inconnu'],
      [{ objet: 'ADR-001', segments: [1.5] }, 'segment_inconnu'],
      [{ objet: 'ADR-001', segments: [1], note: 'x'.repeat(501) }, 'note_trop_longue'],
    ]
    for (const [c, detail] of cas) expect(await un(c), detail).toMatchObject({ ok: false, erreur: { detail } })
    expect(await importerCommentaires(deps)({ revue: REV, commentaires: [] })).toMatchObject({ ok: false, erreur: { detail: 'nombre_commentaires_invalide' } })
    expect(await importerCommentaires(deps)({ revue: REV, commentaires: Array.from({ length: 21 }, () => ({ objet: obj('ADR-001'), segments: [1] })) })).toMatchObject({ ok: false, erreur: { detail: 'nombre_commentaires_invalide' } })
    expect((await lire(m, 'ADR-001')).commentaires).toEqual([])
  })

  it('transcription absente ; revue inconnue ; rôles', async () => {
    const m = monde(['architecte'])
    await m.poser(objets.revue({ statut: 'tenue' }))
    expect(await importerCommentaires(m.deps)({ revue: REV, commentaires: [{ objet: obj('ADR-001'), segments: [1] }] })).toMatchObject({ ok: false, erreur: { detail: 'transcription_absente' } })
    expect(await importerCommentaires(m.deps)({ revue: 'REV-2026-99' as InstanceId, commentaires: [{ objet: obj('ADR-001'), segments: [1] }] })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    for (const role of ['decideur', 'porteur', 'lecteur'] as const) {
      const x = await installer([role])
      expect(await importerCommentaires(x.deps)({ revue: REV, commentaires: [{ objet: obj('ADR-001'), segments: [1] }] }), role).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
  })

  it('texte et repère composés par le code, passage long tronqué', () => {
    expect(reperePassage(REV, [4], SEGMENTS[3])).toBe('Transcription REV-2026-12 · segment 4')
    const long = texteCommentaireImporte(REV, [1], [{ locuteur: 'A', debut: null, texte: 'x'.repeat(4000) }], '')
    expect(long.length).toBeLessThan(2200)
    expect(long).toContain('…')
  })
})
