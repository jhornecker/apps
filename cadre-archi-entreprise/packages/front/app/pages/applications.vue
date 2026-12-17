<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import CarteTime from '~/components/notation/CarteTime.vue'

/** Écran Applications : s'ouvre sur la carte TIME, avec les applications en difficulté à côté (choix du porteur, 17 déc.) ; la liste est la deuxième vue (`?vue=liste`). */
const { t } = useI18n()
const route = useRoute()
const vue = ref(route.query['vue'] === 'liste' ? 'liste' : 'carte')
watch(vue, (v) => void navigateTo({ query: { ...route.query, vue: v === 'liste' ? 'liste' : undefined } }, { replace: true }))
const vues = computed(() => [{ cle: 'carte', libelle: t('notation.carte.vue_carte') }, { cle: 'liste', libelle: t('notation.carte.vue_liste') }])
</script>

<template>
  <div class="applications">
    <CarteTime v-if="vue === 'carte'">
      <template #bascule>
        <InterrupteurChoix
          v-model="vue"
          :options="vues"
          :etiquette="t('notation.carte.vue')"
        />
      </template>
    </CarteTime>
    <div
      v-else
      class="liste"
    >
      <InterrupteurChoix
        v-model="vue"
        :options="vues"
        :etiquette="t('notation.carte.vue')"
      />
      <ListeObjets rubrique="applications" />
      <p class="note-adr">
        {{ t('notation.carte.note_adr') }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.applications { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .applications { grid-template-columns: minmax(0, 1fr); } }
.liste { display: grid; gap: 1rem; justify-items: start; min-width: 0; }
.liste > :not(:first-child) { justify-self: stretch; }
.note-adr { margin: 0.75rem 0 0; color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
