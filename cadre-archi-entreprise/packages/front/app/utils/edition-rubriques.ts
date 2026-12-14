import type { ChampEdition } from '~/utils/edition'

/**
 * Formulaire « Modifier » d'une initiative en quatre rubriques (UX-E20, décisions I3 et I5) : identité, rattachement, calendrier, coût et valeur.
 * Les champs que Cadre calcule (taille, charge, accompagnement, fin, échéance) ne sont plus saisis ; l'horizon de la valeur et la devise
 * (fixée à l'euro) non plus. Le serveur garde tous ces champs : la rubrique ne change que ce que l'on montre à saisir.
 */
export type RubriqueFormulaire = { cle: string; champs: readonly ChampEdition[] }

const RUBRIQUES_INITIATIVE: readonly { cle: string; champs: readonly string[] }[] = [
  { cle: 'identite', champs: ['titre', 'categorie', 'origine', 'corps'] },
  { cle: 'rattachement', champs: ['portefeuille', 'porteur', 'sponsor', 'tags'] },
  { cle: 'calendrier', champs: ['dateSouhaitee', 'dureeTrimestres'] },
  { cle: 'cout', champs: ['valeur.cout.build', 'valeur.cout.runAnnuel', 'confiance', 'valeur.valeurAttendue'] },
]
/** Champs calculés ou fixés : montrés en lecture (encart « Calculé par Cadre »), jamais saisis. */
export const CHAMPS_CALCULES_INITIATIVE = ['taille', 'chargeJh', 'accompagnementPct'] as const

export const rubriquesInitiative = (champs: readonly ChampEdition[]): readonly RubriqueFormulaire[] =>
  RUBRIQUES_INITIATIVE
    .map((r) => ({ cle: r.cle, champs: r.champs.flatMap((cle) => champs.filter((c) => c.cle === cle)) }))
    .filter((r) => r.champs.length > 0)

/** Fin d'une initiative : début « 2027-T3 » + durée en trimestres → « T4 2027 » (début inclus). Simulé côté maquette ; le serveur reste l'autorité. */
export const finCalculee = (debut: string, duree: string): { trimestre: number; annee: number } | null => {
  const m = /^(\d{4})-T([1-4])$/.exec(debut.trim().toUpperCase())
  const n = Number(duree)
  if (m === null || !Number.isInteger(n) || n < 1) return null
  const rang = Number(m[1]) * 4 + (Number(m[2]) - 1) + (n - 1)
  return { annee: Math.floor(rang / 4), trimestre: (rang % 4) + 1 }
}

/**
 * Calendrier d'une initiative, saisi par le début ou par la fin (UX-E20, décision J6) :
 * - début + durée → fin calculée ; fin + durée → début calculé ;
 * - fin + budget (coût de build) → durée = coût de build ÷ coût trimestriel de l'équipe, arrondie au trimestre supérieur, puis début calculé.
 * SIMULÉ dans la maquette (le serveur n'a pas ce calcul : LLD à écrire) ; sans début retrouvable, la saisie est refusée en disant ce qui manque.
 */
export type ModeCalendrier = 'debut' | 'fin'
export type EntreeCalendrier = { mode: ModeCalendrier; debut: string; fin: string; duree: string; build: string; coutTrimestriel: number | null }
export type ManqueCalendrier = 'debut' | 'fin' | 'duree' | 'cout_equipe' | 'format'
export type SortieCalendrier = { debut: string; fin: string; duree: number | null; origineDuree: 'saisie' | 'budget' | null; manque: ManqueCalendrier | null }

const lire = (texte: string): number | null => {
  const m = /^(\d{4})-T([1-4])$/.exec(texte.trim().toUpperCase())
  return m === null ? null : Number(m[1]) * 4 + (Number(m[2]) - 1)
}
const ecrire = (rang: number): string => `${Math.floor(rang / 4)}-T${(rang % 4) + 1}`
export const libelleTrimestre = (code: string): string => {
  const m = /^(\d{4})-T([1-4])$/.exec(code)
  return m === null ? code : `T${m[2]} ${m[1]}`
}

export const resoudreCalendrier = (e: EntreeCalendrier): SortieCalendrier => {
  const vide = { debut: '', fin: '', duree: null, origineDuree: null } as const
  const dureeSaisie = Number(e.duree)
  const dureeValide = e.duree.trim() !== '' && Number.isInteger(dureeSaisie) && dureeSaisie >= 1
  const build = Number(e.build.replaceAll(/\s/g, ''))
  let duree: number | null = dureeValide ? dureeSaisie : null
  let origine: SortieCalendrier['origineDuree'] = dureeValide ? 'saisie' : null
  if (e.mode === 'debut') {
    const d = lire(e.debut)
    if (e.debut.trim() === '') return { ...vide, manque: 'debut' }
    if (d === null) return { ...vide, manque: 'format' }
    if (duree === null) return { ...vide, debut: e.debut.trim().toUpperCase(), manque: 'duree' }
    return { debut: ecrire(d), fin: ecrire(d + duree - 1), duree, origineDuree: origine, manque: null }
  }
  const f = lire(e.fin)
  if (e.fin.trim() === '') return { ...vide, manque: 'fin' }
  if (f === null) return { ...vide, manque: 'format' }
  if (duree === null && Number.isFinite(build) && build > 0) {
    if (e.coutTrimestriel === null || e.coutTrimestriel <= 0) return { ...vide, fin: ecrire(f), manque: 'cout_equipe' }
    duree = Math.ceil(build / e.coutTrimestriel)
    origine = 'budget'
  }
  if (duree === null) return { ...vide, fin: ecrire(f), manque: 'duree' }
  return { debut: ecrire(f - duree + 1), fin: ecrire(f), duree, origineDuree: origine, manque: null }
}
