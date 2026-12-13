import { construireManifeste, Objet, type Manifeste } from '@cadre/domaine'
import { DepotObjetsMemoire, HorlogeFixe, IdentiteMemoire, IndexMemoire, JournalAccesMemoire, JournalChargementMemoire, JournalExportMemoire, LecteurArchiveMemoire, RemplacementReferentielMemoire, ExportReferentielMemoire } from '../src/index.ts'
import { sha256Hex } from '../src/commandes/jeu-donnees/sha256.ts'
import { versOctets } from '../src/schemas/utf8.ts'
import { objets } from './outils.ts'

/** Lecture des fichiers fictifs des tests : un objet est son JSON, le manifeste aussi (le JSON est du YAML valide). */
export const lecteurJson = {
  objet: (texte: string): Objet | undefined => {
    try {
      const lu = Objet.safeParse(JSON.parse(texte))
      return lu.success ? lu.data : undefined
    } catch {
      return undefined
    }
  },
  manifeste: (texte: string): unknown => {
    try {
      return JSON.parse(texte)
    } catch {
      return null
    }
  },
}

export type FichierFictif = { chemin: string; contenu: Uint8Array }

export const fichierObjet = (dossier: string, objet: Objet): FichierFictif => ({ chemin: `${dossier}/${objet.id}.md`, contenu: versOctets(JSON.stringify(objet)) })

/** Jeu fictif : deux initiatives et une application (plus `extras`, déclarés au manifeste), sous une racine, avec un manifeste concordant. */
export const jeuFictif = async (surcharge: Partial<Manifeste> = {}, extras: readonly FichierFictif[] = []): Promise<FichierFictif[]> => {
  const fichiers = [
    fichierObjet('initiatives', objets.initiative({ id: 'INI-101', titre: 'Refonte du portail courtier' })),
    fichierObjet('initiatives', objets.initiative({ id: 'INI-102', titre: 'Pilotage des sinistres' })),
    fichierObjet('applications', objets.application({ id: 'APP-101', titre: 'Poste de souscription' })),
    ...extras,
  ]
  const manifeste = { ...construireManifeste({
    genereLe: '2026-12-01T09:00:00.000Z', generePar: 'ana.b', ignores: 0,
    fichiers: await Promise.all(fichiers.map(async (f) => ({ chemin: f.chemin, taille: f.contenu.length, sha256: await sha256Hex(f.contenu) }))),
  }), ...surcharge }
  return [...fichiers, { chemin: 'manifeste.yaml', contenu: versOctets(JSON.stringify(manifeste)) }].map((f) => ({ ...f, chemin: `cadre-export-2026-12-01/${f.chemin}` }))
}

export const monterJeuDonnees = async (roles: readonly ('architecte' | 'decideur' | 'porteur' | 'lecteur')[] = ['architecte']) => {
  const horloge = new HorlogeFixe('2026-12-13T10:00:00.000Z')
  const depot = new DepotObjetsMemoire(horloge)
  const index = new IndexMemoire()
  const journal = new JournalAccesMemoire()
  const lecteurArchive = new LecteurArchiveMemoire()
  lecteurArchive.fichiers = await jeuFictif()
  const remplacementReferentiel = new RemplacementReferentielMemoire(depot, lecteurJson)
  const journalChargement = new JournalChargementMemoire()
  const journalExport = new JournalExportMemoire()
  const exportReferentiel = new ExportReferentielMemoire()
  let caches = 0
  const deps = {
    depot, index, horloge, journal, identite: IdentiteMemoire.avecRoles('ana.b', ...roles),
    lecteurArchive, remplacementReferentiel, journalChargement, journalExport, exportReferentiel,
    cachesReferentiel: [{ vider: () => { caches += 1 } }],
  }
  // Référentiel en place avant le chargement : un objet qui doit disparaître.
  const ancien = objets.initiative({ id: 'INI-001', titre: 'Ancienne initiative' })
  await depot.ecrire(ancien, 'ana.b')
  await index.indexer(ancien)
  exportReferentiel.fichiers = [{ chemin: 'initiatives/INI-001.md', contenu: versOctets('ancien') }]
  return { deps, depot, index, horloge, journal, lecteurArchive, remplacementReferentiel, journalChargement, journalExport, exportReferentiel, cachesVides: () => caches }
}

export const ZIP = Uint8Array.from([80, 75, 3, 4])
