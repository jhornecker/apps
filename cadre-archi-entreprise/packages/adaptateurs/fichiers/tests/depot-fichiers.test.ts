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
    const e = Objet.parse({ ...EXEMPLES.exercice, debutMois: 4, portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000 }] })
    const texte = serialiser(e)
    const cles = [...texte.matchAll(/^([a-z_]+):/gm)].map((m) => m[1])
    expect(cles.indexOf('debut_mois')).toBeLessThan(cles.indexOf('frais_structure'))
    expect(cles.indexOf('frais_structure')).toBeLessThan(cles.indexOf('run_existant'))
    // UX-E34 : plus de TJ dans l'exercice ; la photo des TJM n'est écrite que lorsqu'elle existe.
    expect(cles).not.toContain('tj_interne')
    expect(cles).not.toContain('tjm_fige')
    expect(cles.indexOf('accompagnement_externe_pct')).toBeLessThan(cles.indexOf('plafond_montee_charge_pct'))
    // Les lignes de portefeuille ne portent plus de capacité (déduite des équipes) ; les fonctions transverses gardent la leur.
    expect(texte.slice(texte.indexOf('portefeuilles:'), texte.indexOf('transverses:'))).not.toContain('capacite_etp')
    expect(texte.indexOf('portefeuilles:')).toBeLessThan(texte.indexOf('transverses:'))
    expect(texte).not.toMatch(/debutMois|fraisStructure|tjInterne|tjmFige/)
    expect(analyser(texte)).toEqual({ ok: true, valeur: e })
  })

  it('exercice : la photo des TJM (`tjm_fige`) s\'écrit en snake_case, les codes gardés tels quels, aller-retour sans perte', () => {
    const photo = { global: { interne: 650, externe: null }, portefeuilles: { socle_technique: { interne: 640, externe: null } }, equipes: { offshore_parcours: { interne: null, externe: 520, portefeuille: 'socle_technique' } }, le: '2026-12-15T10:00:00.000Z', raison: 'cloture' }
    const e = Objet.parse({ ...EXEMPLES.exercice, tjmFige: photo })
    const texte = serialiser(e)
    expect(texte).toMatch(/^tjm_fige:/m)
    expect(texte).toContain('socle_technique:')
    expect(texte).toContain('offshore_parcours:')
    expect(texte).not.toMatch(/socleTechnique|offshoreParcours|tjmFige/)
    expect(analyser(texte)).toEqual({ ok: true, valeur: e })
  })

  it('lecture tolérante : `tj_interne` et `portefeuilles[].tj` d\'un fichier non migré deviennent une photo « conversion », les anciennes clés ne sont plus écrites', () => {
    const texte = serialiser(Objet.parse({ ...EXEMPLES.exercice, portefeuilles: [{ portefeuille: 'digital' }, { portefeuille: 'socle_technique' }] }))
      .replace('portefeuilles:', 'tj_interne: 650\nportefeuilles:')
      .replace('  - portefeuille: digital', '  - portefeuille: digital\n    tj: null')
      .replace('  - portefeuille: socle_technique', '  - portefeuille: socle_technique\n    tj: 600')
    expect(texte).toContain('tj_interne: 650')
    const lu = analyser(texte)
    expect(lu.ok).toBe(true)
    const exercice = lu.ok && lu.valeur.type === 'exercice' ? lu.valeur : null
    expect(exercice?.tjmFige).toEqual({ global: { interne: 650, externe: null }, portefeuilles: { socle_technique: { interne: 600, externe: null } }, equipes: {}, le: `${exercice?.modifieLe ?? ''}T00:00:00.000Z`, raison: 'conversion' })
    const reecrit = exercice === null ? '' : serialiser(exercice)
    expect(reecrit).not.toMatch(/^tj_interne|^\s+tj:/m)
    expect(reecrit).toMatch(/^tjm_fige:/m)
    expect(analyser(reecrit)).toEqual({ ok: true, valeur: exercice })
  })

  it('lecture tolérante : sans `tj_interne` ni `tj`, aucune photo ; une photo déjà posée est gardée', () => {
    const e = Objet.parse(EXEMPLES.exercice)
    const sans = analyser(serialiser(e))
    expect(sans.ok && sans.valeur.type === 'exercice' ? sans.valeur.tjmFige : 'ko').toBeNull()
    const figee = Objet.parse({ ...EXEMPLES.exercice, tjmFige: { global: { interne: 640, externe: null }, portefeuilles: {}, equipes: {}, le: '2026-12-01T00:00:00.000Z', raison: 'cloture' } })
    const avecAncienne = serialiser(figee).replace('tjm_fige:', 'tj_interne: 999\ntjm_fige:')
    const lu = analyser(avecAncienne)
    expect(lu).toEqual({ ok: true, valeur: figee })
  })

  it('exercice : `reprise` en snake_case (depuis, run_existant_reconduit, run_bascule), omise tant qu\'elle est nulle, aller-retour sans perte', () => {
    const sans = Objet.parse({ ...EXEMPLES.exercice })
    expect(serialiser(sans)).not.toMatch(/^reprise:/m)
    expect(analyser(serialiser(sans))).toEqual({ ok: true, valeur: sans })
    const e = Objet.parse({ ...EXEMPLES.exercice, reprise: { depuis: 'EXE-2026', runExistantReconduit: 2_600_000, runBascule: [{ initiative: 'INI-009', nature: 'hebergement', annuel: 120_000 }] } })
    const texte = serialiser(e)
    expect(texte).toMatch(/^reprise:/m)
    expect(texte).toContain('run_existant_reconduit: 2600000')
    expect(texte).toContain('run_bascule:')
    expect(texte).not.toMatch(/runExistantReconduit|runBascule/)
    expect(analyser(texte)).toEqual({ ok: true, valeur: e })
  })

  it('exercice (UX-E04-F11) : `campagnes` et `portefeuilles` d’une campagne omis tant qu’ils sont vides ; aller-retour sans perte', () => {
    const sans = Objet.parse({ ...EXEMPLES.exercice, portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000 }] })
    const texteSans = serialiser(sans)
    expect(texteSans).not.toMatch(/^campagnes:|cadence:/m)
    expect(analyser(texteSans)).toEqual({ ok: true, valeur: sans })
    const e = Objet.parse({
      ...EXEMPLES.exercice,
      portefeuilles: [{ portefeuille: 'data', enveloppe: 600_000 }, { portefeuille: 'digital', enveloppe: 900_000 }],
      campagnes: [{ periode: 'annuelle' }, { periode: 't1', portefeuilles: ['digital'], etat: 'cloturee' }],
    })
    const texte = serialiser(e)
    expect(texte).toMatch(/^campagnes:/m)
    expect(texte).not.toContain('cadence')
    expect(texte).toMatch(/- periode: annuelle\n {4}etat: en_cours/)
    expect(texte).toContain('etat: cloturee')
    expect(analyser(texte)).toEqual({ ok: true, valeur: e })
  })

  it('exercice (UX-E04-F21) : `ventilation` fausse et `enveloppe_lignes` vides omises, écrites en snake_case sinon, aller-retour sans perte', () => {
    const sans = Objet.parse({ ...EXEMPLES.exercice, portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000 }] })
    const texteSans = serialiser(sans)
    expect(texteSans).not.toMatch(/ventilation|enveloppe_lignes/)
    expect(analyser(texteSans)).toEqual({ ok: true, valeur: sans })
    const e = Objet.parse({
      ...EXEMPLES.exercice, ventilation: true, enveloppe: 700_000, enveloppeLignes: [{ libelle: 'Licences', nature: 'opex', montant: 200_000 }, { montant: 500_000 }],
      portefeuilles: [{ portefeuille: 'data', enveloppe: 600_000 }, { portefeuille: 'digital', enveloppe: 400_000, enveloppeLignes: [{ nature: 'capex', montant: 400_000 }] }],
    })
    const texte = serialiser(e)
    expect(texte).toMatch(/^ventilation: true$/m)
    expect(texte).toMatch(/^enveloppe_lignes:/m)
    expect(texte.match(/enveloppe_lignes:/g)).toHaveLength(2)
    expect(texte).not.toMatch(/enveloppeLignes/)
    expect(analyser(texte)).toEqual({ ok: true, valeur: e })
    // Un fichier modifié à la main dont les lignes ne somment pas l'enveloppe est refusé à la lecture.
    expect(analyser(texte.replace(/^enveloppe: 700000$/m, 'enveloppe: 1')).ok).toBe(false)
  })

  it('exercice (UX-E04-F15) : `cloture` d’une campagne omise tant qu’elle est nulle, écrite en snake_case sinon, relue identique', () => {
    const bilan = {
      base: 1_600_000, retenu: 1_750_000, ecart: 150_000, portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000, passe: 0, base: 1_000_000, retenu: 1_050_000, ecart: 50_000 }],
      disponible: 10_000_000, atterrissage: 10_400_000, ecartAtterrissage: 400_000, projection: 7_920_000,
    }
    const e = Objet.parse({
      ...EXEMPLES.exercice,
      portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000 }],
      campagnes: [
        { periode: 't1', portefeuilles: ['digital'], etat: 'cloturee', cloture: { le: '2027-03-28T16:00:00.000Z', par: 'a.martin', snapshot: 'CLI-2027-04', projection: 'CLI-2027-05', decision: 'DEC-031', seance: null, bilan } },
        { periode: 't2', portefeuilles: ['digital'] },
      ],
    })
    const texte = serialiser(e)
    expect(texte).toMatch(/^ {4}cloture:\n {6}le: 2027-03-28T16:00:00.000Z/m)
    expect(texte).toContain('ecart_atterrissage: 400000')
    expect(texte.match(/cloture:/g)).toHaveLength(1)
    expect(analyser(texte)).toEqual({ ok: true, valeur: e })
  })

  it('exercice (L9, F16 Q1) : une clé `cadence` écrite par le lot L7 est ignorée à la lecture, puis n’est plus écrite', () => {
    const e = Objet.parse({ ...EXEMPLES.exercice, portefeuilles: [{ portefeuille: 'digital', enveloppe: 900_000 }] })
    const ancien = serialiser(e).replace('enveloppe: 900000\n', 'enveloppe: 900000\n    cadence: trimestre\n')
    expect(ancien).toContain('cadence: trimestre')
    const lu = analyser(ancien)
    expect(lu).toEqual({ ok: true, valeur: e })
    expect(lu.ok && serialiser(lu.valeur)).not.toContain('cadence')
  })

  it('initiative (UX-E04-F12) : `campagne_retenue` omise tant qu’elle est nulle, écrite en snake_case sinon', () => {
    const o = Objet.parse({ ...EXEMPLES.initiative, statutBudget: 'qualifiee', campagneRetenue: 'EXE-2027-T1' })
    const texte = serialiser(o)
    expect(texte).toContain('campagne_retenue: EXE-2027-T1')
    expect(analyser(texte)).toEqual({ ok: true, valeur: o })
    expect(serialiser(Objet.parse(EXEMPLES.initiative))).not.toContain('campagne_retenue')
  })

  it('initiative (UX-E04-F14) : `reste_a_faire` omis tant qu’il est nul, écrit en snake_case sinon, relu identique', () => {
    const o = Objet.parse({
      ...EXEMPLES.initiative, statutBudget: 'engagee', campagneRetenue: 'EXE-2027-S1',
      resteAFaire: { exercice: 'EXE-2027', arrete: '2027-T2', passe: [{ trimestre: '2027-T1', montant: 400_000 }, { trimestre: '2027-T2', montant: 400_000 }], featuresLivreesPct: 40 },
    })
    const texte = serialiser(o)
    expect(texte).toMatch(/^reste_a_faire:\n {2}exercice: EXE-2027\n {2}arrete: 2027-T2\n {2}passe:\n {4}- trimestre: 2027-T1\n {6}montant: 400000/m)
    expect(texte).toContain('features_livrees_pct: 40')
    expect(texte.indexOf('campagne_retenue')).toBeLessThan(texte.indexOf('reste_a_faire'))
    expect(analyser(texte)).toEqual({ ok: true, valeur: o })
    expect(serialiser(Objet.parse(EXEMPLES.initiative))).not.toContain('reste_a_faire')
  })

  it('initiative sans clé budget : aucune clé budget écrite, relue identique', () => {
    const o = Objet.parse(EXEMPLES.initiative)
    const texte = serialiser(o)
    expect(texte).not.toMatch(/^(sous_enveloppes|cout_total_alloue|run|demarrage|etalement|statut_budget|transverses_pct|annotation_arbitrage|campagne_retenue|reste_a_faire):/m)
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
      annotationArbitrage: 'À revoir en comité',
    })
    const texte = serialiser(o)
    for (const cle of ['sous_enveloppes', 'cout_total_alloue', 'run', 'demarrage', 'etalement', 'statut_budget', 'transverses_pct', 'annotation_arbitrage']) expect(texte).toMatch(new RegExp(`^${cle}:`, 'm'))
    expect(texte).toContain('securite_donnees: 2')
    expect(analyser(texte)).toEqual({ ok: true, valeur: o })
  })

  it('initiative dont seules certaines clés budget sont vides : les vides sont omises', () => {
    const o = Objet.parse({ ...EXEMPLES.initiative, demarrage: '2027-T3' })
    const texte = serialiser(o)
    expect(texte).toMatch(/^demarrage: 2027-T3$/m)
    expect(texte).not.toMatch(/^(sous_enveloppes|cout_total_alloue|run|etalement|statut_budget|transverses_pct|annotation_arbitrage|campagne_retenue|reste_a_faire):/m)
    expect(analyser(texte)).toEqual({ ok: true, valeur: o })
  })

  it('décision : arbitrage_budgetaire nul omis du fichier ; renseigné, écrit en snake_case et relu à l\'identique (UX-E04-F04)', () => {
    const d = Objet.parse(EXEMPLES.decision)
    expect(serialiser(d)).not.toMatch(/arbitrage_budgetaire|arbitrageBudgetaire/)
    const arbitrage = {
      exercice: 'EXE-2027', snapshot: 'CLI-2027-03', depuis: 'CLI-2026-01',
      comparaison: {
        ecarts: [{ portee: 'portefeuille', portefeuille: 'data', champ: 'enveloppe', avant: 600_000, apres: 550_000 }],
        apresLaPhoto: [], sortiesDeLaCampagne: [], synthese: { enveloppesModifiees: 1, initiativesModifiees: 0, buildExerciceAvant: 100, buildExerciceApres: 100 },
      },
    }
    const b = Objet.parse({ ...EXEMPLES.decision, typeDecision: 'arbitrage_budgetaire', arbitrageBudgetaire: arbitrage })
    const texte = serialiser(b)
    expect(texte).toContain('arbitrage_budgetaire:')
    expect(texte).toContain('enveloppes_modifiees: 1')
    expect(texte).toContain('apres_la_photo: []')
    expect(texte).not.toMatch(/arbitrageBudgetaire|apresLaPhoto/)
    expect(analyser(texte)).toEqual({ ok: true, valeur: b })
    const cles = [...texte.matchAll(/^([a-z_]+):/gm)].map((m) => m[1])
    expect(cles.indexOf('arbitrage')).toBeLessThan(cles.indexOf('arbitrage_budgetaire'))
    // UX-E04-F15 : `campagne` et `ecart_atterrissage` omis tant qu'ils sont nuls (une décision d'avant reste identique), écrits sinon.
    expect(texte).not.toMatch(/^ {2}(campagne|ecart_atterrissage):/m)
    const c = Objet.parse({ ...EXEMPLES.decision, typeDecision: 'arbitrage_budgetaire', arbitrageBudgetaire: { ...arbitrage, campagne: 'EXE-2027-T1', ecartAtterrissage: -20_000 } })
    const texteC = serialiser(c)
    expect(texteC).toMatch(/^ {2}campagne: EXE-2027-T1\n {2}ecart_atterrissage: -20000/m)
    expect(analyser(texteC)).toEqual({ ok: true, valeur: c })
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

describe('notes d\'historique (UX-E04-F03) : compagnons .note.yaml', () => {
  const NOTE = { action: 'reduireCoutTotal', motif: 'Lot 3 décalé en 2028', snapshot: null, canal: null, saisie: null, source: null } as const
  const dossierHistorique = (racine: string) => join(racine, '_historique', 'G-03')

  it('écrit le compagnon à côté de la version archivée (snake_case, vides omis) et le relit par versions', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe('2026-11-29T10:00:00.000Z'))
    await depot.ecrire(gap('A'), 'a.durand')
    await depot.ecrire(gap('B'), 'b.martin', NOTE)
    const noms = (await readdir(dossierHistorique(racine))).filter((n) => !n.startsWith('_')).sort()
    expect(noms).toEqual(['2026-11-29T10-00-00.000Z-b.martin.md', '2026-11-29T10-00-00.000Z-b.martin.note.yaml'])
    expect(await readFile(join(dossierHistorique(racine), '2026-11-29T10-00-00.000Z-b.martin.note.yaml'), 'utf8')).toBe('action: reduireCoutTotal\nmotif: Lot 3 décalé en 2028\n')
    const versions = await depot.versions(gap().id)
    expect(versions).toHaveLength(1)
    expect(versions[0]).toMatchObject({ auteur: 'b.martin', note: { action: 'reduireCoutTotal', motif: 'Lot 3 décalé en 2028', snapshot: null, canal: null, saisie: null } })
  })

  it('la source d\'une saisie de l\'assistant (UX-E13-L3) : écrite puis relue à l\'identique, nom omis s\'il est nul, clé absente sans source', async () => {
    const racine = await nouvelleRacine()
    const horloge = new HorlogeFixe('2026-11-29T10:00:00.000Z')
    const depot = new DepotFichiers(racine, horloge)
    const saisie = 'CNV-0123456789ab.PRO-4' as never
    await depot.ecrire(gap('A'), 'a.durand')
    horloge.avancer()
    await depot.ecrire(gap('B'), 'a.durand', { ...NOTE, canal: 'assistant', saisie, source: { genre: 'document', nom: 'CR comité.docx' } })
    horloge.avancer()
    await depot.ecrire(gap('C'), 'a.durand', { ...NOTE, canal: 'assistant', saisie, source: { genre: 'qualification', nom: null } })
    horloge.avancer()
    await depot.ecrire(gap('D'), 'a.durand', { ...NOTE, canal: 'assistant', saisie })
    const dossier = dossierHistorique(racine)
    const fichiers = (await readdir(dossier)).filter((n) => n.endsWith('.note.yaml')).sort()
    const contenus = await Promise.all(fichiers.map((f) => readFile(join(dossier, f), 'utf8')))
    expect(contenus[0]).toContain('source:\n  genre: document\n  nom: CR comité.docx\n')
    expect(contenus[1]).toContain('source:\n  genre: qualification\n')
    expect(contenus[1]).not.toContain('nom')
    expect(contenus[2]).not.toContain('source')
    expect((await depot.versions(gap().id)).map((v) => v.note?.source ?? null)).toEqual([
      { genre: 'document', nom: 'CR comité.docx' }, { genre: 'qualification', nom: null }, null,
    ])
  })

  it('snapshot restauré en YAML ; une écriture sans note n\'écrit aucun compagnon', async () => {
    const racine = await nouvelleRacine()
    const horloge = new HorlogeFixe('2026-11-29T10:00:00.000Z')
    const depot = new DepotFichiers(racine, horloge)
    await depot.ecrire(gap('A'), 'a.durand')
    horloge.avancer()
    await depot.ecrire(gap('B'), 'a.durand', { action: 'restaurerSnapshot', motif: null, snapshot: 'CLI-2027-03' as never, canal: null, saisie: null, source: null })
    horloge.avancer()
    await depot.ecrire(gap('C'), 'c.roux')
    const noms = (await readdir(dossierHistorique(racine))).filter((n) => n.endsWith('.note.yaml'))
    expect(noms).toHaveLength(1)
    expect(await readFile(join(dossierHistorique(racine), noms[0] ?? ''), 'utf8')).toBe('action: restaurerSnapshot\nsnapshot: CLI-2027-03\n')
    expect((await depot.versions(gap().id)).map((v) => v.note?.action ?? null)).toEqual(['restaurerSnapshot', null])
  })

  it('compagnon invalide, illisible ou lien symbolique : note nulle, jamais d\'erreur ; il n\'apparaît pas comme version', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe('2026-11-29T10:00:00.000Z'))
    await depot.ecrire(gap('A'), 'a.durand')
    await depot.ecrire(gap('B'), 'a.durand', NOTE)
    const note = join(dossierHistorique(racine), '2026-11-29T10-00-00.000Z-a.durand.note.yaml')
    await writeFile(note, 'action: "pas valide !"\nautre: 1\n')
    expect((await depot.versions(gap().id))[0]?.note).toBeNull()
    await writeFile(note, ':\n  - [\n')
    expect((await depot.versions(gap().id))[0]?.note).toBeNull()
    await rm(note)
    const ailleurs = join(racine, 'ailleurs.yaml')
    await writeFile(ailleurs, 'action: reduireCoutTotal\n')
    await symlink(ailleurs, note)
    const versions = await depot.versions(gap().id)
    expect(versions).toHaveLength(1)
    expect(versions[0]?.note).toBeNull()
  })

  it('doublon de contenu : ni archive ni note ; la création ignore la note', async () => {
    const racine = await nouvelleRacine()
    const horloge = new HorlogeFixe('2026-11-29T10:00:00.000Z')
    const depot = new DepotFichiers(racine, horloge)
    await depot.ecrire(gap('A'), 'a.durand', NOTE)
    expect((await readdir(dossierHistorique(racine)).catch(() => [])).filter((n) => !n.startsWith('_'))).toEqual([])
    for (const note of [undefined, undefined, NOTE]) {
      horloge.avancer()
      await depot.ecrire(gap('B'), 'a.durand', note)
    }
    expect((await readdir(dossierHistorique(racine))).filter((n) => n.endsWith('.note.yaml'))).toEqual([])
    expect((await depot.versions(gap().id)).map((v) => v.note)).toEqual([null, null])
  })

  it('une version hors application n\'a jamais de note', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe('2026-11-29T10:00:00.000Z'))
    await depot.ecrire(gap('A'), 'a.durand')
    await writeFile(join(racine, 'gaps', 'G-03.md'), serialiser(gap('Modifié à la main')))
    await depot.enregistrerModificationExterne(gap().id)
    await depot.ecrire(gap('B'), 'a.durand', NOTE)
    const versions = await depot.versions(gap().id)
    expect(versions.some((v) => v.horsApplication)).toBe(true)
    expect(versions.filter((v) => v.horsApplication).every((v) => v.note === null)).toBe(true)
  })

  it('un compagnon posé en lien symbolique avant l\'écriture n\'est ni suivi ni remplacé', async () => {
    const racine = await nouvelleRacine()
    const depot = new DepotFichiers(racine, new HorlogeFixe('2026-11-29T10:00:00.000Z'))
    await depot.ecrire(gap('A'), 'a.durand')
    const dehors = join(racine, 'dehors.yaml')
    await writeFile(dehors, 'intact\n')
    await mkdir(dossierHistorique(racine), { recursive: true })
    await symlink(dehors, join(dossierHistorique(racine), '2026-11-29T10-00-00.000Z-a.durand.note.yaml'))
    await depot.ecrire(gap('B'), 'a.durand', NOTE)
    expect(await readFile(dehors, 'utf8')).toBe('intact\n')
    expect((await depot.versions(gap().id))[0]?.note).toBeNull()
  })
})
