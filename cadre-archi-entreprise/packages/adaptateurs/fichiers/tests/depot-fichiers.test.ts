import { mkdtemp, readFile, readdir, rm, symlink, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe } from '@cadre/application'
import { contratDepotObjets, enjeu, gap } from '@cadre/application/contrats'
import { Objet, type ObjetId } from '@cadre/domaine'
import { EXEMPLES } from '../../../domaine/tests/fixtures/exemples.ts'
import { DepotFichiers, analyser, serialiser } from '../src/index.ts'

const racines: string[] = []
const nouvelleRacine = async () => {
  const r = await mkdtemp(join(tmpdir(), 'cadre-'))
  racines.push(r)
  return r
}
afterEach(async () => {
  await Promise.all(racines.splice(0).map((r) => rm(r, { recursive: true, force: true })))
})

contratDepotObjets('fichiers', async () => {
  const racine = await nouvelleRacine()
  const horloge = new HorlogeFixe()
  return { depot: new DepotFichiers(racine, horloge), horloge }
})

describe('format', () => {
  it.each(Object.entries(EXEMPLES))('aller-retour sans perte : %s', (_nom, exemple) => {
    const objet = Objet.parse(exemple)
    const relu = analyser(serialiser(objet))
    expect(relu).toEqual({ ok: true, valeur: objet })
    expect(serialiser(Objet.parse(relu.ok ? relu.valeur : null))).toBe(serialiser(objet))
  })

  it('écrit des clés snake_case dans l\'ordre du schéma, dates en texte', () => {
    const texte = serialiser(Objet.parse(EXEMPLES.decision))
    expect(texte).toContain('cree_le: 2026-11-20')
    expect(texte).toContain('requis_avant: REV-2026-12')
    expect(texte).not.toMatch(/creeLe|requisAvant/)
    const cles = [...texte.matchAll(/^([a-z_]+):/gm)].map((m) => m[1])
    expect(cles.indexOf('titre')).toBeLessThan(cles.indexOf('cree_le'))
    expect(serialiser(Objet.parse(EXEMPLES.decision))).toBe(texte)
  })

  it('exercice : clés snake_case dans l\'ordre du schéma, aller-retour sans perte', () => {
    const e = Objet.parse({ ...EXEMPLES.exercice, debutMois: 4, portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000, capaciteEtp: 12.5 }] })
    const texte = serialiser(e)
    const cles = [...texte.matchAll(/^([a-z_]+):/gm)].map((m) => m[1])
    expect(cles.indexOf('debut_mois')).toBeLessThan(cles.indexOf('frais_structure'))
    expect(cles.indexOf('frais_structure')).toBeLessThan(cles.indexOf('run_existant'))
    expect(cles.indexOf('tj_interne')).toBeLessThan(cles.indexOf('jours_productifs_etp_an'))
    expect(cles.indexOf('accompagnement_externe_pct')).toBeLessThan(cles.indexOf('plafond_montee_charge_pct'))
    expect(texte).toContain('capacite_etp: 12.5')
    expect(texte).not.toMatch(/debutMois|fraisStructure|tjInterne/)
    expect(analyser(texte)).toEqual({ ok: true, valeur: e })
  })

  it('initiative sans clé budget : aucune clé budget écrite, relue identique', () => {
    const o = Objet.parse(EXEMPLES.initiative)
    const texte = serialiser(o)
    expect(texte).not.toMatch(/^(sous_enveloppes|cout_total_alloue|run|demarrage|etalement|statut_budget|transverses_pct):/m)
    expect(analyser(texte)).toEqual({ ok: true, valeur: o })
  })

  it('initiative avec clés budget : écrites en snake_case, codes de transverses conservés, aller-retour sans perte', () => {
    const o = Objet.parse({
      ...EXEMPLES.initiative,
      sousEnveloppes: [{ libelle: null, montant: 415_000, nature: 'capex', source: 'interne' }, { libelle: 'Forfait', montant: 30_000, nature: 'opex', source: 'externe' }],
      coutTotalAlloue: 400_000,
      run: { annuel: 20_000, debut: 'demarrage', nature: 'licences' },
      demarrage: '2027-T2',
      etalement: { exercice: 'EXE-2027', build: 200_000 },
      statutBudget: 'qualifiee',
      transversesPct: { architecture: 4, securite_donnees: 2 },
    })
    const texte = serialiser(o)
    for (const cle of ['sous_enveloppes', 'cout_total_alloue', 'run', 'demarrage', 'etalement', 'statut_budget', 'transverses_pct']) expect(texte).toMatch(new RegExp(`^${cle}:`, 'm'))
    expect(texte).toContain('securite_donnees: 2')
    expect(analyser(texte)).toEqual({ ok: true, valeur: o })
  })

  it('initiative dont seules certaines clés budget sont vides : les vides sont omises', () => {
    const o = Objet.parse({ ...EXEMPLES.initiative, demarrage: '2027-T3' })
    const texte = serialiser(o)
    expect(texte).toMatch(/^demarrage: 2027-T3$/m)
    expect(texte).not.toMatch(/^(sous_enveloppes|cout_total_alloue|run|etalement|statut_budget|transverses_pct):/m)
    expect(analyser(texte)).toEqual({ ok: true, valeur: o })
  })

  it('sépare l\'en-tête et le corps, même vide', () => {
    const o = Objet.parse({ ...EXEMPLES.enjeu, corps: '' })
    const t = serialiser(o)
    expect(t.endsWith('---\n')).toBe(true)
    expect(analyser(t)).toEqual({ ok: true, valeur: o })
  })

  it('rejette un en-tête absent, non fermé ou hors schéma', () => {
    expect(analyser('pas de front matter').ok).toBe(false)
    expect(analyser('---\nid: ENJ-02\n').ok).toBe(false)
    expect(analyser('---\nid: ENJ-02\ntype: enjeu\n---\n').ok).toBe(false)
  })
})

