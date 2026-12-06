import type { Initiative, LigneCampagne, LigneGrille } from '@cadre/domaine'
import { roleSurObjet } from '../commandes/modifier-objet.ts'
import type { Utilisateur } from '../ports/identite.ts'
import { PERMISSIONS, type Action } from '../securite/permissions.ts'

// Gestes d'une ligne (UX-E04-F05, F06) : partagés par la grille de campagne (F17) et la fiche d'arbitrage. La lecture de l'ancienne grille d'exercice est retirée en L10.

const FINALS: readonly string[] = ['cloturee', 'abandonnee']
const permis = (utilisateur: Utilisateur, action: Action): boolean => utilisateur.roles.some((role) => PERMISSIONS[action].includes(role))

/** Gestes permis sur une ligne (F05 § 5, F06 § 5) : rôle, exercice ouvert, état de l'initiative. Partagé avec la fiche d'arbitrage (RG-FIC-01). */
export const gestesDeLigne = (
  m: Pick<LigneCampagne['montants'], 'reliquatEngage' | 'statutBudget' | 'plafondBuildExercice' | 'dansLaCampagne'>, priorite: string, rang: number | null,
  i: Initiative, utilisateur: Utilisateur, ouvert: boolean,
): LigneGrille['modifiable'] => {
  const reliquat = m.reliquatEngage
  const retenue = m.statutBudget !== 'non_retenue'
  const final = FINALS.includes(i.statut)
  // Une non retenue n'est pas arbitrable (`arbitrerInitiatives` la refuse) : seul `statut` (retour à retenue) reste ouvert ;
  // `prioriteSiRetenue` dit si le droit d'arbitrer s'appliquerait une fois retenue (V5-14).
  const arbitrerSiRetenue = ouvert && !reliquat && !final && permis(utilisateur, 'arbitrerInitiatives') && roleSurObjet(i, utilisateur)
  const arbitrer = arbitrerSiRetenue && retenue
  const p1Classee = priorite === 'p1' && rang !== null
  // Étaler et ajuster : arbitrage de l'architecte et du décideur, reliquat compris (A6-7) ; étaler exige un trimestre nominal dans l'exercice (plafond non nul).
  const geste = (action: Action): boolean => ouvert && !final && retenue && m.dansLaCampagne && permis(utilisateur, action)
  return {
    priorite: arbitrer && !p1Classee, prioriteSiRetenue: arbitrerSiRetenue && !p1Classee, planification: arbitrer,
    statut: ouvert && !reliquat && !final && permis(utilisateur, 'definirStatutBudget'),
    etalement: geste('definirEtalement') && m.plafondBuildExercice > 0.5, ajustement: geste('acterAjustement'),
  }
}
