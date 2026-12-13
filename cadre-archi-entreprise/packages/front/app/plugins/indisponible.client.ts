import { oublierIndisponibilite } from '~/utils/indisponible'

/** Remet à zéro l'état « écran indisponible en maquette » avant chaque navigation. */
export default defineNuxtPlugin(() => {
  useRouter().beforeEach(() => {
    oublierIndisponibilite()
  })
})
