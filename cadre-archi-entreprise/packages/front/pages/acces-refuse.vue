<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * Page sans mise en page : la personne est connectée mais l'API la refuse (aucun rôle Cadre, ou adresse hors des domaines du client).
 * Aucune redirection automatique (elle bouclerait) ; seule sortie : se déconnecter, pour revenir avec un autre compte ou un rôle attribué.
 */
definePageMeta({ layout: false })
const { t } = useI18n()
const route = useRoute()
const { deconnecter } = useSession()
const texte = computed(() => (route.query['raison'] === 'domaine_non_autorise' ? t('navigation.acces_refuse_domaine_non_autorise') : t('navigation.acces_refuse_aucun_role')))
useHead({ title: t('navigation.acces_refuse') })
</script>

<template>
  <main
    class="refuse"
    data-testid="acces-refuse"
  >
    <h1>{{ t('navigation.acces_refuse') }}</h1>
    <p>{{ texte }}</p>
    <p v-if="route.query['raison'] !== 'domaine_non_autorise'">
      <a href="/auth/diagnostic">{{ t('navigation.acces_refuse_diagnostic') }}</a>
    </p>
    <p>
      <button
        type="button"
        class="bouton"
        @click="deconnecter"
      >
        {{ t('navigation.acces_refuse_deconnexion') }}
      </button>
    </p>
  </main>
</template>

<style scoped>
.refuse { max-width: 36rem; margin: 6rem auto; padding: 0 1.5rem; color: var(--texte); }
.refuse h1 { margin-top: 0; }
</style>
