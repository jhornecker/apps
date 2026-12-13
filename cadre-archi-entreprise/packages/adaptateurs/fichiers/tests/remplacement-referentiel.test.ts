import { createHash } from 'node:crypto'
import { lstat, mkdir, mkdtemp, readdir, readFile, rename, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { HorlogeFixe, type FichierArchive } from '@cadre/application'
import { PARAMETRAGE_CHARGE, VERSION_MODELE } from '@cadre/domaine'
import { unzipSync } from 'fflate'
import { afterEach, describe, expect, it } from 'vitest'
import {
  DOSSIER_CHARGEMENTS, ETAPES_MIGRATION, ExportReferentielFichiers, RemplacementReferentielFichiers, reprendreChargements,
} from '../src/index.ts'
import { copierSeedsSuivis } from './seeds-suivis.ts'

const racines: string[] = []
const dossierTemp = async (): Promise<string> => {
  const d = await mkdtemp(join(tmpdir(), 'cadre-remplacement-'))
  racines.push(d)
  return d
}
afterEach(async () => {
  await Promise.all(racines.splice(0).map((r) => rm(r, { recursive: true, force: true })))
})

const horloge = (): HorlogeFixe => new HorlogeFixe('2026-12-13T10:00:00.000Z')
const META = { instant: '2026-12-13T10:00:00.000Z', utilisateur: 'ana.b' }

/** Arbre complet d'un dossier : chemin relatif -> contenu (les dossiers vides sont notés `/`), sans `_chargements/`. */
const arbre = async (racine: string, sansChargements = true): Promise<Record<string, string>> => {
  const sortie: Record<string, string> = {}
  const parcourir = async (dossier: string): Promise<void> => {
    for (const e of await readdir(dossier, { withFileTypes: true })) {
      const complet = join(dossier, e.name)
      const rel = relative(racine, complet)
      if (sansChargements && rel === DOSSIER_CHARGEMENTS) continue
      if (e.isDirectory()) {
        sortie[`${rel}/`] = '/'
        await parcourir(complet)
      } else sortie[rel] = (await readFile(complet)).toString('base64')
    }
  }
  await parcourir(racine)
  return sortie
}

/** Jeu fictif : le jeu de démonstration, exporté puis relu comme le fait le use case (racine retirée, empreintes calculées). */
const fabriquerJeu = async (): Promise<FichierArchive[]> => {
  const source = await dossierTemp()
  await copierSeedsSuivis(source)
  const export_ = new ExportReferentielFichiers(source)
  const instantane = await export_.instantane()
  if (!instantane.ok) throw new Error('instantané attendu')
  const archive = await export_.archiver(instantane.valeur, { genereLe: '2026-12-01T09:30:00.000Z', generePar: 'ana.b' })
  return Object.entries(unzipSync(archive.contenu)).map(([nom, contenu]) => ({
    chemin: nom.slice(nom.indexOf('/') + 1),
    contenu,
    sha256: createHash('sha256').update(contenu).digest('hex'),
  }))
}

const fichier = (chemin: string, texte: string): FichierArchive => {
  const contenu = new Uint8Array(Buffer.from(texte, 'utf8'))
  return { chemin, contenu, sha256: createHash('sha256').update(contenu).digest('hex') }
}

const ENTETE_INI = (id: string, extra = ''): string => `---
id: ${id}
type: initiative
statut: brouillon
categorie: evolution
titre: Initiative ${id}
tags: []
cree_le: 2026-11-20
cree_par: a.durand
modifie_le: 2026-11-28
modifie_par: a.durand
${extra}---
Corps de ${id}
`

/** Référentiel « en service » : quelques objets, du paramétrage métier et de déploiement, et des éléments hors liste blanche. */
const referentielEnService = async (): Promise<string> => {
  const racine = await dossierTemp()
  const ecrire = async (chemin: string, contenu: string): Promise<void> => {
    await mkdir(join(racine, chemin, '..'), { recursive: true })
    await writeFile(join(racine, chemin), contenu)
  }
  await ecrire('initiatives/INI-900.md', ENTETE_INI('INI-900', 'portefeuille: digital\norigine: metier\ndate_souhaitee: null\nlots: []\ncompteur_lots: 0\n'))
  await ecrire('_historique/INI-900/2026-11-29T10-00-00.000Z-ana_b.md', 'ancienne version')
  await ecrire('parametrage/portefeuilles.yaml', 'portefeuilles:\n  - code: ancien\n    libelle: Ancien portefeuille\n')
  await ecrire('parametrage/perimetres.yaml', 'perimetres: {}\n# marque-perimetres\n')
  await ecrire('parametrage/notifications.json', '{"marque":"notifications"}')
  await ecrire('parametrage/visites.json', '{"marque":"visites"}')
  await ecrire('index.sqlite', 'index-fictif')
  await ecrire('conversations/u1.json', '{"marque":"conversation"}')
  await ecrire('_migrations/journal.json', '{}')
  await ecrire('zone-preparation/lot.json', '{}')
  return racine
}

/** Décore `rename` pour compter les appels et échouer au n-ième (puis, si `dureAuDela`, à tous les suivants : disque en panne). */
const disquePanne = (aPartirDe: number, dureAuDela: boolean) => {
  let appels = 0
  return {
    rename: async (...args: Parameters<typeof rename>): Promise<void> => {
      appels += 1
      if (appels === aPartirDe || (dureAuDela && appels > aPartirDe)) throw new Error('panne simulée')
      await rename(...args)
    },
    appels: () => appels,
  }
}

const preparerOk = async (r: RemplacementReferentielFichiers, jeu: readonly FichierArchive[], compat: 'identique' | 'a_migrer' = 'identique') => {
  const p = await r.preparer(jeu, compat)
  if (!p.ok) throw new Error('préparation attendue')
  return p.valeur
}

describe('RemplacementReferentielFichiers : préparation', () => {
  it('ne touche à rien dans le référentiel en service ; écrit sous _chargements/<instant>/nouveau, mode 0640, paramétrage conservé', async () => {
    const racine = await referentielEnService()
    const jeu = await fabriquerJeu()
    const avant = await arbre(racine)
    const r = new RemplacementReferentielFichiers(racine, horloge())
    const p = await preparerOk(r, jeu)

    expect(await arbre(racine)).toEqual(avant)
    expect(p.rejets).toEqual({})
    expect(p.migration).toBe('aucune')
    expect(p.manifeste).toMatchObject({ format: 'cadre-export', versionModele: VERSION_MODELE })
    expect(p.apres.initiative).toBeGreaterThan(0)

    const [nom] = await readdir(join(racine, DOSSIER_CHARGEMENTS))
    const nouveau = join(racine, DOSSIER_CHARGEMENTS, nom ?? '', 'nouveau')
    expect((await stat(join(nouveau, 'initiatives'))).isDirectory()).toBe(true)
    const [ini] = (await readdir(join(nouveau, 'initiatives'))).sort()
    expect(((await stat(join(nouveau, 'initiatives', ini ?? ''))).mode & 0o777).toString(8)).toBe('640')
    // Paramétrage métier chargé du zip ; fichiers de déploiement et de personnes conservés du serveur.
    expect(await readFile(join(nouveau, 'parametrage/portefeuilles.yaml'), 'utf8')).toContain('code: digital')
    expect(await readFile(join(nouveau, 'parametrage/perimetres.yaml'), 'utf8')).toContain('marque-perimetres')
    expect(await readFile(join(nouveau, 'parametrage/notifications.json'), 'utf8')).toContain('notifications')
    expect(await readFile(join(nouveau, 'parametrage/visites.json'), 'utf8')).toContain('visites')
  })

  it('un fichier invalide bloque tout et rien n\'est écrit (pas même le dossier de préparation)', async () => {
    const racine = await referentielEnService()
    const jeu = [...(await fabriquerJeu()), fichier('initiatives/INI-777.md', '---\nid: INI-777\ntype: initiative\n---\ninvalide\n'), fichier('cliches/CLI-2026-09.md', 'pas un cliché')]
    const avant = await arbre(racine, false)
    const r = new RemplacementReferentielFichiers(racine, horloge())
    const p = await preparerOk(r, jeu)

    expect(p.rejets).toEqual({ objet_invalide: 1, cliche_invalide: 1 })
    expect(await arbre(racine, false)).toEqual(avant)
    expect(await lstat(join(racine, DOSSIER_CHARGEMENTS)).then(() => true, () => false)).toBe(false)
    // Un jeu avec rejets ne s'échange jamais.
    expect((await r.echanger(p.jeu, META)).ok).toBe(false)
    expect(await arbre(racine, false)).toEqual(avant)
  })

  it('refuse un objet dont l\'ID ne correspond pas au nom du fichier, et un paramétrage invalide', async () => {
    const racine = await referentielEnService()
    const r = new RemplacementReferentielFichiers(racine, horloge())
    const incoherent = await preparerOk(r, [fichier('initiatives/INI-001.md', ENTETE_INI('INI-002', 'portefeuille: digital\norigine: metier\ndate_souhaitee: null\nlots: []\ncompteur_lots: 0\n'))])
    expect(incoherent.rejets).toEqual({ id_incoherent: 1 })
    const parametrage = await preparerOk(r, [fichier('parametrage/enjeux.yaml', 'max_strategiques: beaucoup\n')])
    expect(parametrage.rejets).toEqual({ parametrage_invalide: 1 })
  })

  it('deux préparations successives avec un abandon entre les deux (comme l\'analyse d\'un jeu à migrer)', async () => {
    const racine = await referentielEnService()
    const jeu = await fabriquerJeu()
    const r = new RemplacementReferentielFichiers(racine, horloge())
    const premiere = await preparerOk(r, jeu, 'identique')
    expect(await readdir(join(racine, DOSSIER_CHARGEMENTS))).toHaveLength(1)
    await r.abandonner(premiere.jeu)
    expect(await readdir(join(racine, DOSSIER_CHARGEMENTS))).toHaveLength(0)
    const seconde = await preparerOk(r, jeu, 'a_migrer')
    expect(seconde.migration).toBe('faite')
    expect(await readdir(join(racine, DOSSIER_CHARGEMENTS))).toHaveLength(1)
    await r.abandonner(seconde.jeu)
    expect(await readdir(join(racine, DOSSIER_CHARGEMENTS))).toHaveLength(0)
  })

  it('a_migrer : la migration est jouée sur le dossier de préparation, le référentiel en service reste intact', async () => {
    const racine = await referentielEnService()
    const r = new RemplacementReferentielFichiers(racine, horloge())
    const ancien = [fichier('initiatives/INI-001.md', ENTETE_INI('INI-001', 'roadmaps: [technique]\n'))]
    const avant = await arbre(racine)
    const p = await preparerOk(r, ancien, 'a_migrer')
    expect(p.rejets).toEqual({})
    expect(p.migration).toBe('faite')
    expect(p.apres.initiative).toBe(1)
    expect(await arbre(racine)).toEqual(avant)
    const [nom] = await readdir(join(racine, DOSSIER_CHARGEMENTS))
    const migre = await readFile(join(racine, DOSSIER_CHARGEMENTS, nom ?? '', 'nouveau/initiatives/INI-001.md'), 'utf8')
    expect(migre).toContain('origine: technique')
    expect(migre).toContain('compteur_lots: 0')
    expect(migre).not.toContain('roadmaps')
  })

  it('ne suit pas un lien symbolique du paramétrage du serveur', async () => {
    const racine = await referentielEnService()
    const dehors = await dossierTemp()
    await writeFile(join(dehors, 'secret.txt'), 'secret')
    await symlink(join(dehors, 'secret.txt'), join(racine, 'parametrage/lien.txt'))
    const r = new RemplacementReferentielFichiers(racine, horloge())
    await preparerOk(r, await fabriquerJeu())
    const [nom] = await readdir(join(racine, DOSSIER_CHARGEMENTS))
    expect(await readdir(join(racine, DOSSIER_CHARGEMENTS, nom ?? '', 'nouveau/parametrage'))).not.toContain('lien.txt')
  })

  it('VERSION_MODELE égale le nombre d\'étapes de migration', () => {
    expect(VERSION_MODELE).toBe(ETAPES_MIGRATION.length)
  })
})

describe('RemplacementReferentielFichiers : inventaire', () => {
  it('compte objets et clichés sans lire le contenu', async () => {
    const racine = await dossierTemp()
    await mkdir(join(racine, 'initiatives'), { recursive: true })
    await mkdir(join(racine, 'cliches'), { recursive: true })
    await writeFile(join(racine, 'initiatives/INI-001.md'), 'contenu illisible \u0000')
    await writeFile(join(racine, 'initiatives/INI-002.md'), '')
    await writeFile(join(racine, 'initiatives/.cache'), '')
    await writeFile(join(racine, 'cliches/CLI-2026-01.md'), 'x')
    const inventaire = await new RemplacementReferentielFichiers(racine, horloge()).inventaire()
    expect(inventaire.initiative).toBe(2)
    expect(inventaire.cliche).toBe(1)
    expect(inventaire.decision).toBe(0)
  })
})

describe('RemplacementReferentielFichiers : échange', () => {
  it('remplace les dossiers de la liste blanche, garde le reste de la racine ; aller-retour export identique', async () => {
    const racine = await referentielEnService()
    const jeu = await fabriquerJeu()
    const avant = await arbre(racine)
    const r = new RemplacementReferentielFichiers(racine, horloge())
    const p = await preparerOk(r, jeu)
    const e = await r.echanger(p.jeu, META)
    if (!e.ok) throw new Error('échange attendu')
    await e.valeur.confirmer()

    // Hors liste blanche : intact. Conservé : paramétrage de déploiement. Chargé : portefeuilles du jeu.
    const apres = await arbre(racine)
    for (const k of ['index.sqlite', 'conversations/u1.json', '_migrations/journal.json', 'zone-preparation/lot.json', 'parametrage/perimetres.yaml', 'parametrage/notifications.json', 'parametrage/visites.json']) {
      expect(apres[k]).toBe(avant[k])
    }
    expect(Buffer.from(apres['parametrage/portefeuilles.yaml'] ?? '', 'base64').toString()).toContain('code: digital')
    expect(apres['initiatives/INI-900.md']).toBeUndefined()

    // Aller-retour : l'export du référentiel chargé reprend tous les fichiers du jeu.
    const exp = new ExportReferentielFichiers(racine)
    const i = await exp.instantane()
    if (!i.ok) throw new Error('instantané attendu')
    const relu = new Map(i.valeur.fichiers.map((f) => [f.chemin, Buffer.from(f.contenu).toString('base64')]))
    for (const f of jeu) {
      // Le manifeste est régénéré ; le paramétrage non métier du zip est ignoré (celui du serveur est conservé).
      if (f.chemin === 'manifeste.yaml' || f.chemin === 'LISEZMOI.md' || (f.chemin.startsWith('parametrage/') && !(PARAMETRAGE_CHARGE as readonly string[]).includes(f.chemin))) continue
      expect(relu.get(f.chemin), f.chemin).toBe(Buffer.from(f.contenu).toString('base64'))
    }
    // Aucune trace de l'ancien référentiel dans l'export.
    expect([...relu.keys()].filter((c) => c.includes('INI-900'))).toEqual([])

    // L'ancien référentiel est gardé sous _chargements/, hors export.
    const [nom] = await readdir(join(racine, DOSSIER_CHARGEMENTS))
    expect(await readFile(join(racine, DOSSIER_CHARGEMENTS, nom ?? '', 'ancien/initiatives/INI-900.md'), 'utf8')).toContain('INI-900')
    expect(JSON.parse(await readFile(join(racine, DOSSIER_CHARGEMENTS, nom ?? '', 'etat.json'), 'utf8'))).toMatchObject({ etat: 'confirme' })
    expect([...relu.keys()].some((c) => c.startsWith(DOSSIER_CHARGEMENTS))).toBe(false)
  })

  it('confirmer garde le dernier référentiel remplacé et supprime le précédent', async () => {
    const racine = await referentielEnService()
    const jeu = await fabriquerJeu()
    const h = horloge()
    const r = new RemplacementReferentielFichiers(racine, h)
    for (let n = 0; n < 2; n++) {
      h.avancer(60)
      const p = await preparerOk(r, jeu)
      const e = await r.echanger(p.jeu, META)
      if (!e.ok) throw new Error('échange attendu')
      await e.valeur.confirmer()
    }
    const restants = await readdir(join(racine, DOSSIER_CHARGEMENTS))
    expect(restants).toHaveLength(1)
    // Le dernier remplacé est le jeu chargé la première fois (et non l'ancien référentiel d'origine).
    expect(await readdir(join(racine, DOSSIER_CHARGEMENTS, restants[0] ?? '', 'ancien/initiatives'))).not.toContain('INI-900.md')
  })

  it('annuler() après l\'échange rétablit exactement l\'ancien référentiel', async () => {
    const racine = await referentielEnService()
    const avant = await arbre(racine)
    const r = new RemplacementReferentielFichiers(racine, horloge())
    const p = await preparerOk(r, await fabriquerJeu())
    const e = await r.echanger(p.jeu, META)
    if (!e.ok) throw new Error('échange attendu')
    expect(await arbre(racine)).not.toEqual(avant)
    await e.valeur.annuler()
    expect(await arbre(racine)).toEqual(avant)
    const [nom] = await readdir(join(racine, DOSSIER_CHARGEMENTS))
    expect(JSON.parse(await readFile(join(racine, DOSSIER_CHARGEMENTS, nom ?? '', 'etat.json'), 'utf8'))).toMatchObject({ etat: 'annule' })
  })

  it('une panne à chacun des rename défait la pile à l\'envers : référentiel d\'avant rétabli', async () => {
    // Nombre de rename d'un échange réussi.
    const racineMesure = await referentielEnService()
    const jeu = await fabriquerJeu()
    const mesure = disquePanne(Number.MAX_SAFE_INTEGER, false)
    const rm = new RemplacementReferentielFichiers(racineMesure, horloge(), { rename: mesure.rename })
    const pm = await preparerOk(rm, jeu)
    await rm.echanger(pm.jeu, META)
    const total = mesure.appels()
    expect(total).toBeGreaterThan(4)

    for (let n = 1; n <= total; n++) {
      const racine = await referentielEnService()
      const avant = await arbre(racine)
      const panne = disquePanne(n, false)
      const r = new RemplacementReferentielFichiers(racine, horloge(), { rename: panne.rename })
      const p = await preparerOk(r, jeu)
      const e = await r.echanger(p.jeu, META)
      expect(e.ok, `panne au rename ${String(n)}`).toBe(false)
      expect(e.ok ? null : e.erreur).toEqual({ code: 'echec_remplacement' })
      expect(await arbre(racine), `panne au rename ${String(n)}`).toEqual(avant)
      const [nom] = await readdir(join(racine, DOSSIER_CHARGEMENTS))
      expect(JSON.parse(await readFile(join(racine, DOSSIER_CHARGEMENTS, nom ?? '', 'etat.json'), 'utf8'))).toMatchObject({ etat: 'annule' })
    }
  })
})

describe('reprise au démarrage', () => {
  it('arrêt brutal pendant l\'échange (retour arrière impossible) : l\'ancien référentiel revient, état annule', async () => {
    const jeu = await fabriquerJeu()
    for (let n = 2; n <= 12; n += 2) {
      const racine = await referentielEnService()
      const avant = await arbre(racine)
      // Le disque tombe au n-ième rename et ne revient pas : le retour arrière échoue aussi, l'état reste `echange`.
      const panne = disquePanne(n, true)
      const r = new RemplacementReferentielFichiers(racine, horloge(), { rename: panne.rename })
      const p = await preparerOk(r, jeu)
      expect((await r.echanger(p.jeu, META)).ok).toBe(false)
      const [nom] = await readdir(join(racine, DOSSIER_CHARGEMENTS))
      expect(JSON.parse(await readFile(join(racine, DOSSIER_CHARGEMENTS, nom ?? '', 'etat.json'), 'utf8'))).toMatchObject({ etat: 'echange' })
      expect(await arbre(racine)).not.toEqual(avant)

      const evenements: string[] = []
      const bilan = await reprendreChargements(racine, (e) => evenements.push(`${e.code}:${e.action}`))
      expect(bilan).toEqual({ supprimes: 0, retablis: 1, illisibles: 0 })
      expect(evenements).toEqual(['chargement_repris:echange_defait'])
      expect(await arbre(racine), `arrêt au rename ${String(n)}`).toEqual(avant)
      expect(JSON.parse(await readFile(join(racine, DOSSIER_CHARGEMENTS, nom ?? '', 'etat.json'), 'utf8'))).toMatchObject({ etat: 'annule' })
      // Idempotente : une seconde reprise ne fait plus rien.
      expect(await reprendreChargements(racine)).toEqual({ supprimes: 0, retablis: 0, illisibles: 0 })
    }
  })

  it('arrêt après un échange complet mais avant la confirmation : retour à l\'ancien', async () => {
    const racine = await referentielEnService()
    const avant = await arbre(racine)
    const r = new RemplacementReferentielFichiers(racine, horloge())
    const p = await preparerOk(r, await fabriquerJeu())
    const e = await r.echanger(p.jeu, META)
    expect(e.ok).toBe(true)
    // Le processus s'arrête ici : ni confirmer ni annuler.
    expect(await reprendreChargements(racine)).toEqual({ supprimes: 0, retablis: 1, illisibles: 0 })
    expect(await arbre(racine)).toEqual(avant)
  })

  it('une préparation jamais échangée est supprimée, le référentiel en service reste intact', async () => {
    const racine = await referentielEnService()
    const avant = await arbre(racine)
    const r = new RemplacementReferentielFichiers(racine, horloge())
    await preparerOk(r, await fabriquerJeu())
    const bilan = await reprendreChargements(racine)
    expect(bilan).toEqual({ supprimes: 1, retablis: 0, illisibles: 0 })
    expect(await readdir(join(racine, DOSSIER_CHARGEMENTS))).toEqual([])
    expect(await arbre(racine)).toEqual(avant)
  })

  it('sans dossier _chargements, rien à faire ; un chargement confirmé est laissé', async () => {
    const racine = await referentielEnService()
    expect(await reprendreChargements(racine)).toEqual({ supprimes: 0, retablis: 0, illisibles: 0 })
    const r = new RemplacementReferentielFichiers(racine, horloge())
    const p = await preparerOk(r, await fabriquerJeu())
    const e = await r.echanger(p.jeu, META)
    if (!e.ok) throw new Error('échange attendu')
    await e.valeur.confirmer()
    const apres = await arbre(racine)
    expect(await reprendreChargements(racine)).toEqual({ supprimes: 0, retablis: 0, illisibles: 0 })
    expect(await arbre(racine)).toEqual(apres)
  })
})