describe('disque', () => {
  it('range chaque type dans son dossier, un fichier par ID', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    await depot.ecrire(gap(), 'a.durand')
    await depot.ecrire(enjeu(), 'a.durand')
    expect(await readdir(join(racine, 'gaps'))).toEqual(['G-03.md'])
    expect(await readdir(join(racine, 'enjeux'))).toEqual(['ENJ-02.md'])
  })

  it('écriture atomique : un rename en échec laisse l\'ancien fichier et aucun temporaire', async () => {
    const racine = await nouvelleRacine()
    const sain = new DepotFichiers(racine, new HorlogeFixe())
    await sain.ecrire(gap('Ancien'), 'a.durand')
    const casse = new DepotFichiers(racine, new HorlogeFixe(), {
      rename: async () => {
        throw new Error('panne')
      },
    })
    await expect(casse.ecrire(gap('Nouveau'), 'a.durand')).rejects.toThrow('panne')
    expect(await readFile(join(racine, 'gaps', 'G-03.md'), 'utf8')).toContain('Ancien')
    expect((await readdir(join(racine, 'gaps'))).filter((n) => n.endsWith('.tmp'))).toEqual([])
  })

  it('refuse les IDs hostiles', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    for (const id of ['../secret', 'G-03/../../x', '/etc/passwd', 'INI-1']) {
      const r = await depot.lire(id as ObjetId)
      expect(r).toEqual({ ok: false, erreur: { code: 'chemin_hors_racine', id } })
    }
  })

  it('refuse un lien symbolique', async () => {
    const racine = await nouvelleRacine()
    await mkdir(join(racine, 'gaps'))
    const cible = join(racine, 'ailleurs.md')
    await writeFile(cible, serialiser(gap()))
    await symlink(cible, join(racine, 'gaps', 'G-03.md'))
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    expect(await depot.lire(gap().id)).toEqual({ ok: false, erreur: { code: 'chemin_hors_racine', id: 'G-03' } })
  })

  it('n\'archive jamais le contenu d\'un lien symbolique, à l\'écriture comme à la suppression', async () => {
    const racine = await nouvelleRacine()
    await mkdir(join(racine, 'gaps'))
    const secret = join(racine, 'secret.txt')
    await writeFile(secret, 'contenu hors référentiel')
    await symlink(secret, join(racine, 'gaps', 'G-03.md'))
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    expect(await depot.supprimer(gap().id, 'a.durand')).toEqual({ ok: false, erreur: { code: 'chemin_hors_racine', id: 'G-03' } })
    await depot.ecrire(gap(), 'a.durand')
    expect(await readFile(secret, 'utf8')).toBe('contenu hors référentiel')
    expect(await depot.versions(gap().id)).toEqual([])
  })

  it('ignore un fichier invalide dans lister et le signale dans les anomalies', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    await depot.ecrire(gap(), 'a.durand')
    await writeFile(join(racine, 'gaps', 'G-04.md'), '---\nid: G-04\n---\n')
    expect((await depot.lister('gap')).map((o) => o.id)).toEqual(['G-03'])
    const { anomalies } = await depot.listerAvecAnomalies('gap')
    expect(anomalies).toHaveLength(1)
    expect(anomalies[0]).toMatchObject({ id: 'G-04' })
    const lu = await depot.lire('G-04' as ObjetId)
    expect(lu.ok).toBe(false)
  })

  it('nomme l\'historique <date>-<auteur>.md avec un auteur assaini', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe('2026-11-29T10:00:00.000Z'))
    await depot.ecrire(gap('A'), 'a.durand')
    await depot.ecrire(gap('B'), '../évil/x')
    expect((await readdir(join(racine, '_historique', 'G-03'))).filter((n) => n.endsWith('.md'))).toEqual(['2026-11-29T10-00-00.000Z-..__vil_x.md'])
  })

  it('suffixe ~2, ~3… les versions écrites au même instant par le même auteur', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe('2026-11-29T10:00:00.000Z'))
    await depot.ecrire(gap('A'), 'a.durand')
    await depot.ecrire(gap('B'), 'a.durand')
    await depot.ecrire(gap('C'), 'a.durand')
    await depot.ecrire(gap('D'), 'a.durand')
    const noms = (await readdir(join(racine, '_historique', 'G-03'))).filter((n) => n.endsWith('.md')).sort()
    expect(noms).toEqual(['2026-11-29T10-00-00.000Z-a.durand.md', '2026-11-29T10-00-00.000Z-a.durand~2.md', '2026-11-29T10-00-00.000Z-a.durand~3.md'])
  })

  it('range l\'objet supprimé dans _corbeille', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    await depot.ecrire(gap(), 'a.durand')
    await depot.supprimer(gap().id, 'a.durand')
    expect(await readdir(join(racine, '_corbeille', 'gaps'))).toEqual(['G-03.md'])
    expect(await readdir(join(racine, 'gaps'))).toEqual([])
  })
})

