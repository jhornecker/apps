import { mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { BudgetCliche, Cliche, composerRoadmap, Composition, construireCliche, type ClicheId } from '@cadre/domaine'
import { contratDepotDocumentsFiges, type DocumentTest } from '@cadre/application/contrats'
import { DepotDocumentsFigesFichiers, DOSSIER_PAR_TYPE } from '../src/index.ts'

const Doc = {
  safeParse: (v: unknown) => {
    const o = v as { id?: unknown; titre?: unknown; lignes?: unknown }
    return typeof o.id === 'string' && typeof o.titre === 'string' && Array.isArray(o.lignes) ? { success: true as const, data: v as DocumentTest } : { success: false as const }
  },
}
const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => { await Promise.all(nettoyages.splice(0).map((f) => f())) })
const racine = async (): Promise<string> => {
  const r = await mkdtemp(join(tmpdir(), 'cadre-figes-'))
  nettoyages.push(() => rm(r, { recursive: true, force: true }))
  return r
}

contratDepotDocumentsFiges('fichiers', async () => {
  const r = await racine()
  return { depot: new DepotDocumentsFigesFichiers(r, 'cliches', Doc) }
})

describe('DepotDocumentsFigesFichiers : stockage', () => {
  it('écrit un fichier YAML snake_case sous le dossier, sans reste temporaire, et ne l\'écrase pas', async () => {
    const r = await racine()
    const depot = new DepotDocumentsFigesFichiers(r, 'compositions', Composition)
    const c = Composition.parse({ id: 'CMP-2026-01', titre: 'Comité', auteur: 'a.durand', date: '2026-12-01', selection: [{ portefeuille: 'ma_dsi', choix: 'souhaite' }] })
    expect((await depot.ajouter(c)).ok).toBe(true)
    const texte = await readFile(join(r, 'compositions', 'CMP-2026-01.md'), 'utf8')
    expect(texte).toContain('portefeuille: ma_dsi')
    expect(texte).toContain('choix: souhaite')
    expect(await readdir(join(r, 'compositions'))).toEqual(['CMP-2026-01.md'])
    expect(await depot.ajouter({ ...c, titre: 'Autre' })).toMatchObject({ ok: false, erreur: { code: 'objet_deja_existant' } })
    expect(await readFile(join(r, 'compositions', 'CMP-2026-01.md'), 'utf8')).toBe(texte)
    expect(await depot.lire('CMP-2026-01')).toEqual(c)
  })
  it('deux ajouts simultanés du même ID : un seul gagne', async () => {
    const r = await racine()
    const depot = new DepotDocumentsFigesFichiers(r, 'cliches', Doc)
    const rs = await Promise.all([1, 2, 3, 4].map((n) => depot.ajouter({ id: 'CLI-2026-01', titre: `T${String(n)}`, lignes: [] })))
    expect(rs.filter((x) => x.ok)).toHaveLength(1)
    expect((await readdir(join(r, 'cliches'))).length).toBe(1)
  })
  it('un fichier altéré, au mauvais ID, ou lien symbolique n\'est ni servi ni réparé', async () => {
    const r = await racine()
    const depot = new DepotDocumentsFigesFichiers(r, 'cliches', Doc)
    await depot.ajouter({ id: 'CLI-2026-01', titre: 'Bon', lignes: [] })
    await writeFile(join(r, 'cliches', 'CLI-2026-02.md'), '---\nid: CLI-2026-02\ntitre: 3\n---\n')
    await writeFile(join(r, 'cliches', 'CLI-2026-03.md'), '---\nid: CLI-2026-09\ntitre: x\nlignes: []\n---\n')
    await writeFile(join(r, 'ailleurs.md'), '---\nid: CLI-2026-04\ntitre: x\nlignes: []\n---\n')
    await symlink(join(r, 'ailleurs.md'), join(r, 'cliches', 'CLI-2026-04.md'))
    for (const id of ['CLI-2026-02', 'CLI-2026-03', 'CLI-2026-04']) expect(await depot.lire(id), id).toBeUndefined()
    expect((await depot.lister()).map((d) => d.id)).toEqual(['CLI-2026-01'])
  })
  it('les dossiers figés ne sont pas ceux des objets : ni observateur, ni index, ni reconstruction ne les voient', () => {
    expect(Object.values(DOSSIER_PAR_TYPE)).not.toContain('cliches')
    expect(Object.values(DOSSIER_PAR_TYPE)).not.toContain('compositions')
  })
})

