<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import type { AlerteValidationApi } from '~/utils/validation'

/** Alertes de validation (maquette 10) : rouge ou orange, titre et explication ; rien n'est bloquant, le texte le rappelle. */
defineProps<{ alertes: readonly AlerteValidationApi[] }>()
const { t, te } = useI18n()
const titre = (code: string): string => (te(`validation.alerte.${code}.titre`) ? t(`validation.alerte.${code}.titre`) : code)
const detail = (code: string): string => (te(`validation.alerte.${code}.detail`) ? t(`validation.alerte.${code}.detail`) : '')
</script>

<template>
  <Carte :titre="t('validation.alerte.titre')">
    <p
      v-if="alertes.length === 0"
      class="vide"
    >
      {{ t('validation.alerte.aucune') }}
    </p>
    <ul
      v-else
      class="alertes"
    >
      <li
        v-for="a in alertes"
        :key="a.code"
        class="alerte"
        :class="`alerte--${a.niveau}`"
      >
        <strong>{{ titre(a.code) }}</strong>
        <span class="niveau">{{ t(`validation.alerte.niveau.${a.niveau}`) }}</span>
        <span>{{ detail(a.code) }}</span>
      </li>
    </ul>
    <p class="note">
      {{ t('validation.alerte.rien_bloque') }}
    </p>
  </Carte>
</template>

<style scoped>
.alertes { list-style: none; margin: 0 0 0.75rem; padding: 0; display: grid; gap: 0.5rem; }
.alerte { display: grid; gap: 0.15rem; padding: 0.6rem 0.75rem; border-radius: var(--rayon-petit); border-left: 4px solid var(--alerte-couleur); background: color-mix(in srgb, var(--alerte-couleur) 12%, var(--surface)); }
.alerte--rouge { --alerte-couleur: var(--statut-ecart); }
.alerte--orange { --alerte-couleur: var(--statut-attente); }
.alerte strong { color: color-mix(in srgb, var(--alerte-couleur) 55%, var(--texte)); }
.niveau { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.vide, .note { margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
