<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { definirRoleMaquette } from '#porte'
import { PROFILS_FLASH, type ProfilFlash } from '~/utils/flash-profil'

/**
 * MAQUETTE SEULEMENT : « Voir comme » un profil. Les quatre profils du serveur changent le rôle de la session fictive ; « directeur hors DSI » n'a pas de rôle côté
 * serveur (à concevoir) : la maquette garde le rôle lecteur et demande ce profil à la route simulée. Chargé par `__MAQUETTE__`, textes dans `locales/fr/flash.json`.
 */
const props = defineProps<{ profil: ProfilFlash }>()
const { t } = useI18n()
const choix = ref<ProfilFlash>(props.profil)
const ROLE_PAR_PROFIL: Record<ProfilFlash, string> = { architecte: 'architecte', gouvernance_dsi: 'decideur', manager_portfolio: 'porteur', directeur_hors_dsi: 'lecteur', lecteur_transverse: 'lecteur' }
const changer = (): void => {
  if (choix.value === 'directeur_hors_dsi') globalThis.sessionStorage?.setItem('cadre_profil_flash', choix.value)
  else globalThis.sessionStorage?.removeItem('cadre_profil_flash')
  definirRoleMaquette?.(ROLE_PAR_PROFIL[choix.value])
  globalThis.location.reload()
}
</script>

<template>
  <label class="voir-comme">
    {{ t('flash.maquette.voir_comme') }}
    <select
      v-model="choix"
      @change="changer"
    >
      <option
        v-for="p in PROFILS_FLASH"
        :key="p"
        :value="p"
      >{{ t(`flash.profil.${p}`) }}</option>
    </select>
  </label>
</template>

<style scoped>
.voir-comme { display: inline-flex; align-items: center; gap: 0.5rem; font-size: 0.875rem; color: var(--texte-secondaire); }
select { font: inherit; padding: 0.25rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
</style>
