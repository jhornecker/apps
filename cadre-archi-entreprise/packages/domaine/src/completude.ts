import { QUESTIONS_QUALIFICATION, type Initiative, type Qualification } from './objets/initiative.ts'

/** Réponses validées par un humain, sur les 10 questions. Un chiffre indicatif : il ne bloque jamais une étape. */
export const calculerCompletude = (qualification: Qualification): number =>
  QUESTIONS_QUALIFICATION.filter((q) => qualification[q].valide && qualification[q].reponse !== null).length

/** Renvoie l'initiative avec sa complétude recalculée. */
export const avecCompletude = (initiative: Initiative): Initiative => ({
  ...initiative,
  completude: calculerCompletude(initiative.qualification),
})