describe('DepotDocumentsFigesFichiers : clichés et snapshots (UX-E04-F04)', () => {
  const roadmap = composerRoadmap({ portefeuilles: ['data'], initiatives: [], scenarios: [] })
  const photo = {
    exercice: 'EXE-2027', enveloppe: 7_200_000, fraisStructure: null, runExistant: 2_600_000, buildExercice: 515_000,
    portefeuilles: [{ portefeuille: 'data', enveloppe: 600_000 }],
    initiatives: [{
      id: 'INI-001', titre: 'Portail', portefeuille: 'data', priorite: 'p1', rang: 1, statutBudget: 'qualifiee',
      sousEnveloppes: [{ libelle: null, montant: 400_000, nature: 'capex', source: 'interne' }], coutTotalAlloue: null, run: { annuel: 60_000, debut: 'livraison', nature: 'tma' },
      etalement: { exercice: 'EXE-2027', build: 515_000 }, calcule: { coutTotalDemande: 515_000, coutTotalAlloue: 515_000, buildExercice: 515_000, runExercice: 30_000 },
    }],
  }
  const cliche = (extra: Record<string, unknown> = {}) =>
    Cliche.parse(construireCliche({ id: 'CLI-2027-01' as ClicheId, date: '2027-01-09', auteur: 'a.durand', motif: 'Avant council du 12/01', roadmap, initiatives: [], ...extra }))

  it('aller-retour d\'un snapshot : clés snake_case dans l\'ordre du schéma, budget imbriqué converti', async () => {
    const r = await racine()
    const depot = new DepotDocumentsFigesFichiers(r, 'cliches', Cliche)
    const c = cliche({ horodatage: '2027-01-09T09:00:00.000Z', nature: 'ouverture_exercice', officiel: true, budget: BudgetCliche.parse(photo) })
    expect((await depot.ajouter(c)).ok).toBe(true)
    const texte = await readFile(join(r, 'cliches', 'CLI-2027-01.md'), 'utf8')
    expect(texte).toContain('horodatage: 2027-01-09T09:00:00.000Z')
    expect(texte).toContain('nature: ouverture_exercice')
    expect(texte).toContain('officiel: true')
    expect(texte).toContain('frais_structure: null')
    expect(texte).toContain('cout_total_demande: 515000')
    expect(texte).toContain('sous_enveloppes:')
    expect(texte).not.toMatch(/fraisStructure|sousEnveloppes|coutTotal|restaure/)
    const cles = [...texte.matchAll(/^([a-z_]+):/gm)].map((m) => m[1])
    expect(cles.indexOf('verdicts')).toBeLessThan(cles.indexOf('horodatage'))
    expect(cles.indexOf('horodatage')).toBeLessThan(cles.indexOf('nature'))
    expect(cles.indexOf('nature')).toBeLessThan(cles.indexOf('officiel'))
    expect(cles.indexOf('officiel')).toBeLessThan(cles.indexOf('budget'))
    expect(await depot.lire('CLI-2027-01')).toEqual(c)
    expect(await depot.ajouter({ ...c, motif: 'Autre' })).toMatchObject({ ok: false, erreur: { code: 'objet_deja_existant' } })
    expect(await readFile(join(r, 'cliches', 'CLI-2027-01.md'), 'utf8')).toBe(texte)
  })

  it('snapshot (UX-E04-F12) : `campagne_retenue` d’une initiative figée omise tant qu’elle est nulle, écrite sinon ; aller-retour sans perte', async () => {
    const r = await racine()
    const depot = new DepotDocumentsFigesFichiers(r, 'cliches', Cliche)
    const sans = cliche({ horodatage: '2027-01-09T09:00:00.000Z', budget: BudgetCliche.parse(photo) })
    expect((await depot.ajouter(sans)).ok).toBe(true)
    expect(await readFile(join(r, 'cliches', 'CLI-2027-01.md'), 'utf8')).not.toContain('campagne_retenue')
    expect(await depot.lire('CLI-2027-01')).toEqual(sans)
    const budget = BudgetCliche.parse({ ...photo, initiatives: photo.initiatives.map((i) => ({ ...i, campagneRetenue: 'EXE-2027-T1' })) })
    const avec = cliche({ id: 'CLI-2027-02', horodatage: '2027-01-09T09:00:00.000Z', budget })
    expect((await depot.ajouter(avec)).ok).toBe(true)
    expect(await readFile(join(r, 'cliches', 'CLI-2027-02.md'), 'utf8')).toContain('campagne_retenue: EXE-2027-T1')
    expect(await depot.lire('CLI-2027-02')).toEqual(avec)
  })

  it('snapshot (UX-E04-F15) : `campagne` du cliché et `reste_a_faire` d’une initiative figée omis tant qu’ils sont nuls, écrits sinon ; aller-retour sans perte', async () => {
    const r = await racine()
    const depot = new DepotDocumentsFigesFichiers(r, 'cliches', Cliche)
    const sans = cliche({ horodatage: '2027-01-09T09:00:00.000Z', budget: BudgetCliche.parse(photo) })
    await depot.ajouter(sans)
    expect(await readFile(join(r, 'cliches', 'CLI-2027-01.md'), 'utf8')).not.toMatch(/reste_a_faire|^ {2}campagne:/m)
    const bilan = { base: 100, retenu: 120, ecart: 20, portefeuilles: [], disponible: null, atterrissage: null, ecartAtterrissage: null, projection: 120 }
    const budget = BudgetCliche.parse({
      ...photo, campagne: { campagne: 'EXE-2027-T1', bilan },
      initiatives: photo.initiatives.map((i) => ({ ...i, resteAFaire: { exercice: 'EXE-2027', arrete: '2027-T1', passe: [{ trimestre: '2027-T1', montant: 50 }], featuresLivreesPct: null } })),
    })
    const avec = cliche({ id: 'CLI-2027-02', horodatage: '2027-01-09T09:00:00.000Z', nature: 'cloture_campagne', budget })
    expect((await depot.ajouter(avec)).ok).toBe(true)
    const texte = await readFile(join(r, 'cliches', 'CLI-2027-02.md'), 'utf8')
    expect(texte).toContain('reste_a_faire:')
    expect(texte).toMatch(/^ {2}campagne:\n {4}campagne: EXE-2027-T1/m)
    expect(await depot.lire('CLI-2027-02')).toEqual(avec)
  })

  it('cliché de roadmap seule : les champs par défaut du snapshot ne sont pas écrits (aucune trace du budget)', async () => {
    const r = await racine()
    const depot = new DepotDocumentsFigesFichiers(r, 'cliches', Cliche)
    await depot.ajouter(cliche())
    const texte = await readFile(join(r, 'cliches', 'CLI-2027-01.md'), 'utf8')
    expect(texte).not.toMatch(/^(horodatage|nature|officiel|restaure|budget):/m)
    expect(await depot.lire('CLI-2027-01')).toMatchObject({ horodatage: null, nature: 'manuel', officiel: false, restaure: null, budget: null })
  })

  it('un cliché d\'avant (fichier L4-E08 sans les champs nouveaux) est lu avec les défauts', async () => {
    const r = await racine()
    const depot = new DepotDocumentsFigesFichiers(r, 'cliches', Cliche)
    await depot.ajouter(cliche())
    const avant = (await readFile(join(r, 'cliches', 'CLI-2027-01.md'), 'utf8')).replace('id: CLI-2027-01', 'id: CLI-2027-02')
    await writeFile(join(r, 'cliches', 'CLI-2027-02.md'), avant)
    expect(await depot.lire('CLI-2027-02')).toMatchObject({ id: 'CLI-2027-02', nature: 'manuel', officiel: false, budget: null })
    expect((await depot.lister()).map((c) => c.id)).toEqual(['CLI-2027-01', 'CLI-2027-02'])
  })

  it('un snapshot incohérent (officiel sans ouverture) est refusé à l\'écriture, ignoré à la lecture', async () => {
    const r = await racine()
    const depot = new DepotDocumentsFigesFichiers(r, 'cliches', Cliche)
    const incoherent = { ...cliche({ budget: BudgetCliche.parse(photo) }), officiel: true }
    expect(await depot.ajouter(incoherent)).toMatchObject({ ok: false, erreur: { code: 'fichier_invalide' } })
    await writeFile(join(r, 'cliches', 'CLI-2027-03.md'), '---\nid: CLI-2027-03\n---\n').catch(() => undefined)
    expect(await depot.lire('CLI-2027-03')).toBeUndefined()
  })
})
