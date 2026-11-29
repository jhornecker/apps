<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
defineProps<{ error: { statusCode: number } }>()
const retour = (): Promise<void> => clearError({ redirect: '/' })
</script>

<template>
  <NuxtLayout>
    <Carte>
      <Erreur
        :titre="t('navigation.page_introuvable')"
        :texte="''"
        @reessayer="retour"
      />
    </Carte>
  </NuxtLayout>
</template>
