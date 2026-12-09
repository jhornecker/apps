import { ref } from 'vue'

declare const __MAQUETTE__: boolean | undefined

/** Code d'erreur du faux serveur de la maquette pour une route qu'il ne simule pas (jamais produit par le vrai serveur). */
export const CODE_MAQUETTE_NON_DISPONIBLE = 'maquette_non_disponible'

/** Vrai quand le dernier appel de l'écran courant a visé une route non simulée : le composant d'erreur commun affiche alors un message dédié, sans « Réessayer ». */
export const ecranIndisponible = ref(false)

/** À appeler quand un appel échoue : retient l'indisponibilité si l'erreur porte le code de la maquette (sans effet en production). */
export const noterIndisponibilite = (code: string): void => {
  // `__MAQUETTE__` vaut `false` en production : le code de la maquette quitte le bundle ; `undefined` sous test.
  if ((typeof __MAQUETTE__ === 'undefined' || __MAQUETTE__) && code === CODE_MAQUETTE_NON_DISPONIBLE) ecranIndisponible.value = true
}

/** À chaque changement d'écran : l'indisponibilité de l'écran précédent ne concerne pas le suivant. */
export const oublierIndisponibilite = (): void => {
  ecranIndisponible.value = false
}
