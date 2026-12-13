import { describe, expect, it } from 'vitest'
import {
  ApercuChargement, CATEGORIES_EXPORT, FICHIERS_NON_EXPORTES, LIMITES_CHARGEMENT, NomJeu, VERSION_FORMAT_EXPORT, VERSION_MODELE, apercuChargement,
  classerCheminJeu, compatibilite, controlerManifeste, doublons, jeuValide, nomEntreeSur, nomSauvegardeAvantChargement, retirerRacine,
  type CategorieExport,
} from '../src/index.ts'

const sha = 'a'.repeat(64)
const vide = (): Record<CategorieExport, number> => Object.fromEntries(CATEGORIES_EXPORT.map((c) => [c, 0])) as Record<CategorieExport, number>
const empreinte = (chemin: string, taille = 1, hash = sha) => ({ chemin, taille, sha256: hash })

describe('RG-CHG-01 nomEntreeSur', () => {
  it('admet un fichier et un dossier relatifs', () => {
    expect(nomEntreeSur('cadre-export-2026-12-01/initiatives/INI-001.md')).toBe(true)
    expect(nomEntreeSur('initiatives/')).toBe(true)
  })
  it('refuse absolu, lecteur, antislash, segments . et .., vide, contrôle et NUL', () => {
    for (const n of ['', '/etc/passwd', 'C:/x.md', 'c:x', 'a\\b.md', '../x.md', 'a/../b.md', 'a/./b.md', './a.md', 'a//b.md', 'a\u0000b.md', 'a\nb.md', 'a\u007fb.md']) {
      expect(nomEntreeSur(n), JSON.stringify(n)).toBe(false)
    }
  })
  it('refuse plus de 400 caractères et plus de 7 niveaux', () => {
    expect(nomEntreeSur(`${'a'.repeat(400)}`)).toBe(true)
    expect(nomEntreeSur(`${'a'.repeat(401)}`)).toBe(false)
    expect(nomEntreeSur('a/b/c/d/e/f/g.md')).toBe(true)
    expect(nomEntreeSur('a/b/c/d/e/f/g/h.md')).toBe(false)
  })
})

describe('RG-CHG-02 retirerRacine', () => {
  it('ne retire rien sans racine', () => {
    const c = ['manifeste.yaml', 'initiatives/INI-001.md', 'parametrage/enjeux.yaml']
    expect(retirerRacine(c)).toEqual({ ok: true, valeur: c })
  })
  it('retire une racine unique, quel que soit son nom, et garde l\'ordre', () => {
    for (const racine of ['cadre-export-2026-12-01', 'referentiel']) {
      const r = retirerRacine([`${racine}/manifeste.yaml`, `${racine}/initiatives/INI-001.md`])
      expect(r).toEqual({ ok: true, valeur: ['manifeste.yaml', 'initiatives/INI-001.md'] })
    }
  })
  it('laisse les entrées de macOS et les fichiers cachés hors du choix', () => {
    const r = retirerRacine(['__MACOSX/x/._a', 'racine/initiatives/INI-001.md', '.DS_Store'])
    expect(r).toEqual({ ok: true, valeur: ['__MACOSX/x/._a', 'initiatives/INI-001.md', '.DS_Store'] })
  })
  it('refuse deux racines distinctes, ou une racine à côté de dossiers du référentiel', () => {
    expect(retirerRacine(['a/initiatives/INI-001.md', 'b/initiatives/INI-002.md'])).toEqual({ ok: false, erreur: { code: 'archive_invalide' } })
    expect(retirerRacine(['a/initiatives/INI-001.md', 'initiatives/INI-002.md'])).toEqual({ ok: false, erreur: { code: 'archive_invalide' } })
    expect(retirerRacine(['a/initiatives/INI-001.md', 'manifeste.yaml'])).toEqual({ ok: false, erreur: { code: 'archive_invalide' } })
  })
})

