import { MAX_CARACTERES } from '@cadre/application'
import { Objet, ObjetId } from '@cadre/domaine'
import { z } from 'zod'

/** Plafond du corps d'un appel IA : 200 000 caractères au plus, jusqu'à 4 octets chacun une fois échappés, plus l'enveloppe. */
export const CORPS_MAX_IA = MAX_CARACTERES * 4 + 64 * 1024

export const sortieObjet = Objet
export const sortieAbandon = z.object({ initiative: Objet, decision: Objet })
export const sortieReactivation = z.object({ initiative: Objet })
export const ZIP = 'application/zip'
export const PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
export const optionnel = <T extends z.ZodType>(s: T) => s.optional()
export const nul = <T extends z.ZodType>(x: T) => x.nullable().optional()

export const Id = ObjetId

export const listeCsv = <T extends z.ZodType>(x: T) =>
  z.string().max(2000).transform((texte, ctx) => {
    const lu = z.array(x).max(100).safeParse(texte.split(',').filter((v) => v !== ''))
    if (!lu.success) {
      ctx.addIssue({ code: 'custom', message: 'liste_invalide' })
      return z.NEVER
    }
    return lu.data
  })
