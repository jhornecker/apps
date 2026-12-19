<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * Page sans mise en page ni session : le BFF y renvoie quand l'IdP est injoignable ou mal configuré. Elle n'a aucune
 * redirection automatique, sinon l'échec bouclerait entre cette page et la connexion.
 */
definePageMeta({ layout: false })
const { t } = useI18n()
/** `motif=echec` : le retour de l'IdP a échoué (état perdu, code refusé) ; sinon l'IdP est injoignable. Aucun détail de configuration n'est montré : il est dans les journaux du serveur. */
const echec = useRoute().query['motif'] === 'echec'
useHead({ title: t('navigation.connexion_impossible') })
</script>

<template>
  <main class="impossible">
    <h1>{{ echec ? t('navigation.connexion_echouee') : t('navigation.connexion_impossible') }}</h1>
    <p>{{ echec ? t('navigation.connexion_echouee_texte') : t('navigation.connexion_impossible_texte') }}</p>
    <p>
      <a href="/auth/connexion">{{ t('navigation.reessayer_connexion') }}</a>
    </p>
  </main>
</template>

<style scoped>
.impossible { max-width: 36rem; margin: 6rem auto; padding: 0 1.5rem; color: var(--texte); }
.impossible h1 { margin-top: 0; }
.impossible a { color: var(--couleur-accent); }
</style>
