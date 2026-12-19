/**
 * Conversion des technologies vers le suivi automatique endoflife.date (UX-E43 §6). À blanc par défaut.
 * Usage : `pnpm --filter @cadre/api migrer:technologies <répertoire-du-référentiel> [--appliquer]`
 * Lit la liste officielle et les produits concernés sur endoflife.date (lecture seule, mêmes garde-fous que la synchronisation).
 */
import { resolve } from 'node:path'
import { SourceCycleDeVieEndoflife } from '@cadre/adaptateur-cycle-de-vie'
import { DepotFichiers } from '@cadre/adaptateur-fichiers'
import { afficherRapportConversion, convertirTechnologies } from '../src/migrer-technologies-endoflife.ts'
import { creerHorlogeSysteme, FUSEAU_PAR_DEFAUT, fuseauValide } from '../src/horloge.ts'

const args = process.argv.slice(2)
const appliquer = args.includes('--appliquer')
const racine = args.find((a) => !a.startsWith('--')) ?? process.env['CADRE_REFERENTIEL']
if (racine === undefined || racine === '' || args.some((a) => a.startsWith('--') && a !== '--appliquer')) {
  console.error('Usage : pnpm --filter @cadre/api migrer:technologies <répertoire-du-référentiel> [--appliquer]')
  process.exit(1)
}
const fuseau = process.env['CADRE_FUSEAU_HORAIRE'] ?? FUSEAU_PAR_DEFAUT
const horloge = creerHorlogeSysteme(fuseauValide(fuseau) ? fuseau : FUSEAU_PAR_DEFAUT)
const dossier = resolve(process.env['INIT_CWD'] ?? process.cwd(), racine)
const resultat = await convertirTechnologies(new DepotFichiers(dossier, horloge), new SourceCycleDeVieEndoflife(), horloge.aujourdhui(), appliquer)
afficherRapportConversion(resultat, appliquer, (l) => console.info(l))
