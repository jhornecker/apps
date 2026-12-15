import { mkdtemp, mkdir, readdir, readFile, rm, unlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { HorlogeFixe, IndexMemoire, ParametragePortefeuillesMemoire, type EcrivainTjm, type LecteurParametragePortefeuilles } from '@cadre/application'
import { DepotFichiers, ParametragePortefeuillesFichiers, analyser, serialiser } from '../src/index.ts'

const nettoyages: Array<() => Promise<void>> = []
afterEach(async () => {
  await Promise.all(nettoyages.splice(0).map((f) => f()))
})

const VALIDE = `origines: [metier, technique]
unite_planification: trimestre
horizon_mois: 24
portefeuilles:
  - code: digital
    libelle: Digital
    proprietaire: Directeur digital
    instance: INS-01
    plafond_p1: 5
`

const racine = async (contenu?: string): Promise<string> => {
  const r = await mkdtemp(join(tmpdir(), 'cadre-pf-'))
  nettoyages.push(() => rm(r, { recursive: true, force: true }))
  if (contenu !== undefined) {
    await mkdir(join(r, 'parametrage'), { recursive: true })
    await writeFile(join(r, 'parametrage', 'portefeuilles.yaml'), contenu)
  }
  return r
}

const attendreQue = async (condition: () => Promise<boolean>, delaiMs = 3000): Promise<void> => {
  const debut = performance.now()
  while (performance.now() - debut < delaiMs) {
    if (await condition()) return
    await new Promise((r) => setTimeout(r, 25))
  }
  throw new Error('délai dépassé')
}

describe('ParametragePortefeuillesFichiers', () => {
  it('lit portefeuilles et origines, clés en snake_case converties', async () => {
    const p = new ParametragePortefeuillesFichiers(await racine(VALIDE))
    const etat = await p.lire()
    expect(etat).toMatchObject({ erreur: null, source: 'fichier' })
    expect(etat.parametrage.origines).toEqual(['metier', 'technique'])
    expect(etat.parametrage.portefeuilles).toMatchObject([{ code: 'digital', libelle: 'Digital', proprietaire: 'Directeur digital', instance: 'INS-01', plafondP1: 5, enveloppeSquads: null, gabarits: [], accompagnementPct: null }])
  })

  it('sans fichier : défaut (cinq origines, aucun portefeuille), sans erreur', async () => {
    const p = new ParametragePortefeuillesFichiers(await racine())
    expect(await p.lire()).toMatchObject({ erreur: null, source: 'defaut', parametrage: { portefeuilles: [], origines: expect.arrayContaining(['metier', 'reglementaire']) } })
  })

  it('un fichier vide donne le défaut ; les clés de l\'extension Capacité sont lues (L5-E01)', async () => {
    expect(await new ParametragePortefeuillesFichiers(await racine('# rien\n')).lire()).toMatchObject({ erreur: null, source: 'fichier', parametrage: { portefeuilles: [] } })
    const capacite = `parametres_caf:
  dev_nominal: 3
  dev_max: 5
  engagement_min_mois: 12
  seuil_occupation_nouvelle_squad: 0.7
  jours_productifs_trimestre: 55
  focalisation: 0.8
  tailles_jh: { XS: 20, S: 60, M: 150, L: 400, XL: 1000 }
equipes_transverses:
  - { code: archi, capacite_j_trimestre: 110, mode: pourcentage, valeurs: { simple: 10, moyenne: 15, complexe: 20 } }
  - { code: secu, capacite_j_trimestre: 55, mode: forfait, avant_projet: { simple: 3, moyenne: 8, complexe: 15 }, construction: { simple: 2, moyenne: 5, complexe: 10 } }
portes:
  A: { libelle: Opportunité }
portefeuilles:
  - code: digital
    libelle: Digital
    enveloppe_squads: 3
    accompagnement_pct: 20
    gabarits:
      - { code: squad_digital, nominal: { lead: 1, dev: 3, qa: 1 }, cout_annuel: 900000, cout_extension_personne_an: 110000, parametres: { dev_max: 4 } }
`
    const etat = await new ParametragePortefeuillesFichiers(await racine(capacite)).lire()
    expect(etat.erreur).toBeNull()
    expect(etat.parametrage.parametresCaf).toMatchObject({ devNominal: 3, devMax: 5, taillesJh: { XL: 1000 } })
    expect(etat.parametrage.equipesTransverses).toMatchObject([{ code: 'archi', capaciteJTrimestre: 110, mode: 'pourcentage' }, { code: 'secu', mode: 'forfait', avantProjet: { complexe: 15 } }])
    expect(etat.parametrage.portefeuilles[0]).toMatchObject({ enveloppeSquads: 3, accompagnementPct: 20, gabarits: [{ code: 'squad_digital', nominal: { lead: 1, dev: 3, qa: 1 }, coutAnnuel: 900000, coutExtensionPersonneAn: 110000, parametres: { devMax: 4 } }] })
  })

  it('un paramètre de dimensionnement invalide garde le dernier paramétrage valide et décrit l\'erreur', async () => {
    const p = new ParametragePortefeuillesFichiers(await racine('parametres_caf: { dev_nominal: 4, dev_max: 3 }\n'))
    const etat = await p.lire()
    expect(etat.erreur).toMatch(/dev_max_inferieur_au_nominal/)
    expect(etat.parametrage.parametresCaf.devMax).toBe(5)
  })

  it('un YAML cassé ou un schéma invalide : défaut sans fichier précédent, erreur décrite sans le contenu', async () => {
    const casse = await new ParametragePortefeuillesFichiers(await racine('origines: [a\n  : :\n')).lire()
    expect(casse).toMatchObject({ source: 'defaut' })
    expect(casse.erreur).toMatch(/^yaml_invalide/)
    const invalide = await new ParametragePortefeuillesFichiers(await racine('portefeuilles:\n  - code: Digital\n    libelle: secret-interne\n')).lire()
    expect(invalide.erreur).toMatch(/^portefeuilles\.0\.code/)
    expect(invalide.erreur).not.toContain('secret-interne')
    const doublon = await new ParametragePortefeuillesFichiers(await racine('portefeuilles:\n  - { code: a, libelle: A }\n  - { code: a, libelle: B }\n')).lire()
    expect(doublon.erreur).toMatch(/code_en_double/)
  })

  it('lit les adhérences : seuil, poids par signal (codes inchangés), poids sans recouvrement ; défauts sinon ; doublon refusé', async () => {
    const lu = await new ParametragePortefeuillesFichiers(await racine('adherences:\n  seuil: 6\n  poids_sans_recouvrement: 1\n  poids:\n    - { signal: meme_application, poids: 7 }\n')).lire()
    expect(lu.erreur).toBeNull()
    expect(lu.parametrage.adherences).toEqual({ seuil: 6, poidsSansRecouvrement: 1, poids: [{ signal: 'meme_application', poids: 7 }] })
    expect((await new ParametragePortefeuillesFichiers(await racine('portefeuilles: []\n')).lire()).parametrage.adherences).toEqual({ seuil: 4, poidsSansRecouvrement: 2, poids: [] })
    const doublon = await new ParametragePortefeuillesFichiers(await racine('adherences:\n  poids:\n    - { signal: meme_gap, poids: 1 }\n    - { signal: meme_gap, poids: 2 }\n')).lire()
    expect(doublon.erreur).toMatch(/signal_en_double/)
  })

  it('refuse un fichier trop gros sans le lire', async () => {
    const p = new ParametragePortefeuillesFichiers(await racine(`# ${'x'.repeat(300 * 1024)}\n`))
    expect((await p.lire()).erreur).toBe('fichier_trop_gros')
  })

  it('relit le fichier à chaque lecture tant que le watcher n\'est pas démarré', async () => {
    const r = await racine(VALIDE)
    const p = new ParametragePortefeuillesFichiers(r)
    expect((await p.lire()).parametrage.portefeuilles).toHaveLength(1)
    await writeFile(join(r, 'parametrage', 'portefeuilles.yaml'), 'portefeuilles: []\n')
    expect((await p.lire()).parametrage.portefeuilles).toHaveLength(0)
  })

  it('recharge à chaud (watcher) ; un fichier devenu invalide garde le dernier valide ; sa suppression rend le défaut', async () => {
    const r = await racine(VALIDE)
    const p = new ParametragePortefeuillesFichiers(r, { stabiliteMs: 50 })
    await p.demarrer()
    nettoyages.push(() => p.arreter())
    expect((await p.lire()).parametrage.portefeuilles.map((x) => x.code)).toEqual(['digital'])

    const chemin = join(r, 'parametrage', 'portefeuilles.yaml')
    await writeFile(chemin, 'portefeuilles:\n  - { code: finance, libelle: Finance }\n')
    await attendreQue(async () => (await p.lire()).parametrage.portefeuilles[0]?.code === 'finance')

    await writeFile(chemin, 'portefeuilles: [ {{ cassé\n')
    await attendreQue(async () => (await p.lire()).erreur !== null)
    expect((await p.lire()).parametrage.portefeuilles.map((x) => x.code)).toEqual(['finance'])

    await writeFile(chemin, VALIDE)
    await attendreQue(async () => (await p.lire()).erreur === null && (await p.lire()).parametrage.portefeuilles[0]?.code === 'digital')

    await unlink(chemin)
    await attendreQue(async () => (await p.lire()).source === 'defaut')
    expect((await p.lire()).parametrage.portefeuilles).toEqual([])
  })

  it('démarre même si le dossier parametrage n\'existe pas encore, et voit le fichier créé ensuite', async () => {
    const r = await racine()
    const p = new ParametragePortefeuillesFichiers(r, { stabiliteMs: 50 })
    await p.demarrer()
    nettoyages.push(() => p.arreter())
    await writeFile(join(r, 'parametrage', 'portefeuilles.yaml'), VALIDE)
    await attendreQue(async () => (await p.lire()).source === 'fichier')
    expect((await p.lire()).parametrage.portefeuilles.map((x) => x.code)).toEqual(['digital'])
  })
})

describe('lecture tolérante des initiatives d\'avant le lot 4', () => {
  const entete = (extra: string): string => `---
id: INI-001
type: initiative
statut: brouillon
categorie: evolution
titre: Portail
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
${extra}---
Corps
`

  it('lit un fichier sans les nouveaux champs avec leurs défauts', () => {
    const r = analyser(entete(''))
    expect(r.ok && r.valeur).toMatchObject({ portefeuille: null, origine: null, dateSouhaitee: null, lots: [], compteurLots: 0 })
  })

  it('lit roadmaps (liste ou texte) : la première valeur valide donne l\'origine, le portefeuille reste à saisir', () => {
    const liste = analyser(entete('roadmaps: [metier, archi]\n'))
    expect(liste.ok && liste.valeur).toMatchObject({ origine: 'metier', portefeuille: null })
    expect(liste.ok && Object.keys(liste.valeur)).not.toContain('roadmaps')
    const texte = analyser(entete('roadmaps: Technique\n'))
    expect(texte.ok && texte.valeur).toMatchObject({ origine: 'technique' })
    const vide = analyser(entete('roadmaps: []\n'))
    expect(vide.ok && vide.valeur).toMatchObject({ origine: null })
  })

  it('l\'origine explicite l\'emporte sur roadmaps ; roadmaps n\'est jamais réécrit', () => {
    const r = analyser(entete('roadmaps: [metier]\norigine: technique\n'))
    expect(r.ok && r.valeur).toMatchObject({ origine: 'technique' })
    expect(serialiser(r.ok ? r.valeur : (null as never))).not.toContain('roadmaps')
  })

  it('aller-retour d\'une initiative avec portefeuille, origine, date souhaitée et lots', async () => {
    const racineDepot = await racine()
    const depot = new DepotFichiers(racineDepot, new HorlogeFixe())
    const index = new IndexMemoire()
    const { initiativeAvecLots } = await import('@cadre/application/contrats')
    const objet = initiativeAvecLots()
    const texte = serialiser(objet)
    expect(texte).toContain('portefeuille: digital')
    expect(texte).toContain('date_souhaitee: 2027-T3')
    expect(texte).toContain('compteur_lots: 2')
    expect(texte).toContain('id: INI-009-L1')
    const relu = analyser(texte)
    expect(relu.ok && relu.valeur).toEqual(objet)
    await depot.ecrire(objet, 'a.durand')
    await index.indexer(objet)
    expect(await depot.lire(objet.id)).toEqual({ ok: true, valeur: objet })
  })
})

describe('ajout d\'un portefeuille', () => {
  it('écrit dans le fichier en gardant les autres clés, sans fichier préalable', async () => {
    const r = await racine()
    const pf = new ParametragePortefeuillesFichiers(r)
    expect(await pf.ajouter({ code: 'finance', libelle: 'Finance', proprietaire: null, instance: null, plafondP1: 3 })).toBe(true)
    const etat = await pf.lire()
    expect(etat.erreur).toBeNull()
    expect(etat.parametrage.portefeuilles.map((x) => [x.code, x.plafondP1])).toEqual([['finance', 3]])
  })

  it('conserve le contenu existant et refuse un code en double', async () => {
    const r = await racine(`${VALIDE}parametres_caf:\n  dev_nominal: 5\n`)
    const pf = new ParametragePortefeuillesFichiers(r)
    expect(await pf.ajouter({ code: 'rh', libelle: 'RH', proprietaire: 'Dir. RH', instance: null, plafondP1: null })).toBe(true)
    expect(await pf.ajouter({ code: 'rh', libelle: 'Autre', proprietaire: null, instance: null, plafondP1: null })).toBe(false)
    const { readFile } = await import('node:fs/promises')
    const texte = await readFile(join(r, 'parametrage', 'portefeuilles.yaml'), 'utf8')
    expect(texte).toContain('parametres_caf')
    expect((await pf.lire()).parametrage.portefeuilles.map((x) => x.code)).toEqual(['digital', 'rh'])
  })
})

describe('remplacement d\'un portefeuille', () => {
  it('remplace l\'entrée visée sans toucher le reste du fichier, retire les champs devenus vides, refuse un code inconnu', async () => {
    const r = await racine('portefeuilles:\n  - { code: a, libelle: A, proprietaire: Dir, plafond_p1: 3, enveloppe_squads: 2 }\n  - { code: b, libelle: B }\nparametres_caf:\n  dev_nominal: 5\n')
    const pf = new ParametragePortefeuillesFichiers(r)
    expect(await pf.remplacer({ code: 'a', libelle: 'A2', proprietaire: null, instance: 'INS-01', plafondP1: 4 })).toBe(true)
    expect(await pf.remplacer({ code: 'zzz', libelle: 'Z', proprietaire: null, instance: null, plafondP1: null })).toBe(false)
    const { readFile, readdir } = await import('node:fs/promises')
    const texte = await readFile(join(r, 'parametrage', 'portefeuilles.yaml'), 'utf8')
    expect(texte).toContain('parametres_caf')
    expect(texte).toContain('enveloppe_squads')
    expect(texte).not.toContain('Dir')
    expect((await pf.lire()).parametrage.portefeuilles.map((x) => [x.code, x.libelle, x.proprietaire, x.instance, x.plafondP1])).toEqual([['a', 'A2', null, 'INS-01', 4], ['b', 'B', null, null, null]])
    expect((await readdir(join(r, 'parametrage'))).filter((f) => f.endsWith('.tmp'))).toEqual([])
  })

  it('sans fichier : code inconnu, rien n\'est créé', async () => {
    const pf = new ParametragePortefeuillesFichiers(await racine())
    expect(await pf.remplacer({ code: 'a', libelle: 'A', proprietaire: null, instance: null, plafondP1: null })).toBe(false)
  })
})

describe('équipes du paramétrage', () => {
  it('ajoute une équipe sans fichier préalable, refuse un code en double', async () => {
    const r = await racine()
    const pf = new ParametragePortefeuillesFichiers(r)
    expect(await pf.ajouterEquipe({ code: 'eq_a', libelle: 'Équipe A', portefeuille: null, personnes: 4, active: true })).toBe(true)
    expect(await pf.ajouterEquipe({ code: 'eq_a', libelle: 'Autre', portefeuille: null, personnes: 1, active: true })).toBe(false)
    const etat = await pf.lire()
    expect(etat.erreur).toBeNull()
    expect(etat.parametrage.equipes).toEqual([{ code: 'eq_a', libelle: 'Équipe A', portefeuille: null, personnes: 4, active: true, tjmInterne: null, tjmExterne: null }])
  })

  it('conserve le reste du fichier (portefeuilles, extension Capacité, équipes existantes)', async () => {
    const r = await racine(`${VALIDE}parametres_caf:\n  dev_nominal: 5\nequipes:\n  - { code: eq_a, libelle: A, portefeuille: digital, personnes: 3 }\n`)
    const pf = new ParametragePortefeuillesFichiers(r)
    expect(await pf.ajouterEquipe({ code: 'eq_b', libelle: 'B', portefeuille: 'digital', personnes: 2, active: false })).toBe(true)
    const { readFile } = await import('node:fs/promises')
    const texte = await readFile(join(r, 'parametrage', 'portefeuilles.yaml'), 'utf8')
    expect(texte).toContain('parametres_caf')
    expect(texte).toContain('INS-01')
    const p = (await pf.lire()).parametrage
    expect(p.portefeuilles.map((x) => x.code)).toEqual(['digital'])
    expect(p.equipes.map((x) => [x.code, x.personnes, x.active])).toEqual([['eq_a', 3, true], ['eq_b', 2, false]])
  })

  it('remplace l\'équipe visée sans toucher le reste, retire le portefeuille devenu nul, refuse un code inconnu', async () => {
    const r = await racine(`${VALIDE}equipes:\n  - { code: eq_a, libelle: A, portefeuille: digital, personnes: 3 }\n  - { code: eq_b, libelle: B, personnes: 1 }\n`)
    const pf = new ParametragePortefeuillesFichiers(r)
    expect(await pf.remplacerEquipe({ code: 'eq_a', libelle: 'A2', portefeuille: null, personnes: 6, active: false })).toBe(true)
    expect(await pf.remplacerEquipe({ code: 'zzz', libelle: 'Z', portefeuille: null, personnes: 0, active: true })).toBe(false)
    const { readdir } = await import('node:fs/promises')
    const p = (await pf.lire()).parametrage
    expect(p.equipes.map((x) => [x.code, x.libelle, x.portefeuille, x.personnes, x.active])).toEqual([['eq_a', 'A2', null, 6, false], ['eq_b', 'B', null, 1, true]])
    expect((await readdir(join(r, 'parametrage'))).filter((f) => f.endsWith('.tmp'))).toEqual([])
  })

  it('sans fichier ou sans section : remplacement impossible, rien n\'est créé', async () => {
    const vide = await racine()
    const pf = new ParametragePortefeuillesFichiers(vide)
    expect(await pf.remplacerEquipe({ code: 'a', libelle: 'A', portefeuille: null, personnes: 0, active: true })).toBe(false)
    const { readdir } = await import('node:fs/promises')
    await expect(readdir(join(vide, 'parametrage'))).rejects.toThrow()
    expect(await new ParametragePortefeuillesFichiers(await racine(VALIDE)).remplacerEquipe({ code: 'a', libelle: 'A', portefeuille: null, personnes: 0, active: true })).toBe(false)
  })

  it('un fichier invalide n\'est jamais écrasé ; une équipe invalide est refusée', async () => {
    const cassé = await racine('portefeuilles: [\n')
    await expect(new ParametragePortefeuillesFichiers(cassé).ajouterEquipe({ code: 'a', libelle: 'A', portefeuille: null, personnes: 1, active: true })).rejects.toThrow('yaml_invalide')
    const r = await racine(VALIDE)
    await expect(new ParametragePortefeuillesFichiers(r).ajouterEquipe({ code: 'Code Invalide!', libelle: 'A', portefeuille: null, personnes: 1, active: true })).rejects.toThrow('parametrage_invalide')
  })

  it('les écritures concurrentes sont sérialisées : aucune équipe perdue', async () => {
    const pf = new ParametragePortefeuillesFichiers(await racine(VALIDE))
    await Promise.all(['a', 'b', 'c', 'd'].map((c) => pf.ajouterEquipe({ code: `eq_${c}`, libelle: c, portefeuille: null, personnes: 1, active: true })))
    expect((await pf.lire()).parametrage.equipes.map((x) => x.code).sort()).toEqual(['eq_a', 'eq_b', 'eq_c', 'eq_d'])
  })

  it('écrit l\'enveloppe de coût et la période (snake_case), les retire du fichier quand elles sont effacées', async () => {
    const r = await racine(`${VALIDE}equipes:\n  - { code: eq_a, libelle: A, portefeuille: digital, personnes: 3 }\n`)
    const pf = new ParametragePortefeuillesFichiers(r)
    expect(await pf.remplacerEquipe({ code: 'eq_a', libelle: 'A', portefeuille: 'digital', personnes: 3, internes: 2, coutInternes: 180_000, externes: 1, coutExternes: 120_000, debut: '2027-T1', fin: '2027-T4', active: true })).toBe(true)
    const { readFile } = await import('node:fs/promises')
    const texte = await readFile(join(r, 'parametrage', 'portefeuilles.yaml'), 'utf8')
    expect(texte).toContain('cout_internes: 180000')
    expect(texte).toContain('debut: 2027-T1')
    expect((await pf.lire()).parametrage.equipes[0]).toMatchObject({ internes: 2, coutInternes: 180_000, externes: 1, coutExternes: 120_000, debut: '2027-T1', fin: '2027-T4' })
    expect(await pf.remplacerEquipe({ code: 'eq_a', libelle: 'A', portefeuille: 'digital', personnes: 3, active: true })).toBe(true)
    const apres = (await pf.lire()).parametrage.equipes[0]
    expect(apres).not.toHaveProperty('coutInternes')
    expect(apres).not.toHaveProperty('debut')
    expect(await pf.ajouterEquipe({ code: 'eq_b', libelle: 'B', portefeuille: null, personnes: 1, coutInternes: 40_000, active: true })).toBe(true)
    expect((await pf.lire()).parametrage.equipes[1]).toMatchObject({ coutInternes: 40_000 })
  })
})

// UX-E34 : TJM global, de portefeuille et d'équipe (LLD tjm-parametrage § 3 et 6). Même suite pour l'adaptateur fichiers et l'adaptateur mémoire.
const AVEC_TJM = `# Commentaire gardé
origines: [metier]
portefeuilles:
  - { code: digital, libelle: Digital }
  - { code: socle_technique, libelle: Socle }
equipes:
  - { code: offshore_parcours, libelle: Offshore, portefeuille: digital, personnes: 3 }
`
const nonNul = <T>(v: T | null | undefined): T => {
  if (v === null || v === undefined) throw new Error('attendu')
  return v
}

type Banc = { readonly ecrivain: EcrivainTjm; readonly lecteur: LecteurParametragePortefeuilles }
const SUITES: [string, () => Promise<Banc>][] = [
  ['fichiers', async () => { const p = new ParametragePortefeuillesFichiers(await racine(AVEC_TJM)); return { ecrivain: p, lecteur: p } }],
  ['mémoire', async () => { const p = new ParametragePortefeuillesMemoire({ origines: ['metier'], portefeuilles: [{ code: 'digital', libelle: 'Digital' }, { code: 'socle_technique', libelle: 'Socle' }], equipes: [{ code: 'offshore_parcours', libelle: 'Offshore', portefeuille: 'digital', personnes: 3 }] }); return { ecrivain: p, lecteur: p } }],
]

describe.each(SUITES)('EcrivainTjm (%s)', (_nom, creer) => {
  it('écrit le global, les surcharges de portefeuille et d\'équipe, et les relit', async () => {
    const { ecrivain, lecteur } = await creer()
    expect((await lecteur.lire()).parametrage.tjm).toEqual({ interne: 700, externe: null })
    await ecrivain.definirTjmGlobal({ interne: 600, externe: 780 })
    expect(await ecrivain.definirTjmPortefeuille('socle_technique', { interne: 650, externe: null })).toEqual({ interne: 650, externe: null })
    expect(await ecrivain.definirTjmEquipe('offshore_parcours', { interne: null, externe: 520 })).toEqual({ interne: null, externe: 520 })
    const { parametrage } = await lecteur.lire()
    expect(parametrage.tjm).toEqual({ interne: 600, externe: 780 })
    expect(parametrage.portefeuilles.map((p) => [p.code, p.tjmInterne, p.tjmExterne])).toEqual([['digital', null, null], ['socle_technique', 650, null]])
    expect(parametrage.equipes.map((e) => [e.code, e.tjmInterne, e.tjmExterne])).toEqual([['offshore_parcours', null, 520]])
  })

  it('une valeur nulle retire la surcharge (hérite) ; un code inconnu rend null sans rien écrire', async () => {
    const { ecrivain, lecteur } = await creer()
    await ecrivain.definirTjmPortefeuille('digital', { interne: 640, externe: 700 })
    await ecrivain.definirTjmPortefeuille('digital', { interne: null, externe: 700 })
    expect(nonNul((await lecteur.lire()).parametrage.portefeuilles[0])).toMatchObject({ tjmInterne: null, tjmExterne: 700 })
    const avant = await lecteur.lire()
    expect(await ecrivain.definirTjmPortefeuille('inconnu', { interne: 1, externe: null })).toBeNull()
    expect(await ecrivain.definirTjmEquipe('inconnue', { interne: 1, externe: null })).toBeNull()
    expect(await lecteur.lire()).toEqual(avant)
  })

  it('fusion partielle : clé absente = inchangée, null = retirée ; rend la valeur résultante', async () => {
    const { ecrivain, lecteur } = await creer()
    await ecrivain.definirTjmGlobal({ interne: 600, externe: 780 })
    expect(await ecrivain.definirTjmGlobal({ externe: 800 })).toEqual({ interne: 600, externe: 800 })
    expect(await ecrivain.definirTjmGlobal({ interne: 610 })).toEqual({ interne: 610, externe: 800 })
    await ecrivain.definirTjmPortefeuille('digital', { interne: 640, externe: 700 })
    expect(await ecrivain.definirTjmPortefeuille('digital', { externe: null })).toEqual({ interne: 640, externe: null })
    expect(await ecrivain.definirTjmPortefeuille('digital', { interne: 650 })).toEqual({ interne: 650, externe: null })
    expect(nonNul((await lecteur.lire()).parametrage.portefeuilles[0])).toMatchObject({ tjmInterne: 650, tjmExterne: null })
  })

  it('écritures simultanées interne / externe sur le même portefeuille, la même équipe et le global : aucune valeur perdue', async () => {
    const { ecrivain, lecteur } = await creer()
    await Promise.all([
      ecrivain.definirTjmPortefeuille('digital', { interne: 640 }),
      ecrivain.definirTjmPortefeuille('digital', { externe: 700 }),
      ecrivain.definirTjmEquipe('offshore_parcours', { interne: 500 }),
      ecrivain.definirTjmEquipe('offshore_parcours', { externe: 520 }),
      ecrivain.definirTjmGlobal({ interne: 610 }),
      ecrivain.definirTjmGlobal({ externe: 790 }),
    ])
    const { parametrage } = await lecteur.lire()
    expect(nonNul(parametrage.portefeuilles[0])).toMatchObject({ tjmInterne: 640, tjmExterne: 700 })
    expect(nonNul(parametrage.equipes[0])).toMatchObject({ tjmInterne: 500, tjmExterne: 520 })
    expect(parametrage.tjm).toEqual({ interne: 610, externe: 790 })
  })

  it('le global retiré de l\'externe le remet à nul', async () => {
    const { ecrivain, lecteur } = await creer()
    await ecrivain.definirTjmGlobal({ interne: 600, externe: 780 })
    await ecrivain.definirTjmGlobal({ interne: 610, externe: null })
    expect((await lecteur.lire()).parametrage.tjm).toEqual({ interne: 610, externe: null })
  })
})

describe('TJM dans le fichier du paramétrage', () => {
  const lireTexte = (r: string): Promise<string> => readFile(join(r, 'parametrage', 'portefeuilles.yaml'), 'utf8')

  it('écrit les clés snake_case, omises tant que nulles, et garde le reste du fichier (commentaire, autres entrées)', async () => {
    const r = await racine(AVEC_TJM)
    const p = new ParametragePortefeuillesFichiers(r)
    await p.definirTjmGlobal({ interne: 600, externe: null })
    let texte = await lireTexte(r)
    expect(texte).toContain('# Commentaire gardé')
    expect(texte).toMatch(/^tjm:\n {2}interne: 600$/m)
    expect(texte).not.toContain('externe')
    expect(texte).not.toMatch(/tjm_interne|tjm_externe/)
    await p.definirTjmPortefeuille('socle_technique', { interne: 650, externe: null })
    await p.definirTjmEquipe('offshore_parcours', { interne: null, externe: 520 })
    texte = await lireTexte(r)
    expect(texte).toContain('tjm_interne: 650')
    expect(texte).toContain('tjm_externe: 520')
    expect(texte).not.toContain('tjmInterne')
    expect(texte.match(/tjm_interne/g)).toHaveLength(1)
    await p.definirTjmPortefeuille('socle_technique', { interne: null, externe: null })
    expect(await lireTexte(r)).not.toContain('tjm_interne')
  })

  it('une modification de libellé ou d\'équipe garde les TJM', async () => {
    const r = await racine(AVEC_TJM)
    const p = new ParametragePortefeuillesFichiers(r)
    await p.definirTjmPortefeuille('digital', { interne: 640, externe: 700 })
    await p.definirTjmEquipe('offshore_parcours', { interne: 500, externe: null })
    expect(await p.remplacer({ code: 'digital', libelle: 'Digital 2', proprietaire: null, instance: null, plafondP1: null })).toBe(true)
    expect(await p.remplacerEquipe({ code: 'offshore_parcours', libelle: 'Offshore 2', portefeuille: 'digital', personnes: 4, active: true })).toBe(true)
    const { parametrage } = await p.lire()
    expect(nonNul(parametrage.portefeuilles[0])).toMatchObject({ libelle: 'Digital 2', tjmInterne: 640, tjmExterne: 700 })
    expect(nonNul(parametrage.equipes[0])).toMatchObject({ libelle: 'Offshore 2', tjmInterne: 500 })
  })

  it('crée le fichier pour le global ; pas de fichier pour une surcharge (null, rien créé)', async () => {
    const r = await racine()
    const p = new ParametragePortefeuillesFichiers(r)
    expect(await p.definirTjmPortefeuille('digital', { interne: 1, externe: null })).toBeNull()
    await expect(readdir(join(r, 'parametrage'))).rejects.toThrow()
    await p.definirTjmGlobal({ interne: 710, externe: 800 })
    expect((await p.lire()).parametrage.tjm).toEqual({ interne: 710, externe: 800 })
  })

  it('un fichier invalide n\'est jamais écrasé ; une valeur hors bornes est refusée', async () => {
    const invalide = 'portefeuilles: [\n'
    const r = await racine(invalide)
    const p = new ParametragePortefeuillesFichiers(r)
    await expect(p.definirTjmGlobal({ interne: 600, externe: null })).rejects.toThrow('yaml_invalide')
    expect(await lireTexte(r)).toBe(invalide)
    const r2 = await racine(AVEC_TJM)
    const p2 = new ParametragePortefeuillesFichiers(r2)
    await expect(p2.definirTjmGlobal({ interne: 0, externe: null })).rejects.toThrow('parametrage_invalide')
    expect(await lireTexte(r2)).toBe(AVEC_TJM)
    expect((await readdir(join(r2, 'parametrage'))).filter((n) => n.endsWith('.tmp'))).toEqual([])
  })

  it('les écritures concurrentes sont sérialisées avec celles des équipes : rien n\'est perdu', async () => {
    const r = await racine(AVEC_TJM)
    const p = new ParametragePortefeuillesFichiers(r)
    await Promise.all([
      p.definirTjmGlobal({ interne: 600, externe: 780 }),
      p.definirTjmPortefeuille('digital', { interne: 640, externe: null }),
      p.ajouterEquipe({ code: 'eq_b', libelle: 'B', portefeuille: null, personnes: 2, active: true }),
      p.definirTjmEquipe('offshore_parcours', { interne: null, externe: 520 }),
    ])
    const { parametrage } = await p.lire()
    expect(parametrage.tjm).toEqual({ interne: 600, externe: 780 })
    expect(nonNul(parametrage.portefeuilles[0]).tjmInterne).toBe(640)
    expect(parametrage.equipes.map((e) => e.code)).toEqual(['offshore_parcours', 'eq_b'])
    expect(nonNul(parametrage.equipes[0]).tjmExterne).toBe(520)
  })
})
