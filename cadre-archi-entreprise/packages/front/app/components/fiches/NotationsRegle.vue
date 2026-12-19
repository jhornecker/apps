<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * Fiche d'une règle : les applications qui la notent, avec leur verdict (rejeu 19/12, B3). Les verdicts ne sont pas des liens : le serveur les
 * rend (`notations`), le front les affiche. Les non-conformités que la règle viole restent dans la section « viole » de la fiche.
 */
defineProps<{ notations: readonly { application: string; titre: string; niveau: string }[] }>()
const { t, te } = useI18n()
const niveau = (n: string): string => (te(`adequation.niveau.${n}`) ? t(`adequation.niveau.${n}`) : n)
</script>

<template>
  <section
    class="notations-regle"
    data-testid="notations-regle"
  >
    <h3>{{ t('fiche.notations_regle.titre', { n: notations.length }) }}</h3>
    <p
      v-if="notations.length === 0"
      class="vide"
    >
      {{ t('fiche.notations_regle.aucune') }}
    </p>
    <ul v-else>
      <li
        v-for="n in notations"
        :key="n.application"
      >
        <IdLink
          :id="n.application"
          :titre="n.titre"
        /> : {{ niveau(n.niveau) }}
      </li>
    </ul>
  </section>
</template>

<style scoped>
.notations-regle { margin: 0.5rem 0; }
.notations-regle h3 { margin: 0 0 0.4rem; font-size: 1rem; }
.notations-regle ul { margin: 0; padding-left: 1.2rem; }
.vide { color: var(--texte-secondaire); margin: 0; }
</style>
