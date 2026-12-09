import type { Geste } from '~/utils/notation'

/** Contrats de l'écran des seuils de la notation (maquette 08) tels que le front les lit ; le contrat complet est côté API. */
export type SeuilsApi = {
  prioriteRefonte: { adequationMax: number; utilisateursHaute: number; utilisateursMoyenne: number }
  delaiRevueMois: number
  horizonFinSupportMois: number
  synchronisationAuto: boolean
}
export const CLES_SEUIL = ['adequationMax', 'utilisateursHaute', 'utilisateursMoyenne', 'delaiRevueMois', 'horizonFinSupportMois', 'synchronisationAuto'] as const
export type CleSeuil = (typeof CLES_SEUIL)[number]
export type CleNumerique = Exclude<CleSeuil, 'synchronisationAuto'>

export type EcranSeuilsApi = {
  seuils: SeuilsApi
  defauts: SeuilsApi
  source: 'fichier' | 'defaut'
  erreur: string | null
  modifier: Geste
  synchronisation: { verrouille: boolean; derniere: string | null }
  historique: { le: string; par: string; motif: string | null; changements: { cle: CleSeuil; avant: number | boolean; apres: number | boolean }[] }[]
}
export type EffetSeuilsApi = { haute: number; moyenne: number; basse: number; sansPriorite: number; aRevoir: number; finProche: number }
export type ApercuSeuilsApi = { actuel: EffetSeuilsApi; apercu: EffetSeuilsApi | null; ecart: EffetSeuilsApi | null; erreur: { chemin: string; detail: string } | null }

/** Saisie à plat de l'écran : une valeur par seuil (texte des champs, booléen de l'interrupteur). */
export type SaisieSeuils = Record<CleNumerique, string> & { synchronisationAuto: boolean }

export const saisieDe = (s: SeuilsApi): SaisieSeuils => ({
  adequationMax: String(s.prioriteRefonte.adequationMax),
  utilisateursHaute: String(s.prioriteRefonte.utilisateursHaute),
  utilisateursMoyenne: String(s.prioriteRefonte.utilisateursMoyenne),
  delaiRevueMois: String(s.delaiRevueMois),
  horizonFinSupportMois: String(s.horizonFinSupportMois),
  synchronisationAuto: s.synchronisationAuto,
})

/** Clés modifiées par rapport aux seuils enregistrés (comparaison de textes : aucun calcul). */
export const clesModifiees = (saisie: SaisieSeuils, enregistres: SeuilsApi): CleSeuil[] => {
  const ref = saisieDe(enregistres)
  return CLES_SEUIL.filter((c) => saisie[c] !== ref[c])
}

/** Requête de l'aperçu : les seuils numériques saisis, tels quels (le serveur valide). */
export const requeteApercuSeuils = (saisie: SaisieSeuils): string => {
  const p = new URLSearchParams()
  for (const c of CLES_SEUIL) if (c !== 'synchronisationAuto') p.set(c, saisie[c].trim())
  return `parametrage/notation/apercu?${p.toString()}`
}

/** Corps de `modifierSeuilsNotation` : seules les clés modifiées partent ; un texte non numérique part tel quel et le serveur le refuse. */
export const corpsSeuils = (saisie: SaisieSeuils, cles: readonly CleSeuil[], motif: string): Record<string, unknown> => {
  const n = (c: CleNumerique): number | string => (/^-?\d+$/.test(saisie[c].trim()) ? Number(saisie[c].trim()) : saisie[c])
  const prio = Object.fromEntries((['adequationMax', 'utilisateursHaute', 'utilisateursMoyenne'] as const).filter((c) => cles.includes(c)).map((c) => [c, n(c)]))
  const seuils: Record<string, unknown> = {}
  if (Object.keys(prio).length > 0) seuils['prioriteRefonte'] = prio
  if (cles.includes('delaiRevueMois')) seuils['delaiRevueMois'] = n('delaiRevueMois')
  if (cles.includes('horizonFinSupportMois')) seuils['horizonFinSupportMois'] = n('horizonFinSupportMois')
  if (cles.includes('synchronisationAuto')) seuils['synchronisationAuto'] = saisie.synchronisationAuto
  return { seuils, ...(motif.trim() === '' ? {} : { motif: motif.trim() }) }
}
