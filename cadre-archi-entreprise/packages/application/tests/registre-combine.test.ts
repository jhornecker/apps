import { describe, expect, it } from 'vitest'
import { combinerRegistres, OUTILS_GARDES_AVEC_MCP, REGISTRE_SANS_LECTURE, type Registre } from '../src/chat/registre.ts'

const registre = (noms: readonly string[], source: string): Registre => ({
  outils: [],
  definitions: () => noms.map((nom) => ({ nom, description: source, schemaEntree: {} })),
  executer: async (nom) => ({ ok: true, contenu: `${source}:${nom}`, code: null }),
})

describe('registre de l\'assistant avec les tools du MCP (UX-E33)', () => {
  const mcp = registre(['rechercher', 'lire', 'chercher', 'chercher_operation', 'appeler_operation'], 'mcp')
  const local = registre(['rechercher', 'chercher_references', 'lire_fiche', 'lister_objets', 'consulter_connaissance'], 'local')
  const combine = combinerRegistres(mcp, local)
  it('offre les tools du MCP, plus les seuls outils gardés du registre en processus', () => {
    expect(combine.definitions(['architecte']).map((d) => d.nom)).toEqual(['rechercher', 'lire', 'chercher', 'chercher_operation', 'appeler_operation', ...OUTILS_GARDES_AVEC_MCP])
  })
  it('un outil gardé va au registre en processus, les autres au MCP (rechercher compris)', async () => {
    expect((await combine.executer('consulter_connaissance', {})).contenu).toBe('local:consulter_connaissance')
    expect((await combine.executer('rechercher', {})).contenu).toBe('mcp:rechercher')
    expect((await combine.executer('lire_fiche', {})).contenu).toBe('mcp:lire_fiche')
  })
  it('sans tools du MCP (réglage inactif) : plus que les outils gardés, et rien d\'autre ne s\'exécute', async () => {
    const seul = combinerRegistres(REGISTRE_SANS_LECTURE, local)
    expect(seul.definitions(['architecte']).map((d) => d.nom)).toEqual([...OUTILS_GARDES_AVEC_MCP])
    expect((await seul.executer('consulter_connaissance', {})).contenu).toBe('local:consulter_connaissance')
    const perdu = await seul.executer('lire_fiche', {})
    expect(perdu).toMatchObject({ ok: false, code: 'outil_inconnu' })
  })
})
