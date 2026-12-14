<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import DialogueExaminerDoublons, { type InitiativeResumee } from '~/components/socle/DialogueExaminerDoublons.vue'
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
const initiatives = ref<Record<string, InitiativeResumee>>({})
const texte = (v: unknown): string => (typeof v === 'string' ? v : '')
onMounted(async () => {
  try {
    const lignes = await api.listerObjets({ type: 'initiative' })
    initiatives.value = Object.fromEntries(lignes.map((l) => [texte(l['id']), { id: texte(l['id']), titre: texte(l['titre']), statut: texte(l['statut']), portefeuille: texte(l['portefeuille']), sponsor: texte(l['sponsor']) }]))
  } catch {
    initiatives.value = {}
  }
})
const aExaminer = computed(() => COUPLES_INITIATIVES.filter((c) => decisions.value[c.cle] === undefined && initiatives.value[c.a] !== undefined && initiatives.value[c.b] !== undefined))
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
      :initiatives="initiatives"
      @ferme="ouverte = false"
    />
  </div>
</template>

<style scoped>
.bandeau { display: flex; align-items: center; gap: 1rem; padding: 0.75rem 1rem; background: var(--surface-douce); border: 1px solid var(--statut-attente); border-radius: var(--rayon); }
.signe { font-size: 1.4rem; }
.texte { display: grid; flex: 1; font-size: 0.9rem; }
</style>
