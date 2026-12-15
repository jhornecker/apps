import { AppId, DateIso, err, GraviteNc, ok, PersonneDesignee, RegId, type Application, type Nc, type Result } from '@cadre/domaine'
import { extensionsActives } from '../extensions.ts'
import { autoriser } from '../securite/autoriser.ts'
import { charger, creerAvecId, enEcriture, enregistrer, noteAction, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// Non-conformités depuis les verdicts de l'application (UX-E19-F03, LLD docs/lld/UX-E19.md § 3.1) : la gravité se choisit à l'ouverture.

export type EntreeOuvrirNcDepuisVerdict = {
  id: string
  gravite: string
  regles?: readonly string[] | undefined
  /** Responsable et échéance posés d'emblée sur chaque NC ouverte : la fenêtre d'ouverture les demande, plus de retour par « Modifier ». */
  responsable?: PersonneDesignee | null | undefined
  echeance?: string | null | undefined
}
export type SortieOuvrirNcDepuisVerdict = { application: Application; nc: Nc[] }

const TITRE_MAX = 200

/** Corps de la NC : l'explication et la preuve du verdict, en données relues (aucune instruction n'y est suivie). */
const corpsNc = (app: Application, v: Application['conformite']['verdicts'][number]): string =>
  [
    `Non-conformité relevée sur la fiche de ${app.id}.`,
    ...(v.explication === null ? [] : ['', v.explication]),
    ...(v.preuve === null ? [] : ['', `Preuve : ${v.preuve.source}${v.preuve.repere === null ? '' : ` (${v.preuve.repere})`}`, ...(v.preuve.extrait === null ? [] : [`> ${v.preuve.extrait}`])]),
  ].join('\n')

/**
 * Ouvre une NC par verdict « non conforme » sans NC (ou par règle citée) : NC `ouverte`, source `notation`, gravité choisie, liens `viole`
 * (règle) et `concerne` (application) ; l'ID est noté dans le verdict. Refus `aucune_nc_a_creer`. Une NC appartient à l'extension
 * Architecture (`extension_inactive`). L'application est enregistrée après chaque NC : une relance après une interruption ne crée pas de doublon.
 */
export const ouvrirNcDepuisVerdict =
  (deps: DepsEcriture) =>
  async (entree: EntreeOuvrirNcDepuisVerdict): Promise<Result<SortieOuvrirNcDepuisVerdict, ErreurCommande>> => {
    const acces = autoriser(deps, 'ouvrirNcDepuisVerdict', entree.id)
    if (!acces.ok) return acces
    const par = acces.valeur.id
    if (!AppId.safeParse(entree.id).success) return err(validation('id', 'id_invalide'))
    const gravite = GraviteNc.safeParse(entree.gravite)
    if (!gravite.success) return err(validation('gravite', 'valeur_invalide'))
    if (!extensionsActives(deps).includes('architecture')) return err({ code: 'extension_inactive', extension: 'architecture' })
    const echeance = entree.echeance === undefined || entree.echeance === null ? null : DateIso.safeParse(entree.echeance)
    if (echeance !== null && !echeance.success) return err(validation('echeance', 'valeur_invalide'))
    const responsable = entree.responsable === undefined || entree.responsable === null ? null : PersonneDesignee.safeParse(entree.responsable)
    if (responsable !== null && !responsable.success) return err(validation('responsable', 'valeur_invalide'))
    for (const [i, r] of (entree.regles ?? []).entries()) if (!RegId.safeParse(r).success) return err(validation(`regles.${i}`, 'regle_inconnue'))
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'application')
      if (!lu.ok) return lu
      let courante = lu.valeur
      const visees = entree.regles === undefined ? null : new Set<string>(entree.regles)
      const a_ouvrir = courante.conformite.verdicts.filter((v) => v.niveau === 'non_conforme' && v.nc === null && (visees === null || visees.has(v.regle)))
      if (a_ouvrir.length === 0) return err(validation('verdicts', 'aucune_nc_a_creer'))
      const le = deps.horloge.aujourdhui()
      const creees: Nc[] = []
      for (const v of a_ouvrir) {
        const regle = await deps.depot.lire(v.regle)
        const titreRegle = regle.ok ? regle.valeur.titre : v.regle
        const id = await prochainId(deps.depot, 'nc')
        const ecrit = await creerAvecId(deps, id, {
          id, type: 'nc', statut: 'ouverte', titre: `${titreRegle} (${courante.titre})`.slice(0, TITRE_MAX), gravite: gravite.data, source: 'notation',
          ...(responsable === null ? {} : { responsable: responsable.data }), ...(echeance === null ? {} : { echeance: echeance.data }),
          corps: corpsNc(courante, v), liens: [{ type: 'viole', cible: v.regle }, { type: 'concerne', cible: courante.id }], creeLe: le, creePar: par,
        }, par)
        if (!ecrit.ok) return ecrit
        const nc = ecrit.valeur as Nc
        creees.push(nc)
        // L'ID est noté tout de suite : une interruption entre deux NC ne laisse aucun verdict sans trace de sa NC.
        const verdicts = courante.conformite.verdicts.map((x) => (x.regle === v.regle ? { ...x, nc: nc.id } : x))
        const notee = await enregistrer(deps, { ...courante, conformite: { ...courante.conformite, verdicts } }, par, noteAction('ouvrirNcDepuisVerdict'))
        if (!notee.ok) return notee
        courante = notee.valeur as Application
      }
      return ok({ application: courante, nc: creees })
    })
  }
