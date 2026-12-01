<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import SchemaSvg from '~/components/schemas/SchemaSvg.vue'
import type { VueSchemaApi } from '~/utils/schemas'

/** Carte « Contexte C1 » de la synthèse (maquette 03) : l'aperçu du C1 conservé, et le lien vers l'onglet Schémas. */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ ouvrir: [] }>()
const { t } = useI18n()
const api = useApi()
const vue = ref<VueSchemaApi | null>(null)
const pret = ref(false)
onMounted(async () => {
  try {
    vue.value = (await api.lire<{ schema: VueSchemaApi | null }>(`schemas/${encodeURIComponent(props.id)}/c1`)).schema
  } catch {
    vue.value = null
  } finally {
    pret.value = true
  }
})
</script>

<template>
  <Carte :titre="t('schemas.carte_c1')">
    <template #action>
      <button
        type="button"
        class="lien"
        @click="emit('ouvrir')"
      >
        {{ t('schemas.ouvrir') }}
      </button>
    </template>
    <SchemaSvg
      v-if="vue"
      :disposition="vue.disposition"
      :titre="vue.source.titre"
    />
    <p
      v-else-if="pret"
      class="vide"
    >
      {{ t('schemas.vide_texte') }}
    </p>
  </Carte>
</template>

<style scoped>
.lien { text-decoration: none; font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); cursor: pointer; }
.vide { margin: 0; color: var(--texte-secondaire); }
</style>
