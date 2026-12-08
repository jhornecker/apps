import { computed, inject, onBeforeUnmount, provide, ref, watch, watchEffect, type ComputedRef, type Ref } from 'vue'
import { PAGE_AUTRE, type DeclarationPage } from '~/utils/contexte-page'

/**
 * Contexte de la page affichée (UX-E13-L1, F01). Le layout le fournit (`fournirContextePage`) ; une page, `ListeObjets` ou l'Arbitrage le
 * déclare par `useContextePage(() => declaration | null)` et le retire en se démontant (seul le dernier déclarant le retire : une navigation
 * qui monte la page suivante avant de démonter la précédente ne lui prend rien). Le panneau le lit et l'envoie avec chaque message.
 * Fourni par le layout plutôt qu'en état global : rien n'est partagé entre requêtes côté serveur.
 */
type Declare = { proprietaire: number; declaration: DeclarationPage }
type Etat = { courant: Ref<Declare | null>; enregistre: Ref<{ objet: string; n: number }> }

const CLE = Symbol('contexte-page')
let compteur = 0
const nouvelEtat = (): Etat => ({ courant: ref<Declare | null>(null), enregistre: ref({ objet: '', n: 0 }) })

export const fournirContextePage = (): Etat => {
  const etat = nouvelEtat()
  provide(CLE, etat)
  return etat
}

export const useContextePage = (declarer?: () => DeclarationPage | null): {
  declaration: ComputedRef<DeclarationPage>
  /** L'assistant vient d'enregistrer cet objet : les pages qui l'affichent se relisent. */
  signaler: (objet: string) => void
  enregistre: Ref<{ objet: string; n: number }>
} => {
  const etat = inject<Etat | null>(CLE, null) ?? nouvelEtat()
  if (declarer !== undefined) {
    const proprietaire = ++compteur
    watchEffect(() => {
      const d = declarer()
      if (d !== null) etat.courant.value = { proprietaire, declaration: d }
      else if (etat.courant.value?.proprietaire === proprietaire) etat.courant.value = null
    })
    onBeforeUnmount(() => {
      if (etat.courant.value?.proprietaire === proprietaire) etat.courant.value = null
    })
  }
  return {
    declaration: computed(() => etat.courant.value?.declaration ?? PAGE_AUTRE),
    signaler: (objet) => { etat.enregistre.value = { objet, n: etat.enregistre.value.n + 1 } },
    enregistre: etat.enregistre,
  }
}

/** Relit la page quand l'assistant a enregistré l'objet qu'elle affiche (la fiche, une ligne de liste). */
export const surSaisieEnregistree = (objet: () => string, relire: () => void): void => {
  const { enregistre } = useContextePage()
  watch(() => enregistre.value.n, () => {
    if (enregistre.value.objet === objet()) relire()
  })
}
