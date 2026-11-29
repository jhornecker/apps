import { readFileSync } from 'node:fs'
import { valeur } from '../../domaine/src/valeur.ts'
export const lire = (): string => readFileSync(valeur, 'utf8')
