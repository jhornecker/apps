import { CibleDependance, err, LotIniId, MOTIF_MAX, ok, SourceDependance, type Decision, type Initiative, type Result } from '@cadre/domaine'
import { autoriser } from '../securite/autoriser.ts'
import { charger, creerAvecId, enEcriture, prochainId, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { roleSurObjet } from './modifier-objet.ts'

export type EntreeProposerDerogationDependance = {
  /** Lot (`INI-009-L2`) ou initiative dont l'alerte serait classée. */
  source: string
  /** Dépendance visée (sa cible telle que déclarée) ; absente : toutes les dépendances de la source. */
  dependance?: string | null | undefined
  /** Pourquoi l'écart est assumé : obligatoire, repris dans le corps de la décision. */
  motif: string
}

/**
 * Propose une décision de **dérogation** qui, acceptée, classe l'alerte d'une dépendance pour le lot cité (RG-DEP-04). Crée la décision
 * en brouillon (instance par défaut du type, comité du portefeuille), avec le lien `deroge` ; un humain la soumet puis le décideur
 * l'accepte (`deciderAdr`). **Aucun effet écrit** : l'alerte est classée à la lecture par les dérogations acceptées. Refus : source
 * ou dépendance inconnue, dérogation déjà ouverte pour le même couple, motif vide, rôle.
 */
export const proposerDerogationDependance =
  (deps: DepsEcriture) =>
  async (entree: EntreeProposerDerogationDependance): Promise<Result<Decision, ErreurCommande>> => {
    const source = SourceDependance.safeParse(entree.source)
    if (!source.success) return err(validation('source', 'id_invalide'))
    const dependance = entree.dependance === undefined || entree.dependance === null ? { success: true as const, data: null } : CibleDependance.safeParse(entree.dependance)
    if (!dependance.success) return err(validation('dependance', 'id_invalide'))
    const motif = entree.motif.trim()
    if (motif === '' || motif.length > MOTIF_MAX) return err(validation('motif', motif === '' ? 'requis' : 'trop_long'))
    const idSource = source.data
    const initiativeId = (LotIniId.safeParse(idSource).success ? idSource.slice(0, idSource.lastIndexOf('-L')) : idSource)
    const acces = autoriser(deps, 'proposerDerogationDependance', initiativeId)
    if (!acces.ok) return acces
    const auteur = acces.valeur
    return enEcriture(async () => {
      const lue = await charger(deps.depot, initiativeId, 'initiative')
      if (!lue.ok) return lue
      const ini: Initiative = lue.valeur
      if (!roleSurObjet(ini, auteur)) {
        deps.journal.refus({ utilisateur: auteur.id, usecase: 'proposerDerogationDependance', raison: 'role_insuffisant', objet: ini.id })
        return err({ code: 'non_autorise', usecase: 'proposerDerogationDependance' })
      }
      const liens = LotIniId.safeParse(idSource).success ? (ini.lots.find((l) => l.id === idSource)?.liens ?? null) : ini.liens
      if (liens === null) return err({ code: 'objet_introuvable', id: idSource })
      const declarees = liens.filter((l) => l.type === 'depend_de')
      if (declarees.length === 0 || (dependance.data !== null && !declarees.some((l) => l.cible === dependance.data))) return err({ code: 'objet_introuvable', id: `${idSource}>${dependance.data ?? '*'}` })
      const decisions = (await deps.depot.lister('decision')).filter((o): o is Decision => o.type === 'decision')
      const ouverte = decisions.some((d) => d.typeDecision === 'derogation' && (d.statut === 'brouillon' || d.statut === 'soumise') && d.liens.some((l) => l.type === 'deroge' && l.cible === idSource && l.dependance === dependance.data))
      if (ouverte) return err(validation('source', 'derogation_deja_proposee'))
      const id = await prochainId(deps.depot, 'decision')
      const cible = dependance.data === null ? 'toutes ses dépendances' : dependance.data
      const ecrit = await creerAvecId(
        deps, id,
        {
          id, type: 'decision', typeDecision: 'derogation', statut: 'brouillon', titre: `Dérogation ${idSource} · ${cible}`,
          decideur: 'comite_portefeuille', portefeuille: ini.portefeuille, corps: `## Écart assumé\n\nSource : ${idSource}\nDépendance : ${cible}\n\n## Motif\n\n${motif}\n`,
          liens: [{ type: 'deroge', cible: idSource, dependance: dependance.data }], creeLe: deps.horloge.aujourdhui(), creePar: auteur.id,
        },
        auteur.id,
      )
      return ecrit.ok ? ok(ecrit.valeur as Decision) : ecrit
    })
  }
