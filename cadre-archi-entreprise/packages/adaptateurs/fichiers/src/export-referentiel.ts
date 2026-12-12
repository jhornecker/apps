import { createHash } from 'node:crypto'
import { lstat, readdir, readFile } from 'node:fs/promises'
import { cheminExportValide, segmentExportValide, DOSSIERS_ARCHIVE, construireManifeste, err, ok, racineArchive, type Manifeste, type Result } from '@cadre/domaine'
import type { ArchiveExport, ErreurExport, ExportReferentiel, FichierExport, InstantaneExport } from '@cadre/application'
import { zipSync, type Zippable } from 'fflate'
import { stringify } from 'yaml'
import { versSnakeCase } from './casse.ts'
import { sousRacine } from './chemins.ts'

/** Plafond du contenu lu : l'archive se monte en mémoire (hypothèse de L4-E06, voir la spec d'epic). */
export const EXPORT_OCTETS_MAX = 256 * 1024 * 1024

/** Texte lisible de l'archive : ce qu'elle contient, ce qu'elle ne contient pas, comment la relire et la restaurer. */
export const texteLisezMoi = (m: Manifeste): string => `# Export du référentiel Cadre

Archive générée le ${m.genereLe} par ${m.generePar}. Format \`${m.format}\`, version ${String(m.versionFormat)}.

Cette archive se lit **sans Cadre** : ce sont des fichiers texte (markdown avec un en-tête YAML, et YAML) rangés comme le répertoire du référentiel.

## Contenu

- \`initiatives/\`, \`decisions/\`, \`regles/\`, \`gaps/\`, \`enjeux/\`, \`capacites/\`, \`applications/\`, \`nc/\`, \`instances/\`, \`exercices/\`, \`technologies/\`, \`evaluations/\` : un fichier \`.md\` par objet (en-tête YAML, puis corps markdown). Les liens sont dans l'en-tête de l'objet source.
- \`cliches/\` : les snapshots d'exercice budgétaire (écrits une fois, jamais modifiés).
- \`_historique/<ID>/\` : les versions antérieures de chaque objet, une par écriture.
- \`_corbeille/\` : les objets supprimés (suppression logique).
- \`documents/<ID>/\` : les pièces jointes des objets.
- \`parametrage/\` : portefeuilles, origines et réglages (YAML, JSON), hors journal des visites du Flash (donnée personnelle).
- \`manifeste.yaml\` : date, version du format, nombre d'objets par type, et l'empreinte SHA-256 de chaque fichier (vérifiable avec \`sha256sum\`).

Ce que l'archive ne contient **pas** : l'index de recherche (dérivé, reconstruit par l'outil), les conversations du chat (par utilisateur, hors référentiel), les traces de l'assistant, la zone de préparation des imports, le journal des migrations, ni aucun secret ou paramètre de déploiement.

## Inventaire

- Objets : ${String(m.totalObjets)} (initiatives : ${String(m.objets.initiative)}, décisions : ${String(m.objets.decision)}, snapshots (clichés) : ${String(m.objets.cliche)}, voir le manifeste pour le détail).
- Versions d'historique : ${String(m.versionsHistorique)}. Pièces jointes : ${String(m.pieces)}.
- Fichiers écartés pour un nom hors de l'alphabet admis : ${String(m.ignores)}.

## Restaurer

Extraire l'archive, puis pointer la variable \`CADRE_REFERENTIEL\` de l'outil sur le dossier extrait (copier le répertoire suffit). L'index se reconstruit au démarrage. Si l'archive vient d'une version plus ancienne de l'outil, lancer \`pnpm migrer <répertoire>\` avant de démarrer.
`

const NOM_ARCHIVE_TEXTE = new Set(['.md', '.yaml', '.yml', '.json', '.txt'])
const estTexte = (chemin: string): boolean => NOM_ARCHIVE_TEXTE.has(chemin.slice(chemin.lastIndexOf('.')).toLowerCase())

class DepassementVolume extends Error {}

type CollecteExport = { readonly retenus: { chemin: string; complet: string; taille: number }[]; ignores: number; total: number }

/** Retient un fichier admis (taille cumulée bornée) ; un chemin non admis est compté ignoré, un fichier disparu est écarté. */
const retenirFichier = async (racine: string, plafond: number, chemin: string, c: CollecteExport): Promise<void> => {
  if (!cheminExportValide(chemin)) {
    c.ignores += 1
    return
  }
  const complet = sousRacine(racine, ...chemin.split('/'))
  const info = complet === null ? undefined : await lstat(complet).catch(() => undefined)
  if (complet === null || !info?.isFile()) return
  c.total += info.size
  if (c.total > plafond) throw new DepassementVolume()
  c.retenus.push({ chemin, complet, taille: info.size })
}

