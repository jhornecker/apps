import { describe, expect, it } from 'vitest'
import { cheminExportValide, compterObjets, construireManifeste, DOSSIERS_ARCHIVE, Manifeste, ManifesteLu, nomArchive, VERSION_MODELE, racineArchive } from '../src/index.ts'

const sha = 'a'.repeat(64)
const f = (chemin: string, taille = 1) => ({ chemin, taille, sha256: sha })

describe('cheminExportValide', () => {
  it('admet les fichiers des dossiers de la liste blanche', () => {
    for (const c of ['initiatives/INI-001.md', 'cliches/CLI-2026-01.md', '_historique/INI-001/2026-11-29T10-00-00.000Z-ana_b.md', 'documents/INI-001/0a0b0c0d-0000-4000-8000-000000000000.pdf', 'parametrage/portefeuilles.yaml']) {
      expect(cheminExportValide(c), c).toBe(true)
    }
  })
  it('refuse traversée, chemin absolu, antislash, caché, temporaire, dossier hors liste', () => {
    for (const c of ['', '../x.md', 'initiatives/../x.md', '/etc/passwd', 'initiatives/..%2Fx.md/..', 'initiatives\\INI-001.md', 'initiatives/.cache', 'initiatives/INI-001.md.1234.tmp', 'conversations/u.json', '_migrations/x.json', 'index.db', 'initiatives', 'initiatives/a\nb.md', 'initiatives/é.md', 'a/b/c/d/e/f/g.md'.replace('a', 'documents')]) {
      expect(cheminExportValide(c), c).toBe(false)
    }
  })
  it('refuse le journal des visites du Flash (donnée personnelle), pas les autres fichiers de parametrage', () => {
    expect(cheminExportValide('parametrage/visites.json')).toBe(false)
    expect(cheminExportValide('parametrage/perimetres.yaml')).toBe(true)
  })
  it('la liste blanche ne contient ni index ni conversations', () => {
    expect(DOSSIERS_ARCHIVE).not.toContain('conversations')
    expect(DOSSIERS_ARCHIVE).not.toContain('compositions')
    expect(DOSSIERS_ARCHIVE).toContain('cliches')
    expect(DOSSIERS_ARCHIVE).toContain('_historique')
  })
})

describe('compterObjets et manifeste', () => {
  const fichiers = [f('initiatives/INI-002.md'), f('initiatives/INI-001.md'), f('decisions/DEC-001.md'), f('cliches/CLI-2026-01.md'), f('_historique/INI-001/x.md'), f('documents/INI-001/a.pdf'), f('parametrage/portefeuilles.yaml')]
  it('compte les objets courants par type et cliché, sans l\'historique ni les pièces', () => {
    const c = compterObjets(fichiers.map((x) => x.chemin))
    expect(c.initiative).toBe(2)
    expect(c.decision).toBe(1)
    expect(c.cliche).toBe(1)
    expect(c.regle).toBe(0)
  })
  it('construit un manifeste trié, valide, avec les totaux calculés', () => {
    const m = construireManifeste({ genereLe: '2026-12-01T10:00:00.000Z', generePar: 'u1', fichiers, ignores: 2 })
    expect(Manifeste.safeParse(m).success).toBe(true)
    expect(m.fichiers.map((x) => x.chemin)[0]).toBe('_historique/INI-001/x.md')
    expect(m.totalObjets).toBe(4)
    expect(m.pieces).toBe(1)
    expect(m.versionsHistorique).toBe(1)
    expect(m.ignores).toBe(2)
    expect(m.versionModele).toBe(VERSION_MODELE)
  })
  it('relit un manifeste d\'avant sans version du modèle (nulle) et accepte des versions plus récentes', () => {
    const ancien: Record<string, unknown> = { ...construireManifeste({ genereLe: '2026-12-01T10:00:00.000Z', generePar: 'u1', fichiers, ignores: 0 }) }
    delete ancien['versionModele']
    expect(ManifesteLu.parse(ancien).versionModele).toBeNull()
    expect(Manifeste.safeParse(ancien).success).toBe(false)
    expect(ManifesteLu.parse({ ...ancien, versionFormat: 7, versionModele: 99 })).toMatchObject({ versionFormat: 7, versionModele: 99 })
  })
  it('nomme l\'archive d\'après la date', () => {
    expect(racineArchive('2026-12-01')).toBe('cadre-export-2026-12-01')
    expect(nomArchive('2026-12-01')).toBe('cadre-export-2026-12-01.zip')
  })
})
