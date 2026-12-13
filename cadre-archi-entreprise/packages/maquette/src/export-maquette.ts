import { zipSync, type Zippable } from 'fflate'
import { stringify } from 'yaml'
import { construireManifeste, DOSSIER_EXPORT_PAR_TYPE, ok, TYPES_OBJET, type Result } from '@cadre/domaine'
import type { ArchiveExport, DepotObjets, ErreurExport, ExportReferentiel, FichierExport, InstantaneExport } from '@cadre/application'
// Sans `node:` : seuls `format.ts` (YAML) et `casse.ts` sont importés, pas l'index de l'adaptateur de fichiers.
import { serialiser } from '../../adaptateurs/fichiers/src/format.ts'
import { versSnakeCase } from '../../adaptateurs/fichiers/src/casse.ts'

const encodeur = new TextEncoder()

/** SHA-256 hexadécimal par WebCrypto (navigateur et Node). */
const sha256 = async (octets: Uint8Array): Promise<string> =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(octets))), (o) => o.toString(16).padStart(2, '0')).join('')

/**
 * Export du référentiel pour la maquette : mêmes fichiers (un `.md` par objet, via `serialiser` du vrai adaptateur), même manifeste (`construireManifeste`),
 * même zip que `ExportReferentielFichiers`, mais lus dans le dépôt en mémoire. Il sert la sauvegarde d'avant chargement et l'export complet ; aucune logique métier ici.
 */
export class ExportReferentielMaquette implements ExportReferentiel {
  readonly #depot: DepotObjets

  constructor(depot: DepotObjets) {
    this.#depot = depot
  }

  async instantane(): Promise<Result<InstantaneExport, ErreurExport>> {
    const fichiers: FichierExport[] = []
    for (const type of TYPES_OBJET) {
      for (const o of await this.#depot.lister(type)) fichiers.push({ chemin: `${DOSSIER_EXPORT_PAR_TYPE[type]}/${o.id}.md`, contenu: encodeur.encode(serialiser(o)) })
    }
    return ok({ fichiers, ignores: 0 })
  }

  async archiver(instantane: InstantaneExport, meta: { readonly genereLe: string; readonly generePar: string }): Promise<ArchiveExport> {
    const manifeste = construireManifeste({
      ...meta,
      ignores: instantane.ignores,
      fichiers: await Promise.all(instantane.fichiers.map(async (f) => ({ chemin: f.chemin, taille: f.contenu.length, sha256: await sha256(f.contenu) }))),
    })
    const racine = `cadre-export-${meta.genereLe.slice(0, 10)}`
    const zippable: Zippable = { [`${racine}/manifeste.yaml`]: encodeur.encode(stringify(versSnakeCase(manifeste), { schema: 'core', lineWidth: 0 })) }
    for (const f of instantane.fichiers) zippable[`${racine}/${f.chemin}`] = f.contenu
    return { contenu: zipSync(zippable), manifeste }
  }
}
