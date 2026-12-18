import { computed, ref } from 'vue'
import { useTagsParc } from '~/composables/useTagsParc'
import { cleTag, famillesDuParc, valeursDeFamille } from '~/utils/tags'

export type FiltreTag = { famille: string; valeur: string }

/**
 * Filtres « famille : valeur » de la page Initiatives, partagés par la liste et le graphe coût × valeur (mêmes filtres dans les deux vues, UX-E43).
 * Une valeur au sein d'une famille suffit (OU) ; toutes les familles filtrées doivent correspondre (ET). L'état vit hors des composants : changer de vue le garde.
 */
const filtres = ref<readonly FiltreTag[]>([])

export const useFiltresInitiatives = () => {
  const { parc, etat, charger } = useTagsParc()
  const familles = computed(() => famillesDuParc(parc.value))
  const ajouter = (f: FiltreTag): void => {
    if (f.famille === '' || f.valeur === '') return
    if (!filtres.value.some((x) => cleTag(x.famille) === cleTag(f.famille) && cleTag(x.valeur) === cleTag(f.valeur))) filtres.value = [...filtres.value, f]
  }
  const retirer = (f: FiltreTag): void => { filtres.value = filtres.value.filter((x) => x !== f) }
  const idsVisibles = computed<ReadonlySet<string> | undefined>(() => {
    if (filtres.value.length === 0) return undefined
    const parFamille = new Map<string, Set<string>>()
    for (const f of filtres.value) parFamille.set(cleTag(f.famille), (parFamille.get(cleTag(f.famille)) ?? new Set()).add(cleTag(f.valeur)))
    return new Set(Object.entries(parc.value).filter(([, tags]) => [...parFamille.entries()].every(([fam, vals]) => {
      const famille = filtres.value.find((x) => cleTag(x.famille) === fam)?.famille ?? fam
      return valeursDeFamille(tags, famille).some((v) => vals.has(cleTag(v)))
    })).map(([id]) => id))
  })
  return { filtres, familles, parc, etat, charger, ajouter, retirer, idsVisibles }
}
