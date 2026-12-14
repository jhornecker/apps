import { QUESTIONS_QUALIFICATION, type Initiative, type Qualification } from './objets/initiative.ts'

/** Réponses validées par un humain, sur les 10 questions. Un chiffre indicatif : il ne bloque jamais une étape. */
export const calculerCompletude = (qualification: Qualification): number =>
  QUESTIONS_QUALIFICATION.filter((q) => qualification[q].valide && qualification[q].reponse !== null).length

/** Réponses de qualification que la fiche donne déjà (UX-E20-F08, RG-INI-060) : valeurs brutes, le front traduit la catégorie. */
export type ReponsesDeduites = { readonly sponsor?: string; readonly nature?: string }

/**
 * Réponses déduites : le sponsor (champ `sponsor`) et la nature (code de la catégorie). Jamais stockées : une réponse déduite disparaît dès que
 * l'utilisateur répond à la question (`repondreQualification` range alors la sienne).
 */
export const reponsesDeduites = (i: Pick<Initiative, 'qualification' | 'sponsor' | 'categorie'>): ReponsesDeduites => ({
  ...(i.sponsor !== null && i.qualification.sponsor.reponse === null ? { sponsor: i.sponsor } : {}),
  ...(i.qualification.nature.reponse === null ? { nature: i.categorie } : {}),
})

/** Q4 : une réponse déduite non remplacée compte comme une réponse validée (la donnée vient de la fiche). */
export const completudeInitiative = (i: Pick<Initiative, 'qualification' | 'sponsor' | 'categorie'>): number =>
  calculerCompletude(i.qualification) + Object.keys(reponsesDeduites(i)).length

/** Renvoie l'initiative avec sa complétude recalculée (réponses validées + déduites non remplacées). */
export const avecCompletude = (initiative: Initiative): Initiative => ({
  ...initiative,
  completude: completudeInitiative(initiative),
})
