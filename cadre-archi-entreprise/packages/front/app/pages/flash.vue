<script setup lang="ts">
import { useApiFlash } from '~/api/flash'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import TuileFlash from '~/components/flash/TuileFlash.vue'
import DecisionsARendre from '~/components/decision/DecisionsARendre.vue'
import CarteBlocFlash from '~/components/flash/CarteBlocFlash.vue'
import type { FlashProfil } from '~/utils/flash-profil'
import { largeurBloc } from '~/utils/flash-profil'

/** Flash par profil (`GET /flash-profil`) : échéances, budget, qualification et alertes de la personne connectée ; le serveur décide du profil, du périmètre et des droits. */
const { t, te } = useI18n()
const api = useApiFlash()
const { date } = useFormat()
const flash = ref<FlashProfil | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')

/** RG-FLP-06 : une fois le Flash affiché, la visite du jour est notée (une seule fois par affichage de la page). Sans attendre, erreur ignorée : le Flash ne dépend pas de ce journal. */
let visiteNotee = false
const noterVisite = (): void => {
  if (visiteNotee) return
  visiteNotee = true
  api.noterVisiteFlash().catch(() => undefined)
}
const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    flash.value = await api.lireFlashProfil()
    etat.value = 'pret'
    noterVisite()
  } catch {
    etat.value = 'erreur'
  }
}
/** Périmètre servi : le libellé du serveur ; un portefeuille sans libellé est le périmètre « mes initiatives » (manager sans portefeuille déclaré). */
/** Un code brut (« securite ») servi comme périmètre se lit en libellé : famille ou origine connue. */
const lisible = (v: string): string => {
  if (!/^[a-z][a-z0-9_]*$/.test(v)) return v
  const cle = ['famille', 'origine'].map((e) => `code.${e}.${v}`).find((c) => te(c))
  return cle === undefined ? v : t(cle)
}
const perimetre = (f: FlashProfil): string => (f.perimetre.type === 'portefeuille' && f.perimetre.libelle === '' ? t('flash.perimetre_initiatives') : lisible(f.perimetre.libelle))
const sousTitre = computed(() => {
  const f = flash.value
  if (!f) return ''
  const parties = [t(`flash.profil.${f.profil}`), perimetre(f), f.lectureSeule ? t('flash.lecture_seule') : '', t('flash.derniere_visite', { date: date(f.derniereVisite, 'long') })]
  return parties.filter((x) => x !== '').join(t('flash.separateur'))
})
/** « À faire trancher » et « Mes décisions à rendre » listent déjà les décisions en attente : le bloc du serveur qui les redit est omis pour ces profils. */
const { etat: sessionFlash } = useSession()
const BLOCS_DOUBLON = ['decisions_en_attente', 'decisions_a_arbitrer']
const blocsAffiches = computed(() => (sessionFlash.value.roles.includes('decideur') || sessionFlash.value.roles.includes('architecte') ? (flash.value?.blocs ?? []).filter((b) => !BLOCS_DOUBLON.includes(b.code)) : (flash.value?.blocs ?? [])))
onMounted(charger)
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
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
    </header>
    <DecisionsARendre />
    <div class="tuiles">
      <TuileFlash
        v-for="tuile in flash.tuiles"
        :key="tuile.code"
        :tuile="tuile"
      />
    </div>
    <div class="grille">
      <CarteBlocFlash
        v-for="bloc in blocsAffiches"
        :key="bloc.code"
        :bloc="bloc"
        :derniere-visite="flash?.derniereVisite"
        :class="`l-${largeurBloc(bloc.largeur)}`"
      />
    </div>
  </div>
</template>

<style scoped>
.flash { display: grid; gap: 1.25rem; }
@media (max-width: 56.25rem) { .flash { grid-template-columns: minmax(0, 1fr); } }
.entete { display: flex; justify-content: space-between; align-items: center; gap: 1rem; flex-wrap: wrap; }
.sous-titre { margin: 0; color: var(--texte-secondaire); }
.tuiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(13rem, 100%), 1fr)); gap: 1rem; }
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
