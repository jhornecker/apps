import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

const PNG = 'iVBORw0KGgoBAg=='
const PPTX = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0, 0]).toString('base64')
const URL = '/api/initiatives/INI-001/schemas/c2/rebuild-from-file'
type Proposition = { contenu: { elements: { cle: string; nom: string; application: string | null; x: number; y: number }[]; relations: unknown[] }; rapprochees: string[]; explication: string }

const jouer = async (corps: unknown, role: 'architecte' | 'lecteur' = 'architecte') => {
  const s = creerFauxServeur()
  s.definirRole(role)
  try {
    return { statut: 200, corps: await s.fetcher<Proposition>(URL, { method: 'POST', body: corps }), s }
  } catch (e) {
    const { statusCode, data } = e as { statusCode: number; data: unknown }
    return { statut: statusCode, corps: data, s }
  }
}

describe('import d\'une image ou d\'une diapo dans la maquette (assistant et lecture simulés)', () => {
  it('image : schéma fixe signalé comme simulé, rapproché du référentiel par le nom, positions de l\'éditeur, rien d\'écrit', async () => {
    const r = await jouer({ fichier: PNG })
    expect(r.statut).toBe(200)
    const p = r.corps as Proposition
    expect(p.explication).toMatch(/^Réponse simulée de la maquette/)
    expect(p.contenu.elements).toHaveLength(7)
    expect(p.contenu.relations).toHaveLength(6)
    expect(p.rapprochees).toEqual(['portail_web', 'facturation', 'crm'])
    expect(p.contenu.elements.filter((e) => e.application !== null).map((e) => e.application)).toEqual(['APP-002', 'APP-006', 'APP-003'])
    expect(p.contenu.elements.every((e) => Number.isInteger(e.x) && Number.isInteger(e.y))).toBe(true)
    // Rien n'est écrit : le schéma C2 de l'initiative est celui du jeu fictif.
    const lu = await r.s.fetcher<{ schema: { revision: number } }>('/api/initiatives/INI-001/schemas/c2')
    expect(lu.schema.revision).toBeGreaterThan(0)
  })

  it('pptx : diapositive simulée (12 diapositives), la 13e est refusée ; même explication simulée, formes reliées', async () => {
    const ok = await jouer({ fichier: PPTX, diapositive: 3 })
    expect(ok.statut).toBe(200)
    expect((ok.corps as Proposition).explication).toContain('Formes reliées de la diapositive')
    expect(await jouer({ fichier: PPTX, diapositive: 13 })).toMatchObject({ statut: 400, corps: { erreur: { detail: 'diapositive_inconnue' } } })
  })

  it('les vrais contrôles de la route jouent : droit, format du fichier', async () => {
    expect((await jouer({ fichier: PNG }, 'lecteur')).statut).toBe(403)
    expect(await jouer({ fichier: 'AAAA' })).toMatchObject({ statut: 400, corps: { erreur: { detail: 'fichier_non_pris_en_charge' } } })
  })

  it('les autres usages de l\'assistant restent indisponibles : la mise en page par l\'IA reste en mode dégradé', async () => {
    const s = creerFauxServeur()
    const lu = await s.fetcher<{ schema: { source: { elements: unknown[]; relations: unknown[] } } }>('/api/initiatives/INI-001/schemas/c2')
    const r = await s.fetcher<{ degrade: boolean }>('/api/initiatives/INI-001/schemas/c2/propose-layout', { method: 'POST', body: { contenu: { elements: lu.schema.source.elements, relations: lu.schema.source.relations } } })
    expect(r.degrade).toBe(true)
  })
})
