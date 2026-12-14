import { ref } from 'vue'
import { useApiBudget } from '~/api/budget'
import { useApiObjets } from '~/api/objets'
import { useParametrage } from '~/composables/useParametrage'
import { lireCoutTotalDemande } from '~/utils/budget'
import type { FicheApi } from '~/utils/fiches/types'

/** Ce que la popin « Examiner » montre d'une initiative : lu sur sa fiche et son chiffrage, rien n'est calculé. */
export type CarteInitiative = {
  id: string; titre: string; statut: string; portefeuille: string; sponsor: string; budget: number | null; applications: string[]; enjeux: string[]; date: string | null
}

const texte = (v: unknown): string => (typeof v === 'string' ? v : '')

/** Cartes des initiatives d'un couple (fiche + coût total demandé du budget) ; `charger` jette les cartes précédentes en cas d'échec. */
export const useCartesInitiatives = () => {
  const api = useApiObjets()
  const apiBudget = useApiBudget()
  const { charger: chargerParametrage, libelle: libellePortefeuille } = useParametrage()
  const cartes = ref<Record<string, CarteInitiative>>({})
  const lireCarte = async (id: string): Promise<CarteInitiative> => {
    const f: FicheApi = await api.lireFiche({ id })
    const o = f.objet
    // Le coût vient du budget (synthèse budgétaire), jamais de `valeur.cout`
    const budget = await lireCoutTotalDemande(apiBudget, id).catch(() => null)
    return {
      id, titre: o.titre, statut: o.statut, portefeuille: libellePortefeuille(texte(o['portefeuille'])), sponsor: texte(o['sponsor']), budget,
      applications: f.sortants.filter((s) => s.lien.type === 'touche').map((s) => s.cible?.titre ?? ''),
      enjeux: f.sortants.filter((s) => s.lien.type === 'sert').map((s) => s.cible?.id ?? ''),
      date: texte(o['dateSouhaitee']) || null,
    }
  }
  const charger = async (ids: readonly string[]): Promise<void> => {
    await chargerParametrage()
    try {
      const lues = await Promise.all(ids.map(lireCarte))
      cartes.value = { ...cartes.value, ...Object.fromEntries(lues.map((c) => [c.id, c])) }
    } catch {
      cartes.value = {}
    }
  }
  return { cartes, charger }
}
