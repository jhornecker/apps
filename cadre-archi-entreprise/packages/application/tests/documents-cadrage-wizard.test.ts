import { describe, expect, it } from 'vitest'
import { AssistantFactice, deposerDocumentGouvernance, LecteurDocumentsMemoire, lirePreparationPorte, proposerNoteCadrage } from '../src/index.ts'
import { monde, objets } from './outils.ts'

describe('documents de gouvernance déposés et note de cadrage proposée (UX-E40)', () => {
  it('un fichier déposé devient le document du type, joint à l\'initiative, sans lien', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001' }))
    const r = await deposerDocumentGouvernance(m.deps)({ initiative: 'INI-001' as never, type: 'hld', nom: 'hld.pdf', contenu: new Uint8Array([1, 2]) })
    expect(r.ok).toBe(true)
    const lu = await m.depot.lire('INI-001' as never)
    if (!lu.ok) throw new Error('lecture')
    const i = lu.valeur as { documentsGouvernance: { hld: { url: string | null; piece: { nom: string } | null } | null }; piecesJointes: { nom: string }[] }
    expect(i.documentsGouvernance.hld).toMatchObject({ url: null, piece: { nom: 'hld.pdf' } })
    expect(i.piecesJointes.map((p) => p.nom)).toContain('hld.pdf')
    const prep = await lirePreparationPorte(m.deps)({ id: 'INI-001' as never, porte: 'b' })
    expect(prep.ok && (prep.valeur['documents'] as { code: string; fourni: boolean; fichier: string | null }[]).find((d) => d.code === 'hld')).toMatchObject({ fourni: true, fichier: 'hld.pdf' })
  })
  it('refuse un type de fichier hors liste, un fichier vide, et le lecteur', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001' }))
    expect(await deposerDocumentGouvernance(m.deps)({ initiative: 'INI-001' as never, type: 'hld', nom: 'x.exe', contenu: new Uint8Array([1]) })).toMatchObject({ ok: false })
    expect(await deposerDocumentGouvernance(m.deps)({ initiative: 'INI-001' as never, type: 'hld', nom: 'x.pdf', contenu: new Uint8Array() })).toMatchObject({ ok: false })
    const l = monde(['lecteur'])
    await l.poser(objets.initiative({ id: 'INI-001' }))
    expect(await deposerDocumentGouvernance(l.deps)({ initiative: 'INI-001' as never, type: 'hld', nom: 'x.pdf', contenu: new Uint8Array([1]) })).toMatchObject({ ok: false })
  })
  it('sert la charge transverse et le cadrage avec le budget actif, rien sans lui', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001' }))
    const sans = await lirePreparationPorte(m.deps)({ id: 'INI-001' as never, porte: 'b' })
    expect(sans.ok && 'chargeTransverse' in sans.valeur).toBe(false)
    expect(sans.ok && sans.valeur['cadrage']).toMatchObject({ note: null, enjeuxVises: [], enjeuxMax: 3 })
    const avec = await lirePreparationPorte({ ...m.deps, extensions: ['budget'] as never })({ id: 'INI-001' as never, porte: 'b' })
    expect(avec.ok && 'chargeTransverse' in avec.valeur).toBe(true)
  })
  it('propose une note de cadrage depuis la pièce, ne garde que les enjeux connus, n\'écrit rien', async () => {
    const m = monde()
    const chemin = await m.documents.deposer('INI-001' as never, '.md', LecteurDocumentsMemoire.octetsDe({ format: 'md', passages: [{ repere: '§ A', texte: 'Deux sites, hors urgences.' }] }))
    await m.poser(objets.initiative({ id: 'INI-001', piecesJointes: [{ nom: 'cadrage.md', chemin, type: 'text/markdown', ajoutePar: 'x', date: '2026-12-01' }] }))
    const sortie = JSON.stringify({ perimetre: 'Deux sites.', horsPerimetre: 'Urgences.', enjeux: ['ENJ-999'] })
    const r = await proposerNoteCadrage({ ...m.deps, assistant: new AssistantFactice([sortie]) })({ id: 'INI-001' as never })
    expect(r).toMatchObject({ ok: true, valeur: { degrade: false, piece: 'cadrage.md', perimetre: 'Deux sites.', horsPerimetre: 'Urgences.', enjeux: [] } })
    const lu = await m.depot.lire('INI-001' as never)
    expect(lu.ok && (lu.valeur as { noteCadrage?: unknown }).noteCadrage).toBeFalsy()
  })
  it('sans assistant : mode dégradé, et refuse une pièce absente', async () => {
    const m = monde()
    const chemin = await m.documents.deposer('INI-001' as never, '.md', new Uint8Array([65]))
    await m.poser(objets.initiative({ id: 'INI-001', piecesJointes: [{ nom: 'cadrage.md', chemin, type: 'text/markdown', ajoutePar: 'x', date: '2026-12-01' }] }))
    expect(await proposerNoteCadrage(m.deps)({ id: 'INI-001' as never })).toMatchObject({ ok: true, valeur: { degrade: true } })
    expect(await proposerNoteCadrage(m.deps)({ id: 'INI-001' as never, piece: 'absente.md' })).toMatchObject({ ok: false })
  })
})