describe('RG-CHG-03 classerCheminJeu', () => {
  const cas: readonly (readonly [string, string])[] = [
    ['initiatives/INI-001.md', 'objet'],
    ['gaps/G-01.md', 'objet'],
    ['decisions/ADR-003.md', 'objet'],
    ['instances/REV-2026-11.md', 'objet'],
    ['cliches/CLI-2026-01.md', 'cliche'],
    ['_historique/INI-001/2026-11-29T10-00-00.000Z-ana_b.md', 'historique'],
    ['_corbeille/INI-009.md', 'corbeille'],
    ['documents/INI-001/0a0b0c0d-0000-4000-8000-000000000000.pdf', 'piece'],
    ['parametrage/portefeuilles.yaml', 'parametrage'],
    ['parametrage/notation.yaml', 'parametrage'],
    ['parametrage/enjeux.yaml', 'parametrage'],
    ['parametrage/ideation.yaml', 'parametrage'],
    ['ideation/reactions.json', 'ideation'],
    ['manifeste.yaml', 'ignore'],
    ['LISEZMOI.md', 'ignore'],
    ['__MACOSX/initiatives/._INI-001.md', 'ignore'],
    ['initiatives/.cache', 'ignore'],
    ['.DS_Store', 'ignore'],
    ['parametrage/notifications.json', 'ignore'],
    ['parametrage/perimetres.yaml', 'ignore'],
    ['initiatives/INI-1.md', 'refuse'],
    ['initiatives/GAP-001.md', 'refuse'],
    ['initiatives/INI-001.txt', 'refuse'],
    ['initiatives/sous/INI-001.md', 'refuse'],
    ['cliches/CLI-2026.md', 'refuse'],
    ['documents/INI-001/macro.exe', 'refuse'],
    ['documents/INI-001/rien', 'refuse'],
    ['documents/x/a.pdf', 'refuse'],
    ['documents/INI-001/a/b.pdf', 'refuse'],
    ['conversations/u.json', 'refuse'],
    ['index.db', 'refuse'],
    ['_migrations/x.json', 'refuse'],
    ['initiatives/INI-001.md.1234.tmp', 'refuse'],
    ['ideation/autre.json', 'refuse'],
  ]
  for (const [chemin, genre] of cas) it(`${chemin} : ${genre}`, () => expect(classerCheminJeu(chemin)).toBe(genre))
  it('ignore les fichiers non exportés de parametrage/', () => {
    for (const c of FICHIERS_NON_EXPORTES) expect(classerCheminJeu(c), c).toBe('ignore')
  })
})

describe('RG-CHG-04 doublons', () => {
  it('repère les chemins égaux sans casse ni normalisation Unicode', () => {
    expect(doublons(['initiatives/INI-001.md', 'initiatives/ini-001.md', 'gaps/G-01.md'])).toEqual(['initiatives/ini-001.md'])
    // « é » composé (U+00E9) et décomposé (e + U+0301)
    expect(doublons(['documents/INI-001/\u00e9.pdf', 'documents/INI-001/e\u0301.pdf'])).toHaveLength(1)
  })
  it('ne rend rien sans doublon', () => {
    expect(doublons(['a.md', 'b.md'])).toEqual([])
  })
})

describe('RG-CHG-05 compatibilite', () => {
  it('refuse un format ou un modèle plus récent', () => {
    expect(compatibilite({ versionFormat: VERSION_FORMAT_EXPORT + 1, versionModele: VERSION_MODELE })).toBe('version_plus_recente')
    expect(compatibilite({ versionFormat: VERSION_FORMAT_EXPORT, versionModele: VERSION_MODELE + 1 })).toBe('version_plus_recente')
  })
  it('identique quand les versions sont égales', () => {
    expect(compatibilite({ versionFormat: VERSION_FORMAT_EXPORT, versionModele: VERSION_MODELE })).toBe('identique')
  })
  it('à migrer quand le modèle est plus ancien ou absent', () => {
    expect(compatibilite({ versionFormat: VERSION_FORMAT_EXPORT, versionModele: VERSION_MODELE - 1 })).toBe('a_migrer')
    expect(compatibilite({ versionFormat: VERSION_FORMAT_EXPORT, versionModele: 0 })).toBe('a_migrer')
    expect(compatibilite({ versionFormat: VERSION_FORMAT_EXPORT, versionModele: null })).toBe('a_migrer')
  })
})

