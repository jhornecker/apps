import { horlogeSysteme } from './horloge.ts'
import { executerMigration } from './migrer.ts'

// pnpm migrer <référentiel> [--a-blanc] [--index <fichier>] : migre un référentiel vers le modèle du lot 4 (idempotent, journalisé).
process.exitCode = await executerMigration(process.argv.slice(2), horlogeSysteme, { info: (l) => console.info(l), erreur: (l) => console.error(l) }, process.env)
