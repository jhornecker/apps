<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import ValeurSaisie from '~/components/chat/ValeurSaisie.vue'
import type { LigneMasseApi } from '~/utils/chat'
import { modeValeur } from '~/utils/masse'

/**
 * Le champ d'une ligne de masse (UX-E13-L4) : « avant → après » pour une ligne à écrire (ou non appliquée), « avant » seul pour une ligne refusée,
 * « avant » discret pour une ligne déjà à la valeur. Les valeurs sont celles du serveur, mises en forme par `ValeurSaisie`.
 */
const props = defineProps<{ ligne: LigneMasseApi; champ: string; type: string }>()
const { t } = useI18n()
const valeur = computed(() => props.ligne.valeurs.find((v) => v.champ === props.champ))
const mode = computed(() => modeValeur(props.ligne))
</script>

<template>
  <span
    v-if="valeur !== undefined"
    class="valeurs"
    :class="{ discret: mode === 'discret' }"
  >
    <ValeurSaisie
      :valeur="valeur.avant"
      :champ="champ"
      :type="type"
    />
    <template v-if="mode === 'avant_apres'">
      <span aria-hidden="true">{{ t('chat.masse.fleche') }}</span>
      <strong>
        <ValeurSaisie
          :valeur="valeur.apres"
          :champ="champ"
          :type="type"
        />
      </strong>
    </template>
  </span>
</template>

<style scoped>
.valeurs { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 0.2rem 0.35rem; }
.valeurs.discret { color: var(--texte-secondaire); }
</style>
