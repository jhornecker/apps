<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import DialogueExaminerDoublons from '~/components/socle/DialogueExaminerDoublons.vue'
import { useRapprochement } from '~/composables/useRapprochement'
import { useSession } from '~/composables/useSession'
import { COUPLES_INITIATIVES } from '~/utils/rapprochement-simule'

/**
 * Bandeau de la liste des initiatives : « N couples semblent être la même » + « Examiner », qui ouvre la popin de choix. Réservé à l'architecte et à la gouvernance.
 * Les couples sont des exemples fixes (SIMULÉS) ; les titres et statuts viennent de la vraie liste. Les décisions ne changent que l'écran.
 */
const { t } = useI18n()
const api = useApiObjets()
const { aRole } = useSession()
const { decisions } = useRapprochement()
const existantes = ref<ReadonlySet<string>>(new Set())
onMounted(async () => {
  try {
    existantes.value = new Set((await api.listerObjets<{ id: string }>({ type: 'initiative' })).map((l) => l.id))
  } catch {
    existantes.value = new Set()
  }
})
const aExaminer = computed(() => COUPLES_INITIATIVES.filter((c) => decisions.value[c.cle] === undefined && existantes.value.has(c.a) && existantes.value.has(c.b)))
const ouverte = ref(false)
const LIEN = '🔗'
</script>

<template>
  <div
    v-if="aRole('architecte', 'decideur') && aExaminer.length > 0"
    class="bandeau"
    role="status"
  >
    <span class="signe">{{ LIEN }}</span>
    <div class="texte">
      <strong>{{ aExaminer.length === 1 ? t('rapprochement.initiatives.bandeau_un') : t('rapprochement.initiatives.bandeau_titre', { n: aExaminer.length }) }}</strong>
      <span>{{ t('rapprochement.initiatives.bandeau_aide') }}</span>
    </div>
    <button
      type="button"
      class="bouton principal"
      @click="ouverte = true"
    >
      {{ t('rapprochement.initiatives.examiner') }}
    </button>
    <DialogueExaminerDoublons
      v-if="ouverte"
      :couples="aExaminer"
      @ferme="ouverte = false"
    />
  </div>
</template>

<style scoped>
.bandeau { display: flex; align-items: center; gap: 1rem; padding: 0.75rem 1rem; background: var(--surface-douce); border: 1px solid var(--statut-attente); border-radius: var(--rayon); }
.signe { font-size: 1.4rem; }
.texte { display: grid; flex: 1; font-size: 0.9rem; }
</style>
