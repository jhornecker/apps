import { ref } from 'vue'
import { useApiNotation } from '~/api/notation'
import type { Calque, DonneesCalque } from '~/utils/editeur-schema'

/**
 * Calques du référentiel posés sur un schéma (TIME, criticité, fin de support) : données lues sur le parc de notation et sur la fiche des
 * applications liées, jamais calculées ici. Partagé par l'éditeur et par la consultation (`VueSchema`).
 */
export const useCalquesSchema = () => {
  const notation = useApiNotation()
  const calque = ref<Calque>('aucun')
  const donnees = ref<Record<string, DonneesCalque>>({})
  const lireParc = async (): Promise<void> => {
    const parc = await notation.lireNotationParc({ requete: '' })
    for (const l of parc.lignes) {
      const avant = donnees.value[l.application]
      donnees.value[l.application] = { fin: avant?.fin ?? null, time: l.time.decide ?? l.time.propose, criticite: l.criticite, titre: l.titre }
    }
  }
  /** Active un calque pour les applications `liees` ; une lecture en échec le désactive. */
  const choisir = async (c: Calque, liees: ReadonlySet<string>): Promise<void> => {
    calque.value = c
    if (c === 'aucun') return
    try {
      if (c !== 'fin_support') await lireParc()
      else {
        await Promise.all([...liees].map(async (id) => {
          const o = await notation.lireOngletNotation({ id })
          const avant = donnees.value[id]
          donnees.value[id] = { time: avant?.time ?? null, criticite: o.application.criticite, fin: o.notation.finDeSupport?.niveau ?? null, ...(avant?.titre === undefined ? {} : { titre: avant.titre }) }
        }))
      }
    } catch {
      calque.value = 'aucun'
    }
  }
  return { calque, donnees, lireParc, choisir }
}