const parcourirDossier = async (racine: string, plafond: number, relatif: string, profondeur: number, c: CollecteExport): Promise<void> => {
  const dossier = sousRacine(racine, ...relatif.split('/'))
  if (dossier === null || profondeur > 6) return
  const entrees = await readdir(dossier, { withFileTypes: true }).catch(() => [])
  for (const e of entrees.sort((a, b) => (a.name < b.name ? -1 : 1))) {
    // Ni lien symbolique, ni fichier spécial ; fichiers cachés et temporaires (écriture en cours) laissés dehors sans être comptés.
    if (e.isSymbolicLink() || e.name.startsWith('.') || e.name.endsWith('.tmp')) continue
    const chemin = `${relatif}/${e.name}`
    if (e.isFile()) await retenirFichier(racine, plafond, chemin, c)
    else if (!e.isDirectory()) continue
    else if (segmentExportValide(e.name)) await parcourirDossier(racine, plafond, chemin, profondeur + 1, c)
    else c.ignores += 1
  }
}

/**
 * Export du référentiel (L4-E06-F01). `instantane` parcourt **uniquement** les dossiers de la liste blanche, sans suivre aucun lien
 * symbolique, sans fichier caché ni temporaire, et ne retient que les chemins admis par `cheminExportValide` ; aucun chemin ne vient d'une
 * saisie. `archiver` calcule les empreintes, écrit `manifeste.yaml` et `LISEZMOI.md` et assemble le zip sous une racine unique.
 */
export class ExportReferentielFichiers implements ExportReferentiel {
  readonly #racine: string
  readonly #plafond: number

  constructor(racine: string, plafondOctets = EXPORT_OCTETS_MAX) {
    this.#racine = racine
    this.#plafond = plafondOctets
  }

  async instantane(): Promise<Result<InstantaneExport, ErreurExport>> {
    const collecte: CollecteExport = { retenus: [], ignores: 0, total: 0 }
    try {
      for (const dossier of DOSSIERS_ARCHIVE) await parcourirDossier(this.#racine, this.#plafond, dossier, 1, collecte)
    } catch (e) {
      if (e instanceof DepassementVolume) return err({ code: 'volume' })
      throw e
    }
    const { retenus, ignores } = collecte
    const fichiers: FichierExport[] = []
    for (const r of retenus) {
      // Un fichier disparu entre le parcours et la lecture (modification hors application) est écarté.
      const contenu = await readFile(r.complet).catch(() => undefined)
      if (contenu !== undefined) fichiers.push({ chemin: r.chemin, contenu: new Uint8Array(contenu) })
    }
    return ok({ fichiers, ignores })
  }

  async archiver(instantane: InstantaneExport, meta: { genereLe: string; generePar: string }): Promise<ArchiveExport> {
    // Défense en profondeur : un chemin non admis n'entre jamais dans le zip, même si l'instantané en portait un.
    const valides = instantane.fichiers.filter((f) => cheminExportValide(f.chemin))
    const manifeste = construireManifeste({
      ...meta,
      ignores: instantane.ignores + (instantane.fichiers.length - valides.length),
      fichiers: valides.map((f) => ({ chemin: f.chemin, taille: f.contenu.length, sha256: createHash('sha256').update(f.contenu).digest('hex') })),
    })
    const encoder = (t: string): Uint8Array => new Uint8Array(Buffer.from(t, 'utf8'))
    const racine = racineArchive(meta.genereLe.slice(0, 10))
    const mtime = Date.parse(meta.genereLe)
    const options = (niveau: 0 | 6) => ({ level: niveau, mtime: Number.isNaN(mtime) ? new Date('2026-01-01T00:00:00Z') : new Date(mtime) })
    const zippable: Zippable = {
      [`${racine}/LISEZMOI.md`]: [encoder(texteLisezMoi(manifeste)), options(6)],
      [`${racine}/manifeste.yaml`]: [encoder(stringify(versSnakeCase(manifeste), { schema: 'core', lineWidth: 0 })), options(6)],
    }
    for (const f of valides) zippable[`${racine}/${f.chemin}`] = [f.contenu, options(estTexte(f.chemin) ? 6 : 0)]
    return { contenu: zipSync(zippable), manifeste }
  }
}

