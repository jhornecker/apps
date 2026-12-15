import {
  apercuChargement, classerCheminJeu, compatibilite, controlerManifeste, doublons, err, LIMITES_CHARGEMENT, ManifesteLu, nomEntreeSur, ok, retirerRacine,
  type ApercuChargement, type CategorieExport, type CodeRejet, type EmpreinteFichier, type RaisonChargementRefuse, type RejetsJeu, type Result,
} from '@cadre/domaine'
import type { FichierArchive, LecteurArchive } from '../../ports/lecteur-archive.ts'
import type { JeuPrepare, Preparation, RemplacementReferentiel } from '../../ports/remplacement-referentiel.ts'
import { sha256Hex } from './sha256.ts'

/** Ports de l'analyse (communs à l'aperçu et au chargement). */
export type PortsAnalyse = { readonly lecteur: LecteurArchive; readonly remplacement: RemplacementReferentiel }

export type AnalyseJeu = {
  readonly apercu: ApercuChargement
  /** Jeu préparé, opaque : à échanger ou à abandonner. */
  readonly jeu: JeuPrepare
  readonly avant: Readonly<Record<CategorieExport, number>>
  readonly apres: Readonly<Record<CategorieExport, number>>
  readonly rejets: RejetsJeu
  readonly liensSansCible: number
  readonly migration: Preparation['migration']
  /** SHA-256 de l'archive reçue. */
  readonly sha256: string
}

/** Refus de l'analyse : la raison, l'empreinte de l'archive (vide si elle n'a pas été lue) et, pour un jeu invalide, le nombre de rejets. */
export type RefusAnalyse = { readonly raison: RaisonChargementRefuse; readonly sha256: string; readonly rejetes?: number }

const NOM_MANIFESTE = 'manifeste.yaml'

const ajouter = (rejets: Partial<Record<CodeRejet, number>>, code: CodeRejet, n = 1): void => {
  if (n > 0) rejets[code] = (rejets[code] ?? 0) + n
}

/**
 * Analyse commune de l'aperçu et du chargement (LLD § 5). Aucune écriture dans le référentiel en service. En cas de refus après la préparation,
 * le jeu préparé est abandonné ; en cas de succès, c'est à l'appelant de l'échanger ou de l'abandonner.
 */
export const analyser = async (ports: PortsAnalyse, octets: Uint8Array, nom: string): Promise<Result<AnalyseJeu, RefusAnalyse>> => {
  if (octets.length > LIMITES_CHARGEMENT.octetsArchive) return err({ raison: 'trop_gros', sha256: '' })
  const sha256 = await sha256Hex(octets)
  const refus = (raison: RaisonChargementRefuse): Result<never, RefusAnalyse> => err({ raison, sha256 })

  const lue = await ports.lecteur.lire(octets, LIMITES_CHARGEMENT)
  if (!lue.ok) return refus(lue.erreur.code)

  // Domaine : noms sûrs (filet : le lecteur les a déjà vérifiés), racine, doublons, classement.
  if (!lue.valeur.fichiers.every((f) => nomEntreeSur(f.chemin))) return refus('archive_dangereuse')
  const sansDossiers = lue.valeur.fichiers.filter((f) => !f.chemin.endsWith('/'))
  const chemins = retirerRacine(sansDossiers.map((f) => f.chemin))
  if (!chemins.ok) return refus(chemins.erreur.code)
  const fichiers: FichierArchive[] = sansDossiers.map((f, i) => ({ ...f, chemin: chemins.valeur[i] ?? f.chemin }))

  const rejets: Partial<Record<CodeRejet, number>> = {}
  const doubles = new Set(doublons(fichiers.map((f) => f.chemin)))
  const dejaVus = new Set<string>()
  const retenus: FichierArchive[] = []
  let manifeste: FichierArchive | undefined
  for (const f of fichiers) {
    if (doubles.has(f.chemin) && dejaVus.has(f.chemin)) {
      ajouter(rejets, 'doublon')
      continue
    }
    dejaVus.add(f.chemin)
    if (f.chemin === NOM_MANIFESTE) {
      manifeste = f
      continue
    }
    const genre = classerCheminJeu(f.chemin)
    if (genre === 'ignore') continue
    if (genre === 'refuse') ajouter(rejets, 'hors_liste')
    else retenus.push(f)
  }
  // La casse ou la normalisation Unicode peuvent distinguer deux chemins que `doublons` rapproche : on compte aussi ceux-là.
  ajouter(rejets, 'doublon', doublons(retenus.map((f) => f.chemin)).length)
  const aPreparer = manifeste === undefined ? retenus : [...retenus, manifeste]

  // Le manifeste est lu par l'adaptateur : une première préparation « identique » le rend, puis on refait la préparation si le jeu est à migrer.
  const premiere = await ports.remplacement.preparer(aPreparer, 'identique')
  if (!premiere.ok) return refus(premiere.erreur.code)
  let preparation = premiere.valeur
  const abandonner = (): Promise<void> => ports.remplacement.abandonner(preparation.jeu)

  if (preparation.manifeste === null) {
    await abandonner()
    return refus('manifeste_absent')
  }
  const lu = ManifesteLu.safeParse(preparation.manifeste)
  if (!lu.success) {
    await abandonner()
    return refus('manifeste_invalide')
  }
  const compat = compatibilite(lu.data)
  if (compat === 'version_plus_recente') {
    await abandonner()
    return refus('version_plus_recente')
  }
  if (compat === 'a_migrer') {
    await abandonner()
    const migree = await ports.remplacement.preparer(aPreparer, 'a_migrer')
    if (!migree.ok) return refus(migree.erreur.code)
    preparation = migree.valeur
  }

  const empreintes: EmpreinteFichier[] = retenus.map((f) => ({ chemin: f.chemin, taille: f.contenu.length, sha256: f.sha256 }))
  const controle = controlerManifeste(lu.data, empreintes)
  if (!controle.ok) {
    await abandonner()
    return refus(controle.erreur.code)
  }
  for (const [code, n] of Object.entries(preparation.rejets) as [CodeRejet, number][]) ajouter(rejets, code, n)
  for (const [code, n] of Object.entries(controle.valeur) as [CodeRejet, number][]) ajouter(rejets, code, n)

  const avant = await ports.remplacement.inventaire()
  const apercu = apercuChargement({ nom, taille: octets.length, avant, apres: preparation.apres, rejets })
  return ok({
    apercu,
    jeu: preparation.jeu,
    avant,
    apres: preparation.apres,
    rejets,
    liensSansCible: preparation.liensSansCible,
    migration: preparation.migration,
    sha256,
  })
}
