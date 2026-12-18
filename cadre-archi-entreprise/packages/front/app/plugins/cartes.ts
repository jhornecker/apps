import type { Directive } from 'vue'

/**
 * Directive `v-cartes` sur un `<table>` fait main : sous 40 rem, chaque ligne devient une carte (voir `assets/cartes-tables.css`).
 * Elle copie le libellé de chaque colonne dans `data-libelle` des cellules, que la carte affiche devant la valeur.
 */
const poserLibelles = (el: HTMLElement): void => {
  const entetes = [...el.querySelectorAll('thead th')].map((th) => th.textContent?.trim() ?? '')
  el.dataset.cartes = ''
  for (const tr of el.querySelectorAll('tbody tr, tfoot tr')) {
    let i = 0
    for (const cell of tr.children) {
      const libelle = entetes[i] ?? ''
      if (libelle !== '') (cell as HTMLElement).dataset.libelle = libelle
      else delete (cell as HTMLElement).dataset.libelle
      i += Number((cell as HTMLTableCellElement).colSpan) || 1
    }
  }
}

const cartes: Directive<HTMLElement> = {
  mounted: poserLibelles,
  updated: poserLibelles,
  getSSRProps: () => ({ 'data-cartes': '' }),
}

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive('cartes', cartes)
})
