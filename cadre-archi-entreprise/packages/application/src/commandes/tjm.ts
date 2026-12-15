import { CodeParametre, err, ok, Tjm, type Result, type SurchargeTjm, type TjmGlobal } from '@cadre/domaine'
import { z } from 'zod'
import type { DemandeTjm, EcrivainTjm } from '../ports/parametrage-portefeuilles.ts'
import { autoriser } from '../securite/autoriser.ts'
import { validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// UX-E34 : saisie des TJM interne et externe dans le Paramétrage (LLD `docs/lld/tjm-parametrage.md` § 5). Trois niveaux : global, portefeuille, équipe. Architecte seulement.
// Les écritures ne valident que les bornes (`Tjm` : entier de 1 à 99 999) : modifier un TJM change les j/h et ETP des exercices ouverts, c'est voulu.

export type DepsTjm = DepsEcriture & { ecrivainTjm?: EcrivainTjm | undefined }

/** Global : `interne` et `externe` facultatifs (absent = inchangé) ; le global ne s'efface pas. */
export const EntreeDefinirTjmGlobal = z.strictObject({ interne: Tjm.optional(), externe: Tjm.optional() })
export type EntreeDefinirTjmGlobal = z.input<typeof EntreeDefinirTjmGlobal>

/** Surcharge : absent = inchangé, `null` = hérite (la clé est retirée du fichier). */
export const EntreeDefinirTjmPortefeuille = z.strictObject({ code: CodeParametre, interne: Tjm.nullable().optional(), externe: Tjm.nullable().optional() })
export type EntreeDefinirTjmPortefeuille = z.input<typeof EntreeDefinirTjmPortefeuille>
export const EntreeDefinirTjmEquipe = EntreeDefinirTjmPortefeuille
export type EntreeDefinirTjmEquipe = EntreeDefinirTjmPortefeuille

const refus = (e: z.ZodError): ErreurCommande => validation(e.issues[0]?.path.join('.') ?? '', 'valeur_invalide')

/** Erreurs de l'adaptateur qui signifient « fichier de Paramétrage inutilisable » : refus métier (rien n'est écrit), jamais un 500. Toute autre exception remonte. */
const ECHECS_PARAMETRAGE = new Set(['yaml_invalide', 'parametrage_invalide', 'chemin_refuse'])
const ecrire = async <T>(action: () => Promise<T>): Promise<Result<T, ErreurCommande>> => {
  try {
    return ok(await action())
  } catch (e) {
    if (e instanceof Error && ECHECS_PARAMETRAGE.has(e.message)) return err(validation('', 'parametrage_non_modifiable'))
    throw e
  }
}

/** Définit le TJM global (interne et/ou externe) : fusion faite par l'adaptateur, sous la file d'écriture. */
export const definirTjmGlobal =
  (deps: DepsTjm) =>
  async (entree: EntreeDefinirTjmGlobal): Promise<Result<TjmGlobal, ErreurCommande>> => {
    const acces = autoriser(deps, 'definirTjmGlobal')
    if (!acces.ok) return acces
    if (deps.ecrivainTjm === undefined) return err(validation('', 'parametrage_non_modifiable'))
    const lu = EntreeDefinirTjmGlobal.safeParse(entree)
    if (!lu.success) return err(refus(lu.error))
    if (lu.data.interne === undefined && lu.data.externe === undefined) return err(validation('', 'aucun_champ'))
    const ecrivain = deps.ecrivainTjm
    const { interne, externe } = lu.data
    return ecrire(() => ecrivain.definirTjmGlobal({ interne, externe }))
  }

type Surcharger = (ecrivain: EcrivainTjm) => (code: string, tjm: DemandeTjm) => Promise<SurchargeTjm | null>

const surcharge = (nom: 'definirTjmPortefeuille' | 'definirTjmEquipe', choisir: Surcharger) =>
  (deps: DepsTjm) =>
  async (entree: EntreeDefinirTjmPortefeuille): Promise<Result<SurchargeTjm, ErreurCommande>> => {
    const acces = autoriser(deps, nom)
    if (!acces.ok) return acces
    const ecrivain = deps.ecrivainTjm
    if (ecrivain === undefined) return err(validation('', 'parametrage_non_modifiable'))
    const lu = EntreeDefinirTjmPortefeuille.safeParse(entree)
    if (!lu.success) return err(refus(lu.error))
    const { code, interne, externe } = lu.data
    if (interne === undefined && externe === undefined) return err(validation('', 'aucun_champ'))
    const ecriture = await ecrire(() => choisir(ecrivain)(code, { interne, externe }))
    if (!ecriture.ok) return ecriture
    return ecriture.valeur === null ? err({ code: 'objet_introuvable', id: code }) : ok(ecriture.valeur)
  }

/** Définit la surcharge d'un portefeuille. Absent = inchangé, `null` = hérite ; fusion sous la file d'écriture de l'adaptateur. */
export const definirTjmPortefeuille = surcharge('definirTjmPortefeuille', (e) => (c, t) => e.definirTjmPortefeuille(c, t))

/** Définit la surcharge d'une équipe déclarée (active ou non). */
export const definirTjmEquipe = surcharge('definirTjmEquipe', (e) => (c, t) => e.definirTjmEquipe(c, t))
