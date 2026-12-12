import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Case de la première colonne de l'étape Arbitrer et cases de la fiche (UX-E04-F17, F20) : chaque geste est une commande existante, avec l'empreinte de la
 * dernière lecture ; l'appelant relit ensuite (`modifie`), refus compris. Retenir dans une campagne de période : `retenirDansCampagne` / `retirerDeCampagne` ;
 * projeter dans l'annuelle : `retenirInitiative` / `definirStatutBudget` à `non_retenue`. Le front ne décide d'aucun droit.
 */
export type CibleChoix = { initiative: string; empreinte: string }
export const useChoixCampagne = (modifie: () => void) => {
  const api = useApi()
  const { erreur, executer } = useEnvoi()
  const ecrire = async (appel: () => Promise<unknown>): Promise<void> => {
    await executer(appel)
    modifie()
  }
  const retenir = (c: CibleChoix, campagne: string, coche: boolean): Promise<void> =>
    ecrire(() => (coche
      ? api.ecrire('commandes/retenirDansCampagne', 'POST', { id: c.initiative, empreinte: c.empreinte, campagne })
      : api.ecrire('commandes/retirerDeCampagne', 'POST', { id: c.initiative, empreinte: c.empreinte })))
  const projeter = (c: CibleChoix, exercice: string, coche: boolean): Promise<void> =>
    ecrire(() => (coche
      ? api.ecrire('commandes/retenirInitiative', 'POST', { id: c.initiative, empreinte: c.empreinte, exercice })
      : api.ecrire('commandes/definirStatutBudget', 'POST', { id: c.initiative, empreinte: c.empreinte, statut: 'non_retenue' })))
  // « Non retenue » d'une initiative planifiée ou en reliquat : le serveur refuse le statut tant qu'elle est dans une campagne, on la retire d'abord ; la seconde
  // commande reprend l'empreinte de la fiche relue (la commande ne renvoie pas d'empreinte), sinon elle perdrait son contrôle de concurrence. Si elle échoue,
  // l'initiative reste « hors campagne » : l'appelant relit et l'utilisateur voit l'état réel.
  const declasser = (c: CibleChoix): Promise<void> =>
    ecrire(async () => {
      await api.ecrire('commandes/retirerDeCampagne', 'POST', { id: c.initiative, empreinte: c.empreinte })
      const fiche = await api.lire<{ empreinte: string }>(`objets/${c.initiative}`)
      await api.ecrire('commandes/definirStatutBudget', 'POST', { id: c.initiative, empreinte: fiche.empreinte, statut: 'non_retenue' })
    })
  return { erreur, retenir, projeter, declasser }
}
