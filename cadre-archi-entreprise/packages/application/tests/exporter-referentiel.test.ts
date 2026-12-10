import { describe, expect, it } from 'vitest'
import { enEcriture } from '../src/commandes/verrou.ts'
import { ExportReferentielMemoire, exporterReferentiel, HorlogeFixe, IdentiteMemoire, JournalAccesMemoire, JournalExportMemoire } from '../src/index.ts'

const octets = (t: string): Uint8Array => Uint8Array.from(t, (c) => c.charCodeAt(0))
const monter = (roles: readonly ('architecte' | 'decideur' | 'porteur' | 'lecteur')[] = ['architecte']) => {
  const exportReferentiel = new ExportReferentielMemoire()
  exportReferentiel.fichiers = [
    { chemin: 'initiatives/INI-001.md', contenu: octets('a') },
    { chemin: 'decisions/DEC-001.md', contenu: octets('bb') },
    { chemin: 'cliches/CLI-2026-01.md', contenu: octets('c') },
    { chemin: '_historique/INI-001/v1.md', contenu: octets('d') },
    { chemin: 'documents/INI-001/x.pdf', contenu: octets('e') },
    { chemin: '../evasion.md', contenu: octets('x') },
  ]
  const journal = new JournalAccesMemoire()
  const journalExport = new JournalExportMemoire()
  const horloge = new HorlogeFixe('2026-12-01T09:30:00.000Z')
  const deps = { horloge, identite: IdentiteMemoire.avecRoles('ana.b', ...roles), journal, exportReferentiel, journalExport }
  return { deps, exportReferentiel, journal, journalExport }
}

describe('exporterReferentiel (L4-E06-F01, RG-TRV-02)', () => {
  it('exporte tout le référentiel : nom daté, manifeste calculé, chemins invalides écartés et comptés', async () => {
    const m = monter()
    const r = await exporterReferentiel(m.deps)()
    if (!r.ok) throw new Error('export attendu')
    expect(r.valeur.nom).toBe('cadre-export-2026-12-01.zip')
    const mf = r.valeur.manifeste
    expect(mf).toMatchObject({ generePar: 'ana.b', genereLe: '2026-12-01T09:30:00.000Z', totalObjets: 3, pieces: 1, versionsHistorique: 1, ignores: 1 })
    expect(mf.objets.initiative).toBe(1)
    expect(mf.objets.cliche).toBe(1)
    expect(mf.fichiers.map((f) => f.chemin)).not.toContain('../evasion.md')
  })

  it('journalise qui, quand et la taille, sans contenu ni chemin', async () => {
    const m = monter()
    const r = await exporterReferentiel(m.deps)()
    if (!r.ok) throw new Error('export attendu')
    expect(m.journalExport.traces).toEqual([{ nature: 'referentiel', utilisateur: 'ana.b', instant: '2026-12-01T09:30:00.000Z', octets: r.valeur.contenu.length, fichiers: 5, objets: 3 }])
    expect(JSON.stringify(m.journalExport.traces)).not.toMatch(/INI-001|\.md/)
  })

  it('refuse les autres rôles et journalise le refus, sans rien lire', async () => {
    for (const role of ['decideur', 'porteur', 'lecteur'] as const) {
      const m = monter([role])
      expect(await exporterReferentiel(m.deps)()).toEqual({ ok: false, erreur: { code: 'non_autorise', usecase: 'exporterReferentiel' } })
      expect(m.journal.refus_).toHaveLength(1)
      expect(m.exportReferentiel.appels).toEqual([])
      expect(m.journalExport.traces).toEqual([])
    }
  })

  it('lit sous le verrou d\'écriture : une écriture lancée pendant l\'instantané attend la fin de la lecture', async () => {
    const m = monter()
    const ordre: string[] = []
    let ecriture: Promise<void> = Promise.resolve()
    m.exportReferentiel.pendant = async () => {
      ecriture = enEcriture(async () => { ordre.push('ecriture') })
      for (let i = 0; i < 10; i++) await Promise.resolve()
      ordre.push('fin lecture')
    }
    await exporterReferentiel(m.deps)()
    await ecriture
    expect(ordre).toEqual(['fin lecture', 'ecriture'])
    expect(m.exportReferentiel.appels).toEqual(['instantane', 'archiver'])
  })

  it('refuse un contenu trop volumineux, sans journal d\'export', async () => {
    const m = monter()
    m.exportReferentiel.trop = true
    expect(await exporterReferentiel(m.deps)()).toEqual({ ok: false, erreur: { code: 'export_refuse', raison: 'volume' } })
    expect(m.journalExport.traces).toEqual([])
  })

  it('refuse quand l\'export n\'est pas disponible', async () => {
    const m = monter()
    expect(await exporterReferentiel({ ...m.deps, exportReferentiel: undefined })()).toEqual({ ok: false, erreur: { code: 'export_refuse', raison: 'indisponible' } })
  })

  it('un seul export à la fois, et le suivant repart ensuite', async () => {
    const m = monter()
    let liberer: () => void = () => undefined
    m.exportReferentiel.pendant = () => new Promise<void>((r) => { liberer = r })
    const premier = exporterReferentiel(m.deps)()
    expect(await exporterReferentiel(m.deps)()).toEqual({ ok: false, erreur: { code: 'export_refuse', raison: 'en_cours' } })
    m.exportReferentiel.pendant = undefined
    liberer()
    expect((await premier).ok).toBe(true)
    expect((await exporterReferentiel(m.deps)()).ok).toBe(true)
  })
})
