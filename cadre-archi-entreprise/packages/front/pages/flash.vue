<script setup lang="ts">
import { computed, defineAsyncComponent, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FlashClassique from '~/components/flash/FlashClassique.vue'
import TuileFlash from '~/components/flash/TuileFlash.vue'
import CarteBlocFlash from '~/components/flash/CarteBlocFlash.vue'
import { lireErreurApi } from '~/utils/actions'
import type { FlashProfil } from '~/utils/flash-profil'
import { largeurBloc } from '~/utils/flash-profil'

/** Flash par profil (`GET /flash-profil`) : échéances, budget, qualification et alertes de la personne connectée. Repli sur le Flash classique tant que le serveur ne sert pas la route. */
declare const __MAQUETTE__: boolean
// Chargement conditionnel : hors maquette, `__MAQUETTE__` vaut `false` et le sélecteur quitte le paquet.
const ChoixProfilMaquette = __MAQUETTE__ ? defineAsyncComponent(() => import('~/components/flash/ChoixProfilMaquette.vue')) : null
const { t } = useI18n()
const api = useApi()
const { date } = useFormat()
const flash = ref<FlashProfil | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret' | 'classique'>('chargement')

/** MAQUETTE SEULEMENT : le profil « directeur hors DSI » n'existe pas côté serveur ; la maquette le demande en paramètre. */
const profilDemande = (): string => (__MAQUETTE__ ? (globalThis.sessionStorage?.getItem('cadre_profil_flash') ?? '') : '')
/** RG-FLP-06 : une fois le Flash affiché, la visite du jour est notée (une seule fois par affichage de la page). Sans attendre, erreur ignorée : le Flash ne dépend pas de ce journal. */
let visiteNotee = false
const noterVisite = (): void => {
  if (visiteNotee) return
  visiteNotee = true
  api.ecrire('flash-profil/visite', 'POST', {}).catch(() => undefined)
}
const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    const demande = profilDemande()
    flash.value = await api.lire<FlashProfil>(demande === '' ? 'flash-profil' : `flash-profil?profil=${encodeURIComponent(demande)}`)
    etat.value = 'pret'
    noterVisite()
  } catch (e) {
    etat.value = lireErreurApi(e).statut === 404 ? 'classique' : 'erreur'
  }
}
const sousTitre = computed(() => {
  const f = flash.value
  if (!f) return ''
  const parties = [t(`flash.profil.${f.profil}`), f.perimetre.libelle, f.lectureSeule ? t('flash.lecture_seule') : '', t('flash.derniere_visite', { date: date(f.derniereVisite, 'long') })]
  return parties.filter((x) => x !== '').join(t('flash.separateur'))
})
onMounted(charger)
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <FlashClassique v-else-if="etat === 'classique'" />
  <Erreur
    v-else-if="etat === 'erreur' || !flash"
    @reessayer="charger"
  />
  <div
    v-else
    class="flash"
  >
    <header class="entete">
      <p class="sous-titre">
        {{ sousTitre }}
      </p>
      <component
        :is="ChoixProfilMaquette"
        v-if="ChoixProfilMaquette"
        :profil="flash.profil"
      />
    </header>
    <div class="tuiles">
      <TuileFlash
        v-for="tuile in flash.tuiles"
        :key="tuile.code"
        :tuile="tuile"
      />
    </div>
    <div class="grille">
      <CarteBlocFlash
        v-for="bloc in flash.blocs"
        :key="bloc.code"
        :bloc="bloc"
        :class="`l-${largeurBloc(bloc.largeur)}`"
      />
    </div>
  </div>
</template>

<style scoped>
.flash { display: grid; gap: 1.25rem; }
.entete { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
.sous-titre { margin: 0; color: var(--texte-secondaire); }
.tuiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); gap: 1rem; }
.grille { display: grid; grid-template-columns: repeat(12, minmax(0, 1fr)); gap: 1rem; align-items: start; }
.grille > * { grid-column: span 12; }
@media (min-width: 900px) {
  .grille > .l-4 { grid-column: span 6; }
  .grille > .l-5 { grid-column: span 5; }
  .grille > .l-6 { grid-column: span 6; }
  .grille > .l-7 { grid-column: span 7; }
  .grille > .l-8 { grid-column: span 8; }
}
/* Contenu large : les blocs reprennent leur largeur servie (trois blocs de 4 sur une rangée). */
@media (min-width: 1700px) {
  .grille > .l-4 { grid-column: span 4; }
}
</style>
