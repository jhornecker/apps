<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import CarteTime from '~/components/notation/CarteTime.vue'

/** Écran Applications (maquette 02) : s'ouvre sur la liste (configuration `utils/listes.ts`) ; la carte TIME en bulles est la deuxième vue (`?vue=carte`, charte des visualisations). */
const { t } = useI18n()
const route = useRoute()
const vue = ref(route.query['vue'] === 'carte' ? 'carte' : 'liste')
watch(vue, (v) => void navigateTo({ query: { ...route.query, vue: v === 'carte' ? 'carte' : undefined } }, { replace: true }))
const vues = computed(() => [{ cle: 'liste', libelle: t('notation.carte.vue_liste') }, { cle: 'carte', libelle: t('notation.carte.vue_carte') }])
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
