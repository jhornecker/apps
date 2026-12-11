import { describe, expect, it } from 'vitest'
import { demarrer, objets } from './aide.ts'

// UX-E14 V1 : les outils d'écriture n'existent que pour un jeton qui porte `cadre.ecriture` ; ils passent par les use cases de lots ; rien n'est écrit sans validation humaine.

const APP = { titre: 'Facturation', nature: 'progiciel', hebergement: 'saas', criticite: 'haute' }
const texte = (r: { json: () => unknown }) => JSON.stringify(r.json())
const noms = (r: { json: () => unknown }) => ((r.json() as { result: { tools: { name: string }[] } }).result.tools).map((t) => t.name)

describe('outils d\'écriture du MCP', () => {
  it('sans le scope, ou sans écriture configurée : aucun outil d\'écriture, appel inconnu', async () => {
    const e = await demarrer({}, undefined, true)
    expect(noms(await e.avec(e.liste(), ['g-arch']))).not.toContain('preparer_lot')
    expect((await e.avec(e.appel(2, 'preparer_lot', { operations: [] }), ['g-arch'])).json()).toMatchObject({ error: { code: -32601 } })
    const lecture = await demarrer()
    expect(noms(await lecture.avec(lecture.liste(), ['g-arch'], 'u-1', 'cadre.ecriture'))).not.toContain('preparer_lot')
  })

  it('prépare (rien d\'écrit), attend la validation, puis applique une fois validé', async () => {
    const e = await demarrer({}, undefined, true)
    await e.poser(objets.initiative())
    const ecriture = (corps: unknown) => e.avec(corps, ['g-arch'], 'u-1', 'cadre.ecriture')
    expect(noms(await ecriture(e.liste()))).toEqual(expect.arrayContaining(['preparer_lot', 'etat_lot', 'appliquer_lot']))
    const p = await ecriture(e.appel(3, 'preparer_lot', { operations: [{ op: 'creer', cle: 'a1', type: 'application', champs: APP }, { op: 'modifier', cible: { id: 'INI-001' }, champs: { sponsor: 'DSI' } }] }))
    expect(texte(p)).toContain('LOT-1')
    expect(texte(p)).toContain('"statut\\":\\"ok')
    expect((await e.depot.lister('application')).length).toBe(0)
    // Pas encore validé : appliquer ne fait qu'attendre.
    const attente = await ecriture(e.appel(4, 'appliquer_lot', { lot: 'LOT-1' }))
    expect(texte(attente)).toContain('en_attente_validation')
    expect(texte(attente)).toContain('https://cadre.exemple.test/lots-ecriture?lot=LOT-1')
    expect((await e.depot.lister('application')).length).toBe(0)
    // Un humain valide dans Cadre (même utilisateur : le sub du jeton).
    const lot = await e.lots.lire('u-1', 'LOT-1')
    if (lot === undefined) throw new Error('lot absent')
    await e.lots.ecrire({ ...lot, statut: 'valide', valideLe: lot.modifieLe, moyenValidation: 'page_cadre' })
    const fini = await ecriture(e.appel(5, 'appliquer_lot', { lot: 'LOT-1' }))
    expect(texte(fini)).toContain('applique')
    expect((await e.depot.lister('application')).length).toBe(1)
    const notes = (await e.depot.versions('INI-001' as never)).map((v) => v.note)
    expect(notes.at(-1)).toMatchObject({ canal: 'mcp', saisie: 'LOT-1' })
  })

  it('un lecteur ne prépare rien ; une suppression est refusée à l\'entrée ; le lot d\'un autre est introuvable', async () => {
    const e = await demarrer({}, undefined, true)
    const ecriture = (corps: unknown, g = ['g-arch'], sub = 'u-1') => e.avec(corps, g, sub, 'cadre.ecriture')
    expect(texte(await ecriture(e.appel(1, 'preparer_lot', { operations: [{ op: 'creer', cle: 'a', type: 'application', champs: APP }] }), ['g-lec']))).toContain('non_autorise')
    expect((await ecriture(e.appel(2, 'preparer_lot', { operations: [{ op: 'supprimer' }] }))).json()).toMatchObject({ error: { code: -32602 } })
    await ecriture(e.appel(3, 'preparer_lot', { operations: [{ op: 'creer', cle: 'a', type: 'application', champs: APP }] }))
    expect(texte(await ecriture(e.appel(4, 'etat_lot', { lot: 'LOT-1' }), ['g-arch'], 'u-2'))).toContain('objet_introuvable')
  })
})
