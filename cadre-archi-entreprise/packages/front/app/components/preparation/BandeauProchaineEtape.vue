<script setup lang="ts">
import { usePreparationPorte } from '~/composables/usePreparationPorte'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiRevues } from '~/api/revues'
import type { RevuesApi } from '~/api/revues.types'
import { prochaineRevue } from '~/utils/a-completer'
import type { FicheVue } from '~/utils/fiches/types'

/**
 * Bandeau « Prochaine étape » de la Synthèse (UX-E40) : un seul bouton, qui ouvre le parcours de préparation sur place. Il lit la prochaine revue servie par le serveur
 * (attendus, score, séance visée) ; aucune règle ici. Il remplace les deux « Compléter → » de l'ancienne carte « À compléter ».
 */
const props = defineProps<{ fiche: FicheVue }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApiRevues()
const preparation = usePreparationPorte()
const revues = ref<RevuesApi | undefined>(undefined)
const charger = async (): Promise<void> => {
  try { revues.value = await api.lireRevues({ id: props.fiche.id }) } catch { revues.value = undefined }
}
onMounted(charger)
watch(() => [props.fiche.id, props.fiche.empreinte, preparation.ouverte.value], () => void charger())
const revue = computed(() => prochaineRevue(revues.value))
const porte = computed(() => (revue.value?.type === 'b' ? 'B' : 'A'))
const reste = computed(() => (revue.value === undefined ? 0 : revue.value.score.total - revue.value.score.fournis))
const pret = computed(() => revue.value !== undefined && reste.value === 0)
const commence = computed(() => (revue.value?.score.fournis ?? 0) > 0)
const libelleBouton = computed(() => (pret.value ? t('preparation.bandeau.inscrire') : commence.value ? t('preparation.bandeau.reprendre') : t('preparation.bandeau.preparer', { porte: porte.value })))
</script>

<template>
  <section
    v-if="revue !== undefined"
    class="prochaine"
    data-testid="bandeau-prochaine-etape"
    :aria-label="t('preparation.bandeau.prochaine', { porte: porte })"
  >
    <div class="texte">
      <strong>{{ t('preparation.bandeau.prochaine', { porte }) }}</strong>
      <span class="det">{{ pret ? t('preparation.bandeau.tout_pret') : t('preparation.bandeau.reste', { n: reste, total: revue.score.total }, reste) }}<template v-if="revue.seance"> · {{ date(revue.seance.date) }}</template></span>
      <progress
        :value="revue.score.pourcent"
        max="100"
        :aria-label="t('validation.onglet.attendus', { fournis: revue.score.fournis, total: revue.score.total })"
      />
    </div>
    <NuxtLink
      class="bouton principal"
      :to="preparation.lien('prochaine')"
      data-testid="bandeau-bouton"
    >
      {{ libelleBouton }}
    </NuxtLink>
  </section>
</template>

<style scoped>
.prochaine { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 1.5rem; padding: 0.8rem 1.1rem; border: 1px solid color-mix(in srgb, var(--couleur-accent) 35%, var(--bordure)); border-radius: var(--rayon); background: color-mix(in srgb, var(--couleur-accent) 6%, var(--surface)); }
.texte { flex: 1 1 24rem; display: grid; gap: 0.25rem; min-width: 0; }
.det { color: var(--texte-secondaire); font-size: 0.875rem; }
progress { width: min(18rem, 100%); }
</style>
