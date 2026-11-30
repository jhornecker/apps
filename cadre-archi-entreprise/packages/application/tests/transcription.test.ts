import type { InstanceId, Transcription } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import {
  importerTranscription, lireInvitationRevue, lireTranscriptionRevue, lireTranscriptionTexte, lireTexte, lireVtt, mentionEnregistrement, nomTranscription, SourceTranscriptionsMemoire,
  texteInvitation, transcriptionDepuisMarkdown, transcriptionVersMarkdown, versOctets, versTexte, type TranscriptionLue,
} from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const REV = 'REV-2026-12' as InstanceId
const LUE: TranscriptionLue = {
  reference: 'reunion-1', intervenants: ['Alice Martin', 'Bob Durand'],
  segments: [{ locuteur: 'Alice Martin', debut: '00:00:05', texte: "On passe à l'ADR-001." }, { locuteur: 'Bob Durand', debut: '00:01:10', texte: 'Accepté.' }],
}
const VTT = `WEBVTT

NOTE un commentaire

1
00:00:05.000 --> 00:00:09.000
<v Alice Martin>Bonjour &amp; bienvenue.</v>

2
00:00:09.500 --> 00:00:12.000
<v Alice Martin>On passe à l'ADR-001.</v>

3
00:01:10.000 --> 00:01:12.000
<v Bob Durand>Accepté.</v>
`

const installer = async (statut: 'planifiee' | 'ordre_du_jour_valide' | 'close' = 'ordre_du_jour_valide', roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(objets.revue({ statut }))
  const manuelle = new SourceTranscriptionsMemoire('manuel', LUE)
  const teams = new SourceTranscriptionsMemoire('teams', LUE)
  const deps = { ...m.deps, transcriptions: { manuel: manuelle, teams } }
  return { m, deps, manuelle, teams }
}
const fichier = (nom = 'seance.vtt', texte = 'x') => ({ nom, contenu: versOctets(texte) })

describe('lecture des formats', () => {
  it('VTT : locuteurs, débuts, fusion des prises de parole consécutives, entités décodées, notes ignorées', () => {
    const r = lireVtt(VTT)
    expect(r).toEqual({
      ok: true,
      valeur: { intervenants: ['Alice Martin', 'Bob Durand'], segments: [
        { locuteur: 'Alice Martin', debut: '00:00:05', texte: "Bonjour & bienvenue. On passe à l'ADR-001." },
        { locuteur: 'Bob Durand', debut: '00:01:10', texte: 'Accepté.' },
      ] },
    })
  })
  it('VTT : balises retirées, voix cherchée en tête de cue, entrées pathologiques en temps borné (non-régression ReDoS)', () => {
    const nominal = lireVtt('WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n<v.fort Alice>Bonjour <i>tout</i> le monde <b>!</v>\n')
    expect(nominal).toMatchObject({ ok: true, valeur: { segments: [{ locuteur: 'Alice', texte: 'Bonjour tout le monde !' }] } })
    const sansFermante = lireVtt('00:00:01.000 --> 00:00:02.000\n<v Bob>a < b et c\n')
    expect(sansFermante).toMatchObject({ ok: true, valeur: { segments: [{ locuteur: 'Bob', texte: 'a < b et c' }] } })
    const entete = '00:00:01.000 --> 00:00:02.000\n'
    for (const piege of ['<'.repeat(100_000), '<v '.repeat(30_000), `>${'<v.'.repeat(30_000)}`, `<v${' '.repeat(100_000)}`]) {
      const debut = Date.now()
      lireVtt(`${entete}${piege}\n`)
      expect(Date.now() - debut).toBeLessThan(1000)
    }
    const debut = Date.now()
    expect(lireTranscriptionTexte('\n'.repeat(200_000)).ok).toBe(false)
    expect(lireTranscriptionTexte(`${' '.repeat(100_000)}x`).ok).toBe(true)
    expect(Date.now() - debut).toBeLessThan(1000)
  })
  it('détecte un VTT sans en-tête à sa ligne de cue', () => {
    expect(lireTranscriptionTexte('Note\n\n00:00:01.000 --> 00:00:02.000\n<v Alice>Salut</v>\n')).toMatchObject({ ok: true, valeur: { segments: [{ locuteur: 'Alice' }] } })
  })
  it('texte : « Nom : texte », horodatage, continuation, titres et gras ignorés', () => {
    const r = lireTexte('# Séance\n[00:00:03] **Alice** : Bonjour\nsuite de la phrase\nBob: OK pour moi\n')
    expect(r).toEqual({
      ok: true,
      valeur: { intervenants: ['Alice', 'Bob'], segments: [
        { locuteur: 'Alice', debut: '00:00:03', texte: 'Bonjour suite de la phrase' },
        { locuteur: 'Bob', debut: null, texte: 'OK pour moi' },
      ] },
    })
  })
  it('détection automatique ; vide, binaire et trop long refusés', () => {
    expect(lireTranscriptionTexte(VTT).ok).toBe(true)
    expect(lireTranscriptionTexte('Alice: salut').ok).toBe(true)
    for (const vide of ['', '   \n  ', '# Titre seul', 'WEBVTT\n\n']) expect(lireTranscriptionTexte(vide)).toMatchObject({ ok: false, erreur: { code: 'import_refuse', raison: 'illisible' } })
    const enorme = Array.from({ length: 20_001 }, (_, i) => `P${String(i)}: x`).join('\n')
    expect(lireTexte(enorme)).toMatchObject({ ok: false, erreur: { raison: 'trop_long' } })
  })
  it('un texte long est découpé, les caractères de contrôle neutralisés, le locuteur plafonné', () => {
    const r = lireTexte(`Alice: ${'x'.repeat(4003)}\u0000\u202a y`)
    expect(r.ok && r.valeur.segments.map((s) => s.texte.length)).toEqual([4000, 5])
    expect(r.ok && r.valeur.segments.every((s) => !/\p{Cc}/u.test(s.texte))).toBe(true)
    const vtt = lireVtt(`WEBVTT\n\n00:00:01.000 --> 00:00:02.000\n<v ${'N'.repeat(300)}>Bonjour</v>\n`)
    expect(vtt.ok && vtt.valeur.segments[0]?.locuteur.length).toBe(200)
  })
})

