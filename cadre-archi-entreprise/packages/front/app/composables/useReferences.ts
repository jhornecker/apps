import { ref } from 'vue'
import type { TypeObjet } from '~/composables/useI18nStatut'
import type { EntreeListerReferences } from '~/api/objets'
import type { Reference } from '~/utils/references'

export const REFERENCES_DELAI_MS = 200

export type CibleReferences = { readonly types: readonly TypeObjet[]; readonly statuts?: readonly string[] | undefined; readonly pour?: 'ordre_du_jour' | undefined; readonly niveaux?: readonly string[] | undefined; readonly limite?: number | undefined }

/**
 * Suggestions d'un champ de recherche d'objet lié. Saisie temporisée ; la réponse d'une frappe périmée est ignorée ;
 * un résultat déjà obtenu pour la même saisie est réutilisé (cache de la durée du composant). Une saisie vide est permise :
 * elle donne les premières suggestions du type (revues : les prochaines).
 */
export const useReferences = (lister: (e: EntreeListerReferences) => Promise<Reference[]>, cible: () => CibleReferences) => {
  const suggestions = ref<readonly Reference[]>([])
  const etat = ref<'repos' | 'attente' | 'chargement' | 'erreur'>('repos')
  /** Suggestion parcourue au clavier (-1 : aucune). */
  const actif = ref(-1)
  const cache = new Map<string, readonly Reference[]>()
  let minuteur: ReturnType<typeof setTimeout> | undefined
  let courante = 0

  const chercher = async (saisie: string): Promise<void> => {
    const numero = ++courante
    const { types, statuts, pour, niveaux, limite } = cible()
    const texte = saisie.trim()
    const cle = `${types.join(',')}|${(statuts ?? []).join(',')}|${pour ?? ''}|${(niveaux ?? []).join(',')}|${texte.toLowerCase()}`
    actif.value = -1
    const connu = cache.get(cle)
    if (connu !== undefined) {
      suggestions.value = connu
      etat.value = 'repos'
      return
    }
    etat.value = 'chargement'
    try {
      const r = await lister({ texte, types, statuts, pour, niveaux, limite })
      if (numero !== courante) return
      cache.set(cle, r)
      suggestions.value = r
      etat.value = 'repos'
    } catch {
      if (numero !== courante) return
      suggestions.value = []
      etat.value = 'erreur'
    }
  }

  const saisir = (saisie: string): void => {
    // Une réponse déjà partie pour la saisie précédente est périmée ; les anciennes suggestions ne sont plus sélectionnables.
    courante++
    actif.value = -1
    etat.value = 'attente'
    if (minuteur !== undefined) clearTimeout(minuteur)
    minuteur = setTimeout(() => void chercher(saisie), REFERENCES_DELAI_MS)
  }
  const arreter = (): void => {
    if (minuteur !== undefined) clearTimeout(minuteur)
    courante++
    etat.value = 'repos'
  }
  return { suggestions, etat, actif, chercher, saisir, arreter }
}
