import { computed, ref, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import { useModeEdition } from '~/composables/useModeEdition'
import type { LigneGrilleApi } from '~/utils/grille'
import type { CouleurStatut } from '~/utils/statuts'
import { partiesTrimestre } from '~/utils/trimestres'
import { kVersEuros } from '~/utils/budget'

/**
 * Gestes d'une cellule de la grille (F05) : chacun est une commande existante (`definirPriorite`, `definirStatutBudget`, `retenirInitiative`, `definirDemarrage`)
 * avec l'empreinte de la dernière lecture ; la grille est relue ensuite (`modifie`), refus compris. Le mode Lecture / Édition masque les gestes,
 * `modifiable` (annoncé par le serveur) les autorise : le front ne décide d'aucun droit.
 */
/** Ce que les gestes lisent d'une ligne : la grille et la fiche commune (UX-E04-F07) les servent chacune de leur lecture. */
export type LigneGeste = Pick<LigneGrilleApi, 'initiative' | 'empreinte' | 'retenue' | 'priorite' | 'demarrage' | 'souhaite' | 'modifiable'>
export const PRIORITES = ['p1', 'p2', 'p3'] as const
export const COULEURS_PRIORITE: Readonly<Record<string, CouleurStatut>> = { p1: 'ecart', p2: 'attente', p3: 'brouillon', non_retenue: 'derogation', retenir_p1: 'ecart', retenir_p2: 'attente', retenir_p3: 'brouillon' }

export const useGrilleGestes = (modifie: () => void, enEdition?: Ref<boolean>, exercice: () => string = () => '') => {
  const { t } = useI18n()
  const api = useApi()
  const { erreur, executer } = useEnvoi()
  const edition = enEdition ?? useModeEdition().edition
  /** Refus de la dernière saisie du build (étaler) : la case concernée est marquée invalide et porte le message ; tout autre geste l'efface. */
  const refusBuild = ref<{ readonly initiative: string; readonly message: string } | null>(null)
  const ecrire = async (appel: () => Promise<unknown>, build?: LigneGeste): Promise<void> => {
    const ok = await executer(appel)
    refusBuild.value = build !== undefined && !ok ? { initiative: build.initiative, message: erreur.value } : null
    modifie()
  }
  const valeurPriorite = (l: LigneGeste): string => (l.retenue ? l.priorite : 'non_retenue')
  // Ligne retenue : P1/P2/P3 si `modifiable.priorite`, « Non retenue » si `modifiable.statut`. Ligne non retenue (V5-14) : P1/P2/P3 si `prioriteSiRetenue`
  // (retour à retenue puis priorité choisie), sinon une seule option « Retenir (P<ancienne>) » qui ne fait que le retour à retenue.
  const optionsPriorite = (l: LigneGeste): string[] => {
    if (l.retenue) return [...(l.modifiable.priorite ? PRIORITES : []), ...(l.modifiable.statut ? ['non_retenue'] : [])]
    if (!l.modifiable.statut) return []
    return l.modifiable.prioriteSiRetenue ? [...PRIORITES] : [`retenir_${l.priorite}`]
  }
  const libelleOption = (c: string): string => {
    if (c === 'non_retenue') return t('budget.grille.non_retenue')
    if (c.startsWith('retenir_')) return t('budget.grille.retenir', { priorite: t(`priorisation.court.${c.slice(8)}`) })
    return t(`priorisation.court.${c}`)
  }
  const editablePriorite = (l: LigneGeste): boolean => edition.value && (l.retenue ? l.modifiable.priorite || l.modifiable.statut : l.modifiable.statut)
  const editablePlanification = (l: LigneGeste): boolean => edition.value && l.modifiable.planification
  const choisirPriorite = (l: LigneGeste, v: string | null): Promise<void> => ecrire(async () => {
    if (v === null || v === valeurPriorite(l)) return
    if (v === 'non_retenue') {
      await api.ecrire('commandes/definirStatutBudget', 'POST', { id: l.initiative, empreinte: l.empreinte, statut: 'non_retenue' })
      return
    }
    // Une non retenue revient dans la campagne par UNE commande : le statut et la priorité choisie s'écrivent ensemble, ou pas du tout (V5-14).
    if (!l.retenue) {
      const priorite = !v.startsWith('retenir_') && l.modifiable.prioriteSiRetenue ? { priorite: v } : {}
      await api.ecrire('commandes/retenirInitiative', 'POST', { id: l.initiative, empreinte: l.empreinte, exercice: exercice(), ...priorite })
      return
    }
    if (l.modifiable.priorite) await api.ecrire('commandes/definirPriorite', 'POST', { id: l.initiative, priorite: v })
  })
  const choisirDemarrage = (l: LigneGeste, v: string | null): Promise<void> =>
    ecrire(async () => { await api.ecrire('commandes/definirDemarrage', 'POST', { id: l.initiative, empreinte: l.empreinte, demarrage: v }) })
  const choisirDuree = (l: LigneGeste, v: string | null): Promise<void> =>
    ecrire(async () => { if (v !== null) await api.ecrire('commandes/definirDemarrage', 'POST', { id: l.initiative, empreinte: l.empreinte, demarrage: l.demarrage, dureeTrimestres: Number(v) }) })
  /** Étaler (F06) : `kEuros` saisi en k€ (`null` = annuler l'étalement) ; le serveur arrondit, contrôle le plafond et refuse sans rien écrire. */
  const choisirBuild = (l: LigneGeste, kEuros: number | string | null): Promise<void> =>
    ecrire(async () => { await api.ecrire('commandes/definirEtalement', 'POST', { id: l.initiative, empreinte: l.empreinte, exercice: exercice(), build: typeof kEuros === 'number' ? kVersEuros(kEuros) : null }) }, l)
  const libelleTrimestre = (q: string): string => t('budget.grille.trimestre', { n: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
  const videDemarrage = (l: LigneGeste): string => (l.souhaite === null ? t('budget.grille.a_placer') : t('budget.grille.souhaite', { trimestre: libelleTrimestre(l.souhaite) }))
  return {
    edition: computed(() => edition.value), erreur, refusBuild, valeurPriorite, optionsPriorite, libelleOption, editablePriorite, editablePlanification,
    choisirPriorite, choisirDemarrage, choisirDuree, choisirBuild, libelleTrimestre, videDemarrage,
  }
}
