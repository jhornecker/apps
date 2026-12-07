import { DateSouhaitee, decalerInitiative, indexDe, lotDeInitiative, type InitiativeScenario, placementsModifiables, placementVersPremierLot, recaleInitiative, sansPlacements, type IniId, type Initiative, type Scenario } from '@cadre/domaine'
import { ecrireObjet, preparer, type DepsEcriture } from './commun.ts'

/** Scénarios dont les placements peuvent suivre l'initiative : tous sauf les archives (historiques). */
const vivants = async (deps: DepsEcriture): Promise<readonly Scenario[]> =>
  (await deps.depot.lister('scenario')).filter((o): o is Scenario => o.type === 'scenario' && o.statut !== 'archive')

/** Applique `transformer` aux scénarios vivants et écrit ceux qui changent (jamais de réécriture à l'identique). Sous le verrou déjà tenu. */
export const synchroniserScenarios = async (
  deps: DepsEcriture,
  auteur: string,
  concerne: (s: Scenario) => boolean,
  transformer: (s: Scenario) => Scenario,
): Promise<number> => {
  let ecrits = 0
  for (const s of await vivants(deps)) {
    if (!concerne(s)) continue
    const nouveau = transformer(s)
    if (nouveau === s) continue
    const prepare = await preparer(deps, nouveau, auteur)
    // Un scénario devenu incohérent n'est pas réécrit : la synchronisation ne bloque jamais la commande d'origine.
    if (!prepare.ok) continue
    await ecrireObjet(deps, prepare.valeur, auteur)
    ecrits++
  }
  return ecrits
}

/**
 * Les lots d'une initiative viennent de changer (ajout, suppression) : le premier lot reprend le placement du lot implicite
 * (RG-LOT-02) et un lot supprimé disparaît des scénarios non archivés.
 */
export const synchroniserLots = async (deps: DepsEcriture, auteur: string, avant: Initiative, apres: Initiative): Promise<void> => {
  const restants = new Set(apres.lots.map((l) => l.id as string))
  const retires = avant.lots.filter((l) => !restants.has(l.id)).map((l) => l.id as string)
  const premier = avant.lots.length === 0 ? apres.lots[0]?.id : undefined
  // Durées, statuts et ordre des lots : un réglage de durée ne change ni les ID ni leur nombre, mais décale les lots suivants.
  const signature = (i: Initiative): string => i.lots.map((l) => `${l.id}:${String(l.dureeTrimestres)}:${l.statut}`).join('|')
  if (premier === undefined && retires.length === 0 && signature(avant) === signature(apres)) return
  const vue = versInitiativeScenario(apres)
  await synchroniserScenarios(
    deps,
    auteur,
    () => true,
    (s) => {
      const suivi = premier === undefined ? s : placementVersPremierLot(s, apres.id, premier)
      const sans = retires.length === 0 ? suivi : sansPlacements(suivi, (lot) => retires.includes(lot))
      // Les lots de l'initiative se suivent dans chaque scénario où elle est placée : sa durée se répercute partout (planification, roadmap).
      // Le premier lot reste tel que placé : il hérite du placement du lot implicite, sans être recalé.
      return premier !== undefined && apres.lots.length === 1 ? sans : recaleInitiative(sans, vue)
    },
  )
}

/** L'initiative change de portefeuille : elle sort des scénarios de l'ancien (elle revient au bac du nouveau). */
export const synchroniserPortefeuille = async (deps: DepsEcriture, auteur: string, initiative: IniId, ancien: string): Promise<void> => {
  await synchroniserScenarios(deps, auteur, (s) => s.portefeuille === ancien, (s) => sansPlacements(s, (lot) => lotDeInitiative(lot, initiative)))
}

/** Une initiative vue par les scénarios (fonctions pures du domaine). */
export const versInitiativeScenario = (i: Initiative): InitiativeScenario => ({
  id: i.id, statut: i.statut, portefeuille: i.portefeuille, dateSouhaitee: i.dateSouhaitee, dureeTrimestres: i.dureeTrimestres, demarrage: i.demarrage,
  lots: i.lots.map((l) => ({ id: l.id, statut: l.statut, titre: l.titre, dureeTrimestres: l.dureeTrimestres, demarrage: l.demarrage })),
})

/**
 * La date de démarrage ou la taille de l'initiative viennent de changer. Date : ses placements se décalent du même écart dans les scénarios
 * modifiables (brouillon, soumis) ; un scénario élu garde ses dates (c'est le plan arbitré). Taille d'une initiative sans lot : son placement
 * suit (le lot implicite fait toute la taille). Sous le verrou déjà tenu.
 */
export const synchroniserInitiative = async (deps: DepsEcriture, auteur: string, avant: Initiative, apres: Initiative): Promise<void> => {
  const ancienne = avant.dateSouhaitee
  const nouvelle = apres.dateSouhaitee
  const delta = ancienne !== null && nouvelle !== null && DateSouhaitee.safeParse(ancienne).success && DateSouhaitee.safeParse(nouvelle).success ? indexDe(nouvelle) - indexDe(ancienne) : 0
  const tailleChangee = apres.lots.length === 0 && avant.dureeTrimestres !== apres.dureeTrimestres
  if (delta === 0 && !tailleChangee) return
  const vue = versInitiativeScenario(apres)
  await synchroniserScenarios(
    deps,
    auteur,
    () => true,
    (s) => {
      const decale = delta !== 0 && placementsModifiables(s.statut) ? decalerInitiative(s, apres.id, delta) : s
      return tailleChangee ? recaleInitiative(decale, vue) : decale
    },
  )
}
