import { describe, expect, it } from 'vitest'
import { genererNoteArbitrage, nomNoteArbitrage, qualifierAdherence, versionSuivanteNoteArbitrage } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const touche = { type: 'touche', cible: 'APP-001', nature: 'modifie' }
const paire = async (m: Monde) =>
  m.poser(
    objets.application(), objets.initiative({ id: 'INI-001', titre: 'Portail', liens: [touche] }), objets.initiative({ id: 'INI-002', titre: 'ERP', liens: [touche] }),
    objets.scenario({ statut: 'elu', placements: [{ lot: 'INI-001', debut: '2027-T1', duree: 2 }, { lot: 'INI-002', debut: '2027-T2', duree: 1 }] }),
  )

describe('genererNoteArbitrage (L4-E03-F03)', () => {
  it('génère le pptx à partir des faits calculés, le joint à l\'initiative de plus petit ID, versionné, sans IA', async () => {
    const m = monde()
    await paire(m)
    const r = await genererNoteArbitrage(m.deps)({ a: 'INI-002', b: 'INI-001' })
    expect(r.ok && r.valeur.version).toBe(1)
    expect(r.ok && r.valeur.piece.nom).toBe('note-arbitrage-INI-001-INI-002-v1.pptx')
    expect(m.rendu.notes[0]).toMatchObject({
      a: { id: 'INI-001', titre: 'Portail' }, b: { id: 'INI-002' }, score: 4, seuil: 4, etat: 'proposee', qualification: null, decision: null,
      signaux: [{ code: 'meme_application', poids: 4, elements: ['APP-001'] }], photographie: { version: 1 },
    })
    expect(m.rendu.notes[0]?.options.map((o) => o.code)).toContain('deroger')
    const ini = await m.depot.lire('INI-001' as never)
    expect(ini.ok && ini.valeur.type === 'initiative' && ini.valeur.piecesJointes.map((p) => p.nom)).toEqual(['note-arbitrage-INI-001-INI-002-v1.pptx'])
  })
  it('numérote les versions sans jamais remplacer une note', async () => {
    const m = monde()
    await paire(m)
    await genererNoteArbitrage(m.deps)({ a: 'INI-001', b: 'INI-002' })
    const r = await genererNoteArbitrage(m.deps)({ a: 'INI-001', b: 'INI-002' })
    expect(r.ok && r.valeur.version).toBe(2)
    const ini = await m.depot.lire('INI-001' as never)
    expect(ini.ok && ini.valeur.type === 'initiative' && ini.valeur.piecesJointes).toHaveLength(2)
    expect(versionSuivanteNoteArbitrage([{ nom: nomNoteArbitrage('INI-001', 'INI-002', 7) }, { nom: 'autre.pptx' }], 'INI-001', 'INI-002')).toBe(8)
  })
  it('porte la qualification, la décision d\'arbitrage et les dépendances entre les deux initiatives', async () => {
    const m = monde()
    await paire(m)
    await qualifierAdherence(m.deps)({ a: 'INI-001', b: 'INI-002', qualification: 'conflit' })
    await genererNoteArbitrage(m.deps)({ a: 'INI-001', b: 'INI-002' })
    expect(m.rendu.notes[0]).toMatchObject({ etat: 'qualifiee', qualification: 'conflit', decision: { id: 'DEC-001', statut: 'brouillon' } })
  })
  it('une paire sans signal ni qualification peut être présentée (rien ne bloque)', async () => {
    const m = monde()
    await m.poser(objets.initiative({ id: 'INI-001' }), objets.initiative({ id: 'INI-002' }))
    const r = await genererNoteArbitrage(m.deps)({ a: 'INI-001', b: 'INI-002' })
    expect(r.ok).toBe(true)
    expect(m.rendu.notes[0]).toMatchObject({ score: 0, signaux: [], etat: null })
  })
  it('refuse des ID invalides, la même initiative, une initiative introuvable, et rend l\'erreur du service de rendu sans rien joindre', async () => {
    const m = monde()
    await paire(m)
    expect(await genererNoteArbitrage(m.deps)({ a: '../x', b: 'INI-002' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'a' } })
    expect(await genererNoteArbitrage(m.deps)({ a: 'INI-001', b: 'INI-001' })).toMatchObject({ ok: false, erreur: { chemin: 'b' } })
    expect(await genererNoteArbitrage(m.deps)({ a: 'INI-001', b: 'INI-099' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    m.rendu.erreur = { code: 'rendu_indisponible' }
    expect(await genererNoteArbitrage(m.deps)({ a: 'INI-001', b: 'INI-002' })).toEqual({ ok: false, erreur: { code: 'rendu_indisponible' } })
    const ini = await m.depot.lire('INI-001' as never)
    expect(ini.ok && ini.valeur.type === 'initiative' && ini.valeur.piecesJointes).toEqual([])
  })
  it('réservée à l\'architecte', async () => {
    const m = monde(['porteur'])
    await paire(m)
    expect(await genererNoteArbitrage(m.deps)({ a: 'INI-001', b: 'INI-002' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
  })
})
