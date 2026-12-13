<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import { useContextePage } from '~/composables/useContextePage'
import { cleContexte } from '~/utils/contexte-page'

/**
 * « Contexte utilisé : Fiche INI-007 · onglet Synthèse » (RG-CTX-08) : ce que l'assistant sait de la page, dit à l'utilisateur avant qu'il écrive.
 * Le serveur revalide ce contexte ; le bandeau ne dit que ce que la page a déclaré. Annoncé poliment quand il change.
 */
const { t } = useI18n()
const { declaration } = useContextePage()
const vue = computed(() => declaration.value.vue)
const cle = computed(() => cleContexte(vue.value))
</script>

<template>
  <p
    class="contexte"
    role="status"
    :aria-label="t('chat.contexte.region')"
    data-testid="bandeau-contexte"
  >
    <template v-if="vue.genre === 'autre'">
      {{ t('chat.contexte.aucun') }}
    </template>
    <template v-else>
      <span>{{ t('chat.contexte.utilise') }}</span>{{ ' ' }}
      <i18n-t
        v-if="vue.genre === 'fiche'"
        :keypath="cle"
        tag="b"
        scope="global"
      >
        <template #id>
          <IdLink :id="vue.objet" />
        </template>
        <template #onglet>
          {{ vue.onglet }}
        </template>
      </i18n-t>
      <template v-else-if="vue.genre === 'liste'">
        <b>{{ t(cle, { rubrique: vue.rubrique, nombre: vue.nombre }, vue.nombre) }}</b>{{ ' ' }}
        <span v-if="vue.filtres > 0">{{ t('budget.symbole.point') }} {{ t('chat.contexte.filtres', { n: vue.filtres }, vue.filtres) }}</span>
      </template>
      <b v-else>{{ t(cle, { campagne: vue.campagne }) }}</b>
    </template>
  </p>
</template>

<style scoped>
.contexte { display: flex; flex-wrap: wrap; gap: 0.3rem 0.5rem; align-items: center; margin: 0; padding: 0.4rem 0.9rem; font-size: 0.8125rem; color: var(--texte-secondaire); background: var(--surface-douce); border-bottom: 1px solid var(--bordure); }
.contexte b { color: var(--texte); font-weight: 600; }
</style>