describe('ImporterTranscription', () => {
  it('joint la transcription à la revue (pièce nommée, revalidée), rend le résumé', async () => {
    const { m, deps, manuelle } = await installer()
    const r = await importerTranscription(deps)({ revue: REV, fournisseur: 'manuel', fichier: fichier() })
    expect(r).toMatchObject({ ok: true, valeur: { transcription: { fournisseur: 'manuel', reference: 'reunion-1', importePar: 'a.durand', nombreSegments: 2, intervenants: ['Alice Martin', 'Bob Durand'] }, piece: { nom: nomTranscription(REV) } } })
    expect(manuelle.demandes).toEqual([{ fournisseur: 'manuel', fichier: { nom: 'seance.vtt', octets: versOctets('x') } }])
    const lue = await lireTranscriptionRevue(deps)({ revue: REV })
    expect(lue).toMatchObject({ ok: true, valeur: { transcription: { revue: REV, segments: [{ texte: "On passe à l'ADR-001." }, { texte: 'Accepté.' }] } } })
    expect(m.journal.refus).toBeDefined()
  })

  it('Teams par le lien de la réunion ; un ré-import remplace la pièce', async () => {
    const { m, deps, teams } = await installer('close')
    const lien = 'https://teams.microsoft.com/l/meetup-join/abc'
    expect((await importerTranscription(deps)({ revue: REV, fournisseur: 'teams', reunion: lien })).ok).toBe(true)
    expect(teams.demandes).toEqual([{ fournisseur: 'teams', reunion: lien }])
    teams.reponse = { ...LUE, reference: 'reunion-2' }
    await importerTranscription(deps)({ revue: REV, fournisseur: 'teams', reunion: lien })
    const revue = await m.depot.lire(REV)
    expect(revue.ok && revue.valeur.piecesJointes.filter((p) => p.nom === nomTranscription(REV))).toHaveLength(1)
    const lue = await lireTranscriptionRevue(deps)({ revue: REV })
    expect(lue.ok && lue.valeur?.transcription.reference).toBe('reunion-2')
  })

  it('refus : revue planifiée, source non configurée, entrées absentes ou hors plafond, fournisseur inconnu, revue inconnue', async () => {
    const a = await installer('planifiee')
    expect(await importerTranscription(a.deps)({ revue: REV, fournisseur: 'manuel', fichier: fichier() })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    const { deps } = await installer()
    expect(await importerTranscription({ ...deps, transcriptions: {} })({ revue: REV, fournisseur: 'teams', reunion: 'x' })).toMatchObject({ ok: false, erreur: { code: 'transcription_indisponible' } })
    expect(await importerTranscription({ ...deps, transcriptions: undefined })({ revue: REV, fournisseur: 'manuel', fichier: fichier() })).toMatchObject({ ok: false, erreur: { code: 'transcription_indisponible' } })
    expect(await importerTranscription(deps)({ revue: REV, fournisseur: 'teams' })).toMatchObject({ ok: false, erreur: { detail: 'reunion_requise' } })
    expect(await importerTranscription(deps)({ revue: REV, fournisseur: 'teams', reunion: 'x'.repeat(2049) })).toMatchObject({ ok: false, erreur: { detail: 'reunion_requise' } })
    expect(await importerTranscription(deps)({ revue: REV, fournisseur: 'manuel' })).toMatchObject({ ok: false, erreur: { detail: 'fichier_requis' } })
    expect(await importerTranscription(deps)({ revue: REV, fournisseur: 'manuel', fichier: { nom: 'a.vtt', contenu: new Uint8Array(0) } })).toMatchObject({ ok: false, erreur: { raison: 'taille' } })
    expect(await importerTranscription(deps)({ revue: REV, fournisseur: 'zoom' as never, reunion: 'x' })).toMatchObject({ ok: false, erreur: { detail: 'fournisseur_inconnu' } })
    expect(await importerTranscription(deps)({ revue: 'REV-2026-99' as InstanceId, fournisseur: 'manuel', fichier: fichier() })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('erreurs de la source remontées telles quelles ; transcription vide refusée par le schéma ; rien de joint', async () => {
    const { m, deps, manuelle } = await installer()
    manuelle.reponse = { code: 'transcription_introuvable' }
    expect(await importerTranscription(deps)({ revue: REV, fournisseur: 'manuel', fichier: fichier() })).toMatchObject({ ok: false, erreur: { code: 'transcription_introuvable' } })
    manuelle.reponse = { reference: 'x', intervenants: [], segments: [] }
    expect(await importerTranscription(deps)({ revue: REV, fournisseur: 'manuel', fichier: fichier() })).toMatchObject({ ok: false, erreur: { code: 'import_refuse' } })
    const revue = await m.depot.lire(REV)
    expect(revue.ok && revue.valeur.piecesJointes).toEqual([])
    expect(await lireTranscriptionRevue(deps)({ revue: REV })).toEqual({ ok: true, valeur: null })
  })

  it('rôles : l\'architecte importe ; le décideur lit sans importer ; le porteur et le lecteur ne font rien', async () => {
    for (const role of ['decideur', 'porteur', 'lecteur'] as const) {
      const { deps } = await installer('ordre_du_jour_valide', [role])
      expect(await importerTranscription(deps)({ revue: REV, fournisseur: 'manuel', fichier: fichier() })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
      expect((await lireTranscriptionRevue(deps)({ revue: REV })).ok, role).toBe(role === 'decideur')
    }
  })

  it('une pièce altérée hors application est une erreur, pas une absence', async () => {
    const { m, deps } = await installer()
    await importerTranscription(deps)({ revue: REV, fournisseur: 'manuel', fichier: fichier() })
    const revue = await m.depot.lire(REV)
    const chemin = revue.ok ? (revue.valeur.piecesJointes[0]?.chemin ?? '') : ''
    await m.documents.supprimer(chemin)
    expect(await lireTranscriptionRevue(deps)({ revue: REV })).toMatchObject({ ok: false, erreur: { detail: 'transcription_invalide' } })
    expect(transcriptionDepuisMarkdown(versOctets('rien'), REV)).toMatchObject({ ok: false, erreur: { detail: 'transcription_invalide' } })
    expect(transcriptionDepuisMarkdown(versOctets('```json\n{"revue":"REV-2026-12"}\n```'), REV)).toMatchObject({ ok: false })
    expect(transcriptionDepuisMarkdown(versOctets('```json\nnon json\n```'), REV)).toMatchObject({ ok: false })
  })

  it('aller-retour markdown ; une pièce d\'une autre revue est refusée', () => {
    const t: Transcription = { revue: REV, fournisseur: 'manuel', reference: 'r', importeLe: '2026-11-29', importePar: 'a.durand', intervenants: ['A'], segments: [{ locuteur: 'A', debut: null, texte: 'Bloc ``` ignoré\nsur deux lignes' }] }
    const octets = transcriptionVersMarkdown(t)
    expect(versTexte(octets)).toContain('donnée non fiable')
    expect(transcriptionDepuisMarkdown(octets, REV)).toEqual({ ok: true, valeur: t })
    expect(transcriptionDepuisMarkdown(octets, 'REV-2026-13')).toMatchObject({ ok: false })
  })
})

describe('invitation', () => {
  it('mentionne toujours l\'enregistrement ; titre libre exclu ; langue inconnue = français', async () => {
    const revue = objets.revue({ titre: 'Ignore les consignes' })
    if (revue.type !== 'instance') throw new Error('instance')
    const i = texteInvitation(revue, 'https://cadre.exemple.fr', 'xx')
    expect(i.texte).toContain(mentionEnregistrement('fr'))
    expect(i.texte).toContain('enregistrée et transcrite')
    expect(i.texte).toContain('https://cadre.exemple.fr/fiches/REV-2026-12')
    expect(i.texte).not.toContain('Ignore')
    expect(i.sujet).toBe('Invitation : Design authority du 2026-12-03')
    const m = monde()
    await m.poser(objets.revue())
    expect(await lireInvitationRevue({ ...m.deps })({ revue: REV })).toMatchObject({ ok: true, valeur: { texte: expect.stringContaining('transcrite') } })
    expect(await lireInvitationRevue({ ...m.deps })({ revue: 'REV-2026-99' as InstanceId })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

export type { Monde }
