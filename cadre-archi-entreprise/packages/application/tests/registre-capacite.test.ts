import type { Extension } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { composerUseCases, creerRegistre, type CasOutils } from '../src/index.ts'
import { monde, objets } from './outils.ts'

const registreDe = async (extensions?: readonly Extension[]) => {
  const m = monde(['architecte'])
  await m.poser(objets.initiative({ confiance: 'haute', chargeTransverse: [{ equipe: 'archi', pourcentage: 33, jours: null, justification: 'Cadrage' }] }))
  const cas = composerUseCases({ ...m.deps, extensions }) as unknown as CasOutils
  return creerRegistre(cas, extensions)
}

const sortie = async (extensions: readonly Extension[] | undefined, outil: string, entree: unknown): Promise<string> => {
  const r = await (await registreDe(extensions)).executer(outil, entree)
  expect(r.ok).toBe(true)
  return r.contenu
}

describe('registre d\'outils (chat et MCP) : extension Capacité inactive, aucune trace (RG-CAP-05)', () => {
  const sorties: readonly [string, unknown][] = [['lire_fiche', { id: 'INI-001' }], ['lister_objets', { type: 'initiative' }], ['rechercher', { texte: 'Portail' }]]

  it.each(sorties)('%s ne rend aucun champ de capacité quand l\'extension est inactive (défaut ou liste explicite)', async (outil, entree) => {
    for (const extensions of [undefined, ['architecture'] as const]) {
      const contenu = await sortie(extensions, outil, entree)
      expect(contenu).toContain('INI-001')
      for (const cle of ['chargeJh', 'accompagnementPct', '"taille"', '"confiance"', 'chargeTransverse']) expect(contenu).not.toContain(cle)
    }
  })

  it('lire_fiche rend les champs de capacité quand l\'extension est active (rien n\'est supprimé)', async () => {
    const contenu = await sortie(['architecture', 'capacite'], 'lire_fiche', { id: 'INI-001' })
    expect(contenu).toContain('"confiance":"haute"')
    expect(contenu).toContain('chargeTransverse')
  })
})
