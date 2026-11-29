import { refuser } from './refus.ts'

/** Macros refusées : un document qui en porte n'est pas lu (rien n'est exécuté, mais on ne verse pas un fichier piégé). */
export const verifierSansMacros = (noms: readonly string[], typesContenu: string | undefined): void => {
  if (noms.some((n) => /vbaProject/i.test(n))) refuser('macros')
  if (typesContenu === undefined) return refuser('format')
  if (/macroEnabled|vbaProject/i.test(typesContenu)) refuser('macros')
}