describe('modifications hors application', () => {
  const edite = (racine: string, o = gap()) => join(racine, 'gaps', `${o.id}.md`)

  it('marque la modification d\'un fichier et conserve la dernière version de l\'application', async () => {
    const racine = await nouvelleRacine()
    const horloge = new HorlogeFixe()
    const depot = new DepotFichiers(racine, horloge)
    await depot.ecrire(gap('Écrit par l\'outil'), 'a.durand')
    horloge.avancer()
    await writeFile(edite(racine), serialiser(gap('Édité à la main')))
    expect(await depot.enregistrerModificationExterne(gap().id)).toBe(true)
    expect(await depot.enregistrerModificationExterne(gap().id)).toBe(false)
    const versions = await depot.versions(gap().id)
    expect(versions.map((v) => v.horsApplication)).toEqual([false, true])
    expect(versions[0]).toMatchObject({ auteur: 'a.durand' })
    const [app, hors] = await Promise.all(versions.map((v) => depot.lireVersion(gap().id, v.ref)))
    expect(app?.ok && app.valeur.titre).toBe('Écrit par l\'outil')
    expect(hors?.ok && hors.valeur.titre).toBe('Édité à la main')
  })

  it('n\'ajoute pas de doublon quand l\'outil réécrit après une modification externe', async () => {
    const racine = await nouvelleRacine()
    const horloge = new HorlogeFixe()
    const depot = new DepotFichiers(racine, horloge)
    await depot.ecrire(gap('V1'), 'a.durand')
    horloge.avancer()
    await writeFile(edite(racine), serialiser(gap('V2 externe')))
    horloge.avancer()
    await depot.ecrire(gap('V3'), 'b.martin')
    const versions = await depot.versions(gap().id)
    expect(versions.map((v) => v.horsApplication)).toEqual([false, true])
    expect(versions).toHaveLength(2)
  })

  it('signale en hors application la modification détectée lors d\'une écriture', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    await depot.ecrire(gap('V1'), 'a.durand')
    await writeFile(edite(racine), serialiser(gap('V2 externe')))
    await depot.supprimer(gap().id, 'b.martin')
    expect((await depot.versions(gap().id)).some((v) => v.horsApplication)).toBe(true)
  })

  it('marque un fichier créé à la main', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    await mkdir(join(racine, 'gaps'))
    await writeFile(edite(racine), serialiser(gap()))
    expect(await depot.reconcilierTout()).toEqual(['G-03'])
    expect(await depot.reconcilierTout()).toEqual([])
    expect((await depot.versions(gap().id)).map((v) => v.horsApplication)).toEqual([true])
  })

  it('une écriture de l\'outil dont le rename échoue n\'est pas prise pour une modification externe', async () => {
    const racine = await nouvelleRacine()
    await new DepotFichiers(racine, new HorlogeFixe()).ecrire(gap('Ancien'), 'a.durand')
    const casse = new DepotFichiers(racine, new HorlogeFixe(), { rename: async () => { throw new Error('panne') } })
    await expect(casse.ecrire(gap('Nouveau'), 'a.durand')).rejects.toThrow('panne')
    expect(await casse.enregistrerModificationExterne(gap().id)).toBe(false)
  })
})

describe('concurrence et historique piégé', () => {
  it('des écritures et détections simultanées ne produisent aucun faux « hors application »', async () => {
    const racine = await nouvelleRacine()
    const horloge = new HorlogeFixe()
    const depot = new DepotFichiers(racine, horloge)
    await Promise.all(
      Array.from({ length: 20 }, (_, i) => [
        depot.ecrire(gap(`Titre ${i}`), 'a.durand'),
        depot.enregistrerModificationExterne(gap().id),
      ]).flat(),
    )
    expect((await depot.versions(gap().id)).filter((v) => v.horsApplication)).toEqual([])
    expect(await depot.reconcilierTout()).toEqual([])
  })

  it('refuse d\'écrire dans un historique qui est un lien symbolique', async () => {
    const racine = await nouvelleRacine()
    const dehors = await nouvelleRacine()
    await mkdir(join(racine, '_historique'))
    await symlink(dehors, join(racine, '_historique', 'G-03'))
    const depot = new DepotFichiers(racine, new HorlogeFixe())
    await expect(depot.ecrire(gap(), 'a.durand')).rejects.toThrow('lien symbolique')
    expect(await readdir(dehors)).toEqual([])
  })
})
