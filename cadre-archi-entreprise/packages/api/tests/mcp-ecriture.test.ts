import { ConfigurationMemoire, type DepotLots, DepotObjetsMemoire, HorlogeFixe, IndexMemoire, JournalAccesMemoire } from '@cadre/application'
import { describe, expect, it, vi } from 'vitest'
import { demarrerMcpEcriture, SCOPE_ECRITURE } from '../src/mcp-ecriture.ts'

// TECH-E02-F06 : montage du MCP en écriture dans l'API. Inactif par défaut, sans rien ouvrir (le dépôt des lots n'est même pas touché).
const deps = (journaliser: (l: Record<string, string | number | boolean>) => void) => {
  const horloge = new HorlogeFixe()
  return { depot: new DepotObjetsMemoire(horloge), index: new IndexMemoire(), horloge, journal: new JournalAccesMemoire(), lots: {} as DepotLots, extensions: [], lienBase: 'https://cadre.exemple.test', journaliser }
}

describe('MCP en écriture monté dans l\'API', () => {
  it('reste inactif sans configuration MCP : il le journalise avec la raison et n\'écoute aucun port', async () => {
    const journaliser = vi.fn()
    const ecoute = vi.spyOn(console, 'info')
    await demarrerMcpEcriture(new ConfigurationMemoire({}), deps(journaliser))
    expect(journaliser).toHaveBeenCalledWith({ evenement: 'mcp_ecriture_inactif', raison: 'audience_absente' })
    expect(ecoute).not.toHaveBeenCalled()
    ecoute.mockRestore()
  })

  it('le scope d\'écriture est distinct de ceux de la lecture', () => {
    expect(SCOPE_ECRITURE).toBe('cadre.ecriture')
  })
})
