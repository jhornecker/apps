import { CodeParametre, err, ok, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, Tjm, type Result, type SurchargeTjm, type TjmGlobal } from '@cadre/domaine'
import { z } from 'zod'
import type { EcrivainTjm } from '../ports/parametrage-portefeuilles.ts'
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

const courant = async (deps: DepsTjm) => (await deps.portefeuilles?.lire())?.parametrage ?? PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT

/** Définit le TJM global (interne et/ou externe). */
export const definirTjmGlobal =
  (deps: DepsTjm) =>
  async (entree: EntreeDefinirTjmGlobal): Promise<Result<TjmGlobal, ErreurCommande>> => {
    const acces = autoriser(deps, 'definirTjmGlobal')
    if (!acces.ok) return acces
    if (deps.ecrivainTjm === undefined) return err(validation('', 'parametrage_non_modifiable'))
    const lu = EntreeDefinirTjmGlobal.safeParse(entree)
    if (!lu.success) return err(refus(lu.error))
    if (lu.data.interne === undefined && lu.data.externe === undefined) return err(validation('', 'aucun_champ'))
    const { tjm } = await courant(deps)
    const nouveau: TjmGlobal = { interne: lu.data.interne ?? tjm.interne, externe: lu.data.externe ?? tjm.externe }
    await deps.ecrivainTjm.definirTjmGlobal(nouveau)
    return ok(nouveau)
  }

/** Fusionne la saisie avec la surcharge courante ; `null` si rien n'est saisi. */
const fusionner = (propre: SurchargeTjm, d: { interne?: number | null | undefined; externe?: number | null | undefined }): SurchargeTjm | null =>
  d.interne === undefined && d.externe === undefined ? null : { interne: d.interne === undefined ? propre.interne : d.interne, externe: d.externe === undefined ? propre.externe : d.externe }

/** Définit la surcharge d'un portefeuille. */
export const definirTjmPortefeuille =
  (deps: DepsTjm) =>
  async (entree: EntreeDefinirTjmPortefeuille): Promise<Result<SurchargeTjm, ErreurCommande>> => {
    const acces = autoriser(deps, 'definirTjmPortefeuille')
    if (!acces.ok) return acces
    if (deps.ecrivainTjm === undefined) return err(validation('', 'parametrage_non_modifiable'))
    const lu = EntreeDefinirTjmPortefeuille.safeParse(entree)
    if (!lu.success) return err(refus(lu.error))
    const existant = (await courant(deps)).portefeuilles.find((p) => p.code === lu.data.code)
    if (existant === undefined) return err({ code: 'objet_introuvable', id: lu.data.code })
    const nouveau = fusionner({ interne: existant.tjmInterne, externe: existant.tjmExterne }, lu.data)
    if (nouveau === null) return err(validation('', 'aucun_champ'))
    if (!(await deps.ecrivainTjm.definirTjmPortefeuille(lu.data.code, nouveau))) return err({ code: 'objet_introuvable', id: lu.data.code })
    return ok(nouveau)
  }

/** Définit la surcharge d'une équipe déclarée (active ou non). */
export const definirTjmEquipe =
  (deps: DepsTjm) =>
  async (entree: EntreeDefinirTjmEquipe): Promise<Result<SurchargeTjm, ErreurCommande>> => {
    const acces = autoriser(deps, 'definirTjmEquipe')
    if (!acces.ok) return acces
    if (deps.ecrivainTjm === undefined) return err(validation('', 'parametrage_non_modifiable'))
    const lu = EntreeDefinirTjmEquipe.safeParse(entree)
    if (!lu.success) return err(refus(lu.error))
    const existante = (await courant(deps)).equipes.find((e) => e.code === lu.data.code)
    if (existante === undefined) return err({ code: 'objet_introuvable', id: lu.data.code })
    const nouveau = fusionner({ interne: existante.tjmInterne, externe: existante.tjmExterne }, lu.data)
    if (nouveau === null) return err(validation('', 'aucun_champ'))
    if (!(await deps.ecrivainTjm.definirTjmEquipe(lu.data.code, nouveau))) return err({ code: 'objet_introuvable', id: lu.data.code })
    return ok(nouveau)
  }
