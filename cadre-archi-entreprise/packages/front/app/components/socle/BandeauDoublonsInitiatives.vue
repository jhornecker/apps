<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiRapprochement } from '~/api/rapprochement'
import type { SortieDoublonsInitiatives } from '~/api/rapprochement.types'
import DialogueExaminerDoublons from '~/components/socle/DialogueExaminerDoublons.vue'
import { useSession } from '~/composables/useSession'

/**
 * Bandeau de la liste des initiatives : « N couples semblent être la même » + « Examiner », qui ouvre la popin de choix. Les couples et leurs raisons viennent du serveur
 * (`GET initiatives/duplicates`, réservé à l'architecte et à la gouvernance) : le rôle ne sert qu'à ne pas appeler la route pour les autres ; sur un refus (403) ou une erreur, rien n'est montré.
 */
const emit = defineEmits<{ fusionne: [] }>()
const { t } = useI18n()
const api = useApiRapprochement()
const { aRole } = useSession()
const doublons = ref<SortieDoublonsInitiatives>({ couples: [], libelles: {} })
const ouverte = ref(false)
const lire = async (): Promise<void> => {
  try {
    doublons.value = await api.doublonsInitiatives()
  } catch {
    doublons.value = { couples: [], libelles: {} }
  }
}
watch(() => aRole('architecte') || aRole('decideur'), (concerne) => {
  if (concerne) void lire()
}, { immediate: true })
const decide = async (type: 'distinctes' | 'liees' | 'fusionnees'): Promise<void> => {
  await lire()
  if (type === 'fusionnees') emit('fusionne')
}
const nombre = computed(() => doublons.value.couples.length)
const LIEN = '🔗'
</script>

<template>
  <div
    v-if="nombre > 0"
    class="bandeau"
    role="status"
  >
    <span class="signe">{{ LIEN }}</span>
    <div class="texte">
      <strong>{{ nombre === 1 ? t('rapprochement.initiatives.bandeau_un') : t('rapprochement.initiatives.bandeau_titre', { n: nombre }) }}</strong>
      <span>{{ t('rapprochement.initiatives.bandeau_aide') }}</span>
    </div>
    <button
      type="button"
      class="bouton principal"
      @click="ouverte = true"
    >
      {{ t('rapprochement.initiatives.examiner') }}
    </button>
  </div>
  <DialogueExaminerDoublons
    v-if="ouverte"
    :couples="doublons.couples"
    :libelles="doublons.libelles"
    @ferme="ouverte = false"
    @decide="decide"
  />
</template>

<style scoped>
.bandeau { display: flex; align-items: center; gap: 1rem; padding: 0.75rem 1rem; background: var(--surface-douce); border: 1px solid var(--statut-attente); border-radius: var(--rayon); }
.signe { font-size: 1.4rem; }
.texte { display: grid; flex: 1; font-size: 0.9rem; }
@media (max-width: 56.25rem) { .texte { grid-template-columns: minmax(0, 1fr); } }
</style>
