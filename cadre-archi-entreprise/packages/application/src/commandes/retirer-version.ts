import { applicationsDeVersion, err, ok, type Application, type Result, type Technologie } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

/** Retire une version du catalogue (UX-E10-F04, RG-TEC-11 ; LLD N4-11) : architecte ; refus `version_utilisee` si une application la cite. */
export const retirerVersion =
  (deps: DepsEcriture) =>
  async (entree: { id: string; cycle: string }): Promise<Result<Technologie, ErreurCommande>> => {
    const acces = autoriser(deps, 'retirerVersion', entree.id)
    if (!acces.ok) return acces
    return enEcriture(async () => {
      const lu = await charger(deps.depot, entree.id, 'technologie')
      if (!lu.ok) return lu
      const tech = lu.valeur
      if (!tech.versions.some((v) => v.cycle === entree.cycle)) return err(validation('cycle', 'version_inconnue'))
      const applications = (await deps.depot.lister('application')).filter((o): o is Application => o.type === 'application')
      if (applicationsDeVersion(applications, tech.id, entree.cycle).length > 0) return err(validation('cycle', 'version_utilisee'))
      const ecrit = await enregistrer(deps, { ...tech, versions: tech.versions.filter((v) => v.cycle !== entree.cycle) }, acces.valeur.id, noteAction('retirerVersion'))
      return ecrit.ok ? ok(ecrit.valeur as Technologie) : ecrit
    })
  }
