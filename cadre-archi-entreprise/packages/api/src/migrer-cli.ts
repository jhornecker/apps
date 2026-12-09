import { creerHorlogeSysteme, FUSEAU_PAR_DEFAUT, fuseauValide } from './horloge.ts'
import { executerMigration } from './migrer.ts'

// pnpm migrer <référentiel> [--a-blanc] [--index <fichier>] : migre un référentiel vers le modèle du lot 4 (idempotent, journalisé).
const fuseau = process.env['CADRE_FUSEAU_HORAIRE'] ?? FUSEAU_PAR_DEFAUT
process.exitCode = await executerMigration(process.argv.slice(2), creerHorlogeSysteme(fuseauValide(fuseau) ? fuseau : FUSEAU_PAR_DEFAUT), { info: (l) => console.info(l), erreur: (l) => console.error(l) }, process.env)
