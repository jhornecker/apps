<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { RUBRIQUES } from '~/utils/menu'

/**
 * Entrée de menu dont l'écran n'est pas encore livré (epic Écrans) : état vide explicite. Une page de rubrique réelle
 * (`pages/flash.vue`…) prend le pas sur celle-ci sans rien changer au menu.
 */
const { t } = useI18n()
const route = useRoute()
const rubrique = computed(() => RUBRIQUES.find((r) => r.route === `/${String(route.params['rubrique'])}`))
if (rubrique.value === undefined) throw createError({ statusCode: 404, statusMessage: 'Not Found', fatal: true })
</script>

<template>
  <Carte v-if="rubrique">
    <EtatVide
      :titre="t('navigation.bientot_titre')"
      :texte="t('navigation.bientot_texte', { rubrique: t(`navigation.${rubrique.cle}`) })"
    />
  </Carte>
</template>
