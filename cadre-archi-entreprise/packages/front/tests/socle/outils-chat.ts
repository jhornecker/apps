import { creerApiChat } from '~/api/chat'
import type { TransportApi } from '~/api/transport'
import type { OutilsChat } from '~/utils/chat-session'

/**
 * Outils de test d'une session de chat : le transport (lire, ecrire, flux) reste modifiable par les tests, et le client `chat` le lit à chaque appel.
 * `enOutils` fabrique les `OutilsChat` (client + options) que reçoit `creerSessionChat`.
 */
export type OutilsTransportChat = Omit<OutilsChat, 'api'> & Pick<TransportApi, 'lire' | 'ecrire' | 'flux'>

export const enOutils = (o: OutilsTransportChat): OutilsChat => {
  return {
    ...o,
    api: creerApiChat({
      lire: (chemin) => o.lire(chemin),
      ecrire: (chemin, methode, corps) => o.ecrire(chemin, methode, corps),
      flux: (chemin, corps, signal) => o.flux(chemin, corps, signal),
    }),
  }
}
