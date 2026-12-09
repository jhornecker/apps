<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { ResumeCapacite } from '~/utils/capacites'
import { lienFiche } from '~/utils/ids'

/**
 * Fil d'Ariane d'une fiche de capacité : les capacités englobantes, de la plus large à la plus proche, chacune menant à sa fiche, puis la
 * capacité elle-même (page courante). La chaîne vient du serveur (`hierarchie.ancetres`) ; une orpheline n'a pas d'ancêtre et renvoie vers
 * le bloc « Capacités orphelines » de la carte.
 */
defineProps<{ ancetres: readonly ResumeCapacite[]; orpheline: boolean; titre: string }>()
const { t } = useI18n()
</script>

<template>
  <nav
    class="fil-capacite"
    :aria-label="t('capacites.fil_ariane')"
  >
    <ol>
      <li v-if="orpheline">
        <NuxtLink to="/capacites#orphelines">
          {{ t('capacites.orphelines.fil') }}
        </NuxtLink>
      </li>
      <li
        v-for="a in ancetres"
        :key="a.id"
      >
        <NuxtLink :to="lienFiche(a.id)">
          {{ a.titre }}
        </NuxtLink>
      </li>
      <li aria-current="page">
        {{ titre }}
      </li>
    </ol>
  </nav>
</template>

<style scoped>
ol { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.25rem 0.5rem; font-size: 0.875rem; }
li { overflow-wrap: anywhere; min-width: 0; }
li:not(:last-child)::after { content: '›'; margin-left: 0.5rem; color: var(--texte-secondaire); }
a { color: var(--couleur-accent); text-decoration: none; }
a:hover { text-decoration: underline; }
a:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; border-radius: var(--rayon-petit); }
[aria-current='page'] { color: var(--texte-secondaire); font-weight: 600; }
</style>
