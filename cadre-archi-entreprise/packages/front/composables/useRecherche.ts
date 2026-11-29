import { ref } from 'vue'
import { estId, lienFiche } from '~/utils/ids'

export type ResultatRecherche = { id: string; type: 'regle' | 'enjeu' | 'gap' | 'application' | 'initiative' | 'adr' | 'revue' | 'nc'; titre: string; statut: string }
export const RECHERCHE_MIN = 2
export const RECHERCHE_DELAI_MS = 250

/** Recherche globale (`GET /recherche`). Saisie temporisée ; une réponse tardive d'une saisie périmée est ignorée. */
export const useRecherche = (lire: <T>(chemin: string) => Promise<T>) => {
  const texte = ref('')
  const resultats = ref<readonly ResultatRecherche[]>([])
  const etat = ref<'repos' | 'chargement' | 'erreur'>('repos')
  let minuteur: ReturnType<typeof setTimeout> | undefined
  let courante = 0

  const chercher = async (saisie: string): Promise<void> => {
    const numero = ++courante
    const t = saisie.trim()
    if (t.length < RECHERCHE_MIN) {
      resultats.value = []
      etat.value = 'repos'
      return
    }
    etat.value = 'chargement'
    try {
      const r = await lire<ResultatRecherche[]>(`recherche?texte=${encodeURIComponent(t)}`)
      if (numero !== courante) return
      resultats.value = r
      etat.value = 'repos'
    } catch {
      if (numero !== courante) return
      resultats.value = []
      etat.value = 'erreur'
    }
  }

  const saisir = (saisie: string): void => {
    texte.value = saisie
    if (minuteur !== undefined) clearTimeout(minuteur)
    minuteur = setTimeout(() => void chercher(saisie), RECHERCHE_DELAI_MS)
  }
  const vider = (): void => {
    if (minuteur !== undefined) clearTimeout(minuteur)
    courante++
    texte.value = ''
    resultats.value = []
    etat.value = 'repos'
  }
  /** Validation de la saisie : un ID exact mène directement à sa fiche. */
  const destination = (): string | undefined => {
    const t = texte.value.trim().toUpperCase()
    return estId(t) ? lienFiche(t) : undefined
  }
  return { texte, resultats, etat, saisir, vider, destination, chercher }
}
