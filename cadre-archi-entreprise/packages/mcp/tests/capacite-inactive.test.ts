import { describe, expect, it } from 'vitest'
import { demarrer, objets } from './aide.ts'

type Rep = { result?: { isError: boolean; content: { text: string }[] } }

const sonde = async (outil: string, args: unknown, extensions?: readonly ('architecture' | 'capacite')[]): Promise<string> => {
  const a = await demarrer({}, extensions)
  // UX-E20-F07 : la taille et la charge de l'initiative sont calculées ; seuls ses lots les portent encore.
  await a.poser(objets.initiative({ lots: [{ id: 'INI-001-L1', titre: 'Lot 1', statut: 'a_planifier', taille: 'L', chargeJh: 777 }], compteurLots: 1 }))
  const r = (await a.avec(a.appel(1, outil, args))).json<Rep>()
  expect(r.result?.isError).toBe(false)
  return r.result?.content[0]?.text ?? ''
}

describe('MCP : extension Capacité inactive, aucune trace (RG-CAP-05)', () => {
  const sorties: readonly [string, unknown][] = [['lire_fiche', { id: 'INI-001' }], ['lister_objets', { type: 'initiative' }], ['rechercher', { texte: 'Portail' }]]

  it.each(sorties)('%s ne rend aucun champ de capacité avec les extensions par défaut', async (outil, args) => {
    const texte = await sonde(outil, args)
    expect(texte).toContain('INI-001')
    for (const cle of ['chargeJh', 'taille', '777']) expect(texte).not.toContain(cle)
  })

  it('lire_fiche rend les champs de capacité quand l\'extension est active', async () => {
    const texte = await sonde('lire_fiche', { id: 'INI-001' }, ['architecture', 'capacite'])
    expect(texte).toContain('chargeJh')
    expect(texte).toContain('777')
  })
})
