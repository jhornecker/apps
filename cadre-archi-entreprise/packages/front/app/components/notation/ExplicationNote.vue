<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Proposition } from '~/utils/notation'

/** Explication de la note proposée, telle que le serveur l'a calculée : critères comptés, moyenne, note, plafond. */
const props = defineProps<{ proposition: Proposition }>()
const { t, n } = useI18n()
const sep = computed(() => t('notation.explication.separateur'))
const detail = computed(() => props.proposition.comptes.map((c) => t('notation.explication.detail', { critere: t(`notation.critere.${c.critere}`), valeur: c.valeur })).join(sep.value))
const plafond = computed(() => props.proposition.criteresAuPlusBas.map((c) => t(`notation.critere.${c}`)).join(sep.value))
</script>

<template>
  <p class="explication">
    <template v-if="proposition.note === null">
      {{ t('notation.explication.aucun') }}
    </template>
    <template v-else>
      {{ t('notation.explication.moyenne', { n: proposition.comptes.length, detail, moyenne: n(proposition.moyenne ?? 0, 'decimal1'), note: proposition.note }, proposition.comptes.length) }}<b
        v-if="proposition.plafonnee"
        class="plafond"
      >{{ t('notation.explication.plafond', { criteres: plafond }) }}</b>
    </template>
  </p>
</template>

<style scoped>
.explication { margin: 0; font-size: 0.82rem; }
.plafond { color: var(--texte-ecart); }
</style>
