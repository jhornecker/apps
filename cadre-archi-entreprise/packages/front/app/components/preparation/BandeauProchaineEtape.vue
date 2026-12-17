<script setup lang="ts">
import { usePreparationPorte } from '~/composables/usePreparationPorte'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiRevues } from '~/api/revues'
import type { RevuesApi } from '~/api/revues.types'
import { prochaineRevue, questionsManquantes } from '~/utils/a-completer'
import type { FicheVue } from '~/utils/fiches/types'

/**
 * Bandeau « Prochaine étape » de la Synthèse (UX-E40) : un seul bouton, qui ouvre le parcours de préparation sur place. Il lit la prochaine revue servie par le serveur
 * (attendus, score, séance visée) ; aucune règle ici. Il remplace les deux « Compléter → » de l'ancienne carte « À compléter ».
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ ouvrir: [onglet: string] }>()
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
/** Demande d'opportunité incomplète tant que des questions de qualification restent sans réponse : le gros bouton le dit d'abord. */
const demandeIncomplete = computed(() => props.fiche.statut === 'brouillon' && questionsManquantes((props.fiche.brut['qualification'] ?? {}) as never).length > 0)
const libelleBouton = computed(() => {
  if (demandeIncomplete.value) return t('preparation.bandeau.completer_demande')
  const p = { porte: porte.value }
  if (pret.value) return t('preparation.bandeau.inscrire')
  return commence.value ? t('preparation.bandeau.reprendre_porte', p) : t('preparation.bandeau.preparer', p)
})
</script>

<template>
  <section
    class="prochaine"
    data-testid="bandeau-prochaine-etape"
    :aria-label="t('preparation.bandeau.prochaine', { porte: porte })"
  >
    <button
      v-if="demandeIncomplete"
      type="button"
      class="bouton principal gros"
      data-testid="bandeau-bouton"
      @click="emit('ouvrir', 'qualification-valeur')"
    >
      {{ libelleBouton }}
    </button>
    <NuxtLink
      v-else
      class="bouton principal gros"
      :to="preparation.lien('prochaine')"
      data-testid="bandeau-bouton"
    >
      {{ libelleBouton }}
    </NuxtLink>
    <div class="texte">
      <strong>{{ demandeIncomplete ? t('preparation.bandeau.demande_reste') : t('preparation.bandeau.prochaine', { porte }) }}</strong>
      <span
        v-if="!demandeIncomplete"
        class="det"
      >{{ pret ? t('preparation.bandeau.tout_pret') : t('preparation.bandeau.reste', { n: reste, total: revue.score.total }, reste) }}<template v-if="revue.seance"> · {{ date(revue.seance.date) }}</template></span>
      <progress
        v-if="!demandeIncomplete && revue !== undefined"
        :value="revue.score.pourcent"
        max="100"
        :aria-label="t('validation.onglet.attendus', { fournis: revue.score.fournis, total: revue.score.total })"
      />
    </div>
  </section>
</template>

<style scoped>
.prochaine { display: grid; gap: 0.6rem; padding: 0.8rem; border: 1px solid color-mix(in srgb, var(--couleur-accent) 35%, var(--bordure)); border-radius: var(--rayon); background: color-mix(in srgb, var(--couleur-accent) 6%, var(--surface)); }
.gros { text-decoration: none; display: flex; justify-content: center; align-items: center; width: 100%; min-height: 3.5rem; font-size: 1.15rem; font-weight: 700; text-align: center; box-sizing: border-box; }
.texte { display: grid; gap: 0.25rem; min-width: 0; }
.det { color: var(--texte-secondaire); font-size: 0.875rem; }
progress { width: 100%; }
@media (max-width: 44rem) { .prochaine { position: sticky; bottom: 0.5rem; z-index: 5; box-shadow: 0 4px 14px rgb(0 0 0 / 0.18); } .texte { display: none; } }
</style>
