<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const props = defineProps<{ error: { statusCode?: number } }>()
const { t } = useI18n()
// Page générique : jamais le message ni la trace de l'erreur ; seul le cas « introuvable » a son texte.
const introuvable = computed(() => props.error.statusCode === 404)
const retour = (): Promise<void> => clearError({ redirect: '/' })
</script>

<template>
  <NuxtLayout>
    <Carte>
      <EtatVide
        :titre="t(introuvable ? 'navigation.page_introuvable' : 'navigation.erreur_generique')"
        :texte="t(introuvable ? 'navigation.page_introuvable_texte' : 'navigation.erreur_generique_texte')"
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
