import { err, ok, ResultatCle, type Enjeu, type Result } from '@cadre/domaine'
import { z } from 'zod'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

/** Champs d'un résultat clé que l'appelant fournit : l'ID (`KR-n`) et `misAJourLe` sont posés par le code. */
const ChampsResultat = z.strictObject({
  libelle: ResultatCle.shape.libelle,
  mode: ResultatCle.shape.mode,
  unite: ResultatCle.shape.unite.optional(),
  depart: ResultatCle.shape.depart.optional(),
  actuel: ResultatCle.shape.actuel.optional(),
  cible: ResultatCle.shape.cible.optional(),
  echeance: ResultatCle.shape.echeance.optional(),
  calcul: ResultatCle.shape.calcul.optional(),
})
export type ChampsResultatCle = z.input<typeof ChampsResultat>
const ChampsModification = ChampsResultat.partial()

export type EntreeAjouterResultatCle = { enjeu: string } & ChampsResultatCle
export type EntreeModifierResultatCle = { enjeu: string; resultat: string } & { [K in keyof ChampsResultatCle]?: ChampsResultatCle[K] | undefined }
export type EntreeRetirerResultatCle = { enjeu: string; resultat: string }

const prochainIdResultat = (enjeu: Enjeu): string => `KR-${enjeu.resultatsCles.reduce((m, r) => Math.max(m, Number(r.id.slice(3))), 0) + 1}`

/** Un mode `calcule` ne stocke jamais de valeur actuelle ; un `jalon` est toujours en nombre. */
const normaliser = (r: ResultatCle): ResultatCle => ({
  ...r,
  actuel: r.mode === 'calcule' ? null : r.actuel,
  unite: r.mode === 'jalon' ? 'nombre' : r.unite,
  depart: r.mode === 'jalon' ? null : r.depart,
  calcul: r.mode === 'calcule' ? r.calcul : null,
})

const sur = async (deps: DepsEcriture, usecase: 'ajouterResultatCle' | 'modifierResultatCle' | 'retirerResultatCle', id: string, transformer: (e: Enjeu, aujourdhui: string) => Result<readonly ResultatCle[], ErreurCommande>): Promise<Result<Enjeu, ErreurCommande>> => {
  const acces = autoriser(deps, usecase, id)
  if (!acces.ok) return acces
  return enEcriture(async () => {
    const lu = await charger(deps.depot, id, 'enjeu')
    if (!lu.ok) return lu
    const enjeu = lu.valeur
    if (enjeu.niveau !== 'operationnel') return err(validation('enjeu', 'resultat_sur_strategique'))
    if (enjeu.statut === 'abandonne') return err({ code: 'etat_incompatible', id: enjeu.id, statut: enjeu.statut })
    const apres = transformer(enjeu, deps.horloge.aujourdhui())
    if (!apres.ok) return apres
    const ecrit = await enregistrer(deps, { ...enjeu, resultatsCles: apres.valeur }, acces.valeur.id)
    return ecrit.ok ? ok(ecrit.valeur as Enjeu) : ecrit
  })
}

const lireChamps = <S extends typeof ChampsResultat | typeof ChampsModification>(schema: S, entree: object): Result<z.output<S>, ErreurCommande> => {
  const lu = schema.safeParse(Object.fromEntries(Object.entries(entree).filter(([, v]) => v !== undefined)))
  if (lu.success) return ok(lu.data as z.output<S>)
  const [probleme] = lu.error.issues
  return err(validation(probleme?.path.join('.') ?? '', probleme?.message ?? 'invalide'))
}

/** Ajoute un résultat clé à un enjeu opérationnel (5 au plus, RG-ENJ-04) ; `misAJourLe` est posé si une valeur actuelle est donnée. */
export const ajouterResultatCle =
  (deps: DepsEcriture) =>
  async (entree: EntreeAjouterResultatCle): Promise<Result<Enjeu, ErreurCommande>> => {
    const { enjeu, ...champs } = entree
    const lus = lireChamps(ChampsResultat, champs)
    if (!lus.ok) return lus
    return sur(deps, 'ajouterResultatCle', enjeu, (e, jour) => {
      const brut = ResultatCle.safeParse({ ...lus.valeur, id: prochainIdResultat(e), misAJourLe: lus.valeur.actuel === undefined || lus.valeur.actuel === null || lus.valeur.mode === 'calcule' ? null : jour })
      if (!brut.success) return err(validation(`resultat.${brut.error.issues[0]?.path.join('.') ?? ''}`, brut.error.issues[0]?.message ?? 'invalide'))
      return ok([...e.resultatsCles, normaliser(brut.data)])
    })
  }

/** Modifie un résultat clé ; `misAJourLe` est reposé quand la valeur actuelle change. L'ID ne change jamais. */
export const modifierResultatCle =
  (deps: DepsEcriture) =>
  async (entree: EntreeModifierResultatCle): Promise<Result<Enjeu, ErreurCommande>> => {
    const { enjeu, resultat, ...champs } = entree
    const lus = lireChamps(ChampsModification, champs)
    if (!lus.ok) return lus
    // Les valeurs par défaut du schéma ne doivent pas écraser ce qui n'est pas fourni.
    const fournis = Object.fromEntries(Object.entries(lus.valeur).filter(([cle]) => (champs as Record<string, unknown>)[cle] !== undefined)) as typeof lus.valeur
    return sur(deps, 'modifierResultatCle', enjeu, (e, jour) => {
      const avant = e.resultatsCles.find((r) => r.id === resultat)
      if (avant === undefined) return err({ code: 'objet_introuvable', id: resultat })
      const fusion = { ...avant, ...fournis }
      const actuelChange = fusion.mode !== 'calcule' && fusion.actuel !== avant.actuel
      const brut = ResultatCle.safeParse({ ...fusion, misAJourLe: actuelChange ? (fusion.actuel === null ? null : jour) : avant.misAJourLe })
      if (!brut.success) return err(validation(`resultat.${brut.error.issues[0]?.path.join('.') ?? ''}`, brut.error.issues[0]?.message ?? 'invalide'))
      return ok(e.resultatsCles.map((r) => (r.id === resultat ? normaliser(brut.data) : r)))
    })
  }

/** Retire un résultat clé (son ID n'est pas réutilisé tant qu'un plus grand existe). */
export const retirerResultatCle =
  (deps: DepsEcriture) =>
  async (entree: EntreeRetirerResultatCle): Promise<Result<Enjeu, ErreurCommande>> =>
    sur(deps, 'retirerResultatCle', entree.enjeu, (e) => {
      if (!e.resultatsCles.some((r) => r.id === entree.resultat)) return err({ code: 'objet_introuvable', id: entree.resultat })
      return ok(e.resultatsCles.filter((r) => r.id !== entree.resultat))
    })