describe('RG-CHG-06 controlerManifeste', () => {
  const objets = (n: Partial<Record<CategorieExport, number>>) => ({ ...vide(), ...n })
  const fichiers = [empreinte('initiatives/INI-001.md', 10), empreinte('gaps/G-01.md', 5)]
  const manifeste = { objets: objets({ initiative: 1, gap: 1 }), fichiers }

  it('concordance parfaite : aucun rejet', () => {
    expect(controlerManifeste(manifeste, fichiers)).toEqual({ ok: true, valeur: {} })
  })
  it('empreinte différente (taille ou hash)', () => {
    const r = controlerManifeste(manifeste, [empreinte('initiatives/INI-001.md', 11), empreinte('gaps/G-01.md', 5, 'b'.repeat(64))])
    expect(r).toEqual({ ok: true, valeur: { empreinte: 2 } })
  })
  it('fichier retenu absent du manifeste', () => {
    const r = controlerManifeste({ objets: objets({ initiative: 1, gap: 1, application: 1 }), fichiers }, [...fichiers, empreinte('applications/APP-001.md')])
    expect(r).toEqual({ ok: true, valeur: { hors_manifeste: 1 } })
  })
  it('fichier du manifeste absent du zip', () => {
    const r = controlerManifeste({ objets: objets({ initiative: 1 }), fichiers }, [fichiers[0] ?? empreinte('x')])
    expect(r).toEqual({ ok: true, valeur: { absent_du_fichier: 1 } })
  })
  it('recompte des objets différent : manifeste invalide', () => {
    expect(controlerManifeste({ objets: objets({ initiative: 3, gap: 1 }), fichiers }, fichiers)).toEqual({ ok: false, erreur: { code: 'manifeste_invalide' } })
  })
  it('les fichiers ignorés n\'entrent pas dans le contrôle', () => {
    const avecIgnores = { objets: manifeste.objets, fichiers: [...fichiers, empreinte('parametrage/perimetres.yaml')] }
    expect(controlerManifeste(avecIgnores, fichiers)).toEqual({ ok: true, valeur: {} })
  })
})

describe('RG-CHG-07 jeuValide', () => {
  it('valide sans rejet et avec au moins un objet', () => {
    expect(jeuValide({}, 1)).toBe(true)
    expect(jeuValide({ doublon: 0 }, 1)).toBe(true)
  })
  it('un seul rejet, ou aucun objet, bloque', () => {
    expect(jeuValide({ hors_liste: 1 }, 10)).toBe(false)
    expect(jeuValide({}, 0)).toBe(false)
  })
})

describe('RG-CHG-08 apercuChargement', () => {
  const avant = { ...vide(), application: 12, initiative: 4, cliche: 2, regle: 6 }
  const apres = { ...vide(), application: 20, initiative: 7, enjeu: 3, cliche: 1, nc: 2 }
  it('lignes de la maquette, totaux sur toutes les catégories, rejets sommés', () => {
    const a = apercuChargement({ nom: 'jeu-demo.zip', taille: 2048, avant, apres, rejets: { hors_liste: 2, doublon: 1 } })
    expect(a.lignes).toEqual([
      { type: 'application', avant: 12, apres: 20 },
      { type: 'initiative', avant: 4, apres: 7 },
      { type: 'enjeu', avant: 0, apres: 3 },
      { type: 'capacite', avant: 0, apres: 0 },
      { type: 'gap', avant: 0, apres: 0 },
    ])
    expect(a).toMatchObject({ totalAvant: 24, totalApres: 33, rejetes: 3, valide: false, taille: 2048 })
    expect(ApercuChargement.safeParse(a).success).toBe(true)
  })
  it('valide sans rejet', () => {
    expect(apercuChargement({ nom: 'jeu-demo.zip', taille: 1, avant, apres, rejets: {} }).valide).toBe(true)
  })
})

describe('RG-CHG-09 nomSauvegardeAvantChargement et schémas', () => {
  it('nomme la sauvegarde d\'après la date', () => {
    expect(nomSauvegardeAvantChargement('2026-12-13')).toBe('cadre-export-2026-12-13-avant-chargement.zip')
  })
  it('NomJeu : écho d\'un .zip, jamais un chemin', () => {
    expect(NomJeu.safeParse('jeu-demo.zip').success).toBe(true)
    for (const n of ['jeu.txt', 'a/b.zip', 'a\\b.zip', '.zip', 'a\nb.zip']) expect(NomJeu.safeParse(n).success, n).toBe(false)
  })
  it('les limites sont celles du LLD', () => {
    expect(LIMITES_CHARGEMENT.octetsArchive).toBe(48 * 1024 * 1024)
    expect(LIMITES_CHARGEMENT.entrees).toBe(50_000)
  })
})
