// Génère `src/jeu.json` : le jeu fictif de la maquette, lu depuis `seeds/referentiel/` par le vrai lecteur de fichiers (mêmes schémas, mêmes conversions).
// Usage : `pnpm --filter @cadre/maquette jeu:generer` (à relancer quand les seeds changent ; un test compare le fichier aux seeds).
import { readFile, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { DepotFichiers, versCamelCase } from '../../adaptateurs/fichiers/src/index.ts'
import { ParametragePerimetres, ParametragePortefeuilles, TYPES_OBJET, type Objet } from '@cadre/domaine'
import { parse } from 'yaml'
import { designeeMaquette } from '../src/donnees-utilisateurs.ts'

const SEEDS = fileURLToPath(new URL('../../../seeds/referentiel', import.meta.url))

/**
 * Personnes désignées du jeu (LLD annuaire-partout-suite § 2.3) : celles qui valent un identifiant de l'annuaire de la maquette passent en forme
 * `{ annuaire: id }` ; un texte libre (direction, nom externe) reste un texte. Seuls les champs déjà typés `PersonneDesignee` sont touchés.
 */
export const personnesEnAnnuaire = (objet: Objet): Objet => {
  switch (objet.type) {
    case 'enjeu':
    case 'initiative':
      return { ...objet, porteur: designeeMaquette(objet.porteur) } as Objet
    case 'nc':
      return { ...objet, responsable: designeeMaquette(objet.responsable) } as Objet
    case 'capacite':
      return { ...objet, responsableMetier: designeeMaquette(objet.responsableMetier) } as Objet
    case 'decision':
      return { ...objet, decideur: designeeMaquette(objet.decideur), taches: objet.taches.map((t) => ({ ...t, responsable: designeeMaquette(t.responsable) })) } as Objet
    case 'application':
      return { ...objet, responsableMetier: designeeMaquette(objet.responsableMetier), responsableIt: designeeMaquette(objet.responsableIt) } as Objet
    case 'instance':
      return { ...objet, membres: objet.membres.map((m) => designeeMaquette(m)), actions: objet.actions.map((a) => ({ ...a, responsable: designeeMaquette(a.responsable) })) } as Objet
    default:
      return objet
  }
}

/** `racine` : dossier du jeu à lire (par défaut `seeds/referentiel/` ; les tests passent la sortie du générateur). */
export const lireJeu = async (racine = SEEDS): Promise<{ objets: Objet[]; portefeuilles: unknown; perimetres: unknown }> => {
  const depot = new DepotFichiers(racine, { maintenant: () => '2026-11-29T10:00:00.000Z', aujourdhui: () => '2026-11-29' })
  const objets: Objet[] = []
  for (const type of TYPES_OBJET) objets.push(...(await depot.lister(type)))
  // Enjeux en OKR : les stratégiques des seeds et le rattachement des enjeux d'origine sont retirés du jeu. La maquette crée ses propres
  // stratégiques (scénario Enjeux) et garde les dix enjeux d'origine « non rattachés », comme après la migration.
  const sansStrategique = objets.filter((o) => !(o.type === 'enjeu' && o.niveau === 'strategique'))
  objets.splice(0, objets.length, ...sansStrategique.map((o) => personnesEnAnnuaire(o.type === 'enjeu' ? { ...o, liens: o.liens.filter((l) => l.type !== 'repond_a') } : o)))
  // Équipes : la maquette a son propre registre (scénario Équipes, rejoué par les vraies commandes) ; celles des seeds sont retirées du jeu pour ne pas
  // s'y ajouter (la capacité staffée de la Roadmap compterait deux fois chaque portefeuille).
  const portefeuilles = { ...ParametragePortefeuilles.parse(versCamelCase(parse(await readFile(`${racine}/parametrage/portefeuilles.yaml`, 'utf8')))), equipes: [] }
  // Périmètres du Flash (`parametrage/perimetres.yaml`) : un manager du portefeuille Digital, un directeur « Direction commerciale ».
  const perimetres = ParametragePerimetres.parse(parse(await readFile(`${racine}/parametrage/perimetres.yaml`, 'utf8')))
  return { objets, portefeuilles, perimetres }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const jeu = await lireJeu()
  await writeFile(fileURLToPath(new URL('../src/jeu.json', import.meta.url)), `${JSON.stringify(jeu)}\n`)
  console.info(`${String(jeu.objets.length)} objets écrits`)
}
