import { FabriqueGabaritsXlsx } from '@cadre/adaptateur-xlsx'
import { ecrireGabarits } from './gabarits.ts'

// pnpm gabarits [dossier] : écrit les gabarits xlsx rangés par langue (défaut : ./gabarits).
const chemins = await ecrireGabarits(new FabriqueGabaritsXlsx(), process.argv[2] ?? 'gabarits')
for (const c of chemins) console.info(c)
