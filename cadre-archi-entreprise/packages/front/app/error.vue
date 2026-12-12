<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
const retour = (): Promise<void> => clearError({ redirect: '/' })
</script>

<template>
  <NuxtLayout>
    <Carte>
      <EtatVide
        :titre="t('navigation.page_introuvable')"
        :texte="t('navigation.page_introuvable_texte')"
      >
        <template #action>
          <button
            type="button"
            @click="retour"
          >
            {{ t('navigation.retour_accueil') }}
          </button>
        </template>
      </EtatVide>
    </Carte>
  </NuxtLayout>
</template>
