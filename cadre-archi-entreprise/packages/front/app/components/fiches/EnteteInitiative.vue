<script setup lang="ts">
import { usePreparationPorte } from '~/composables/usePreparationPorte'
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { useApiRevues } from '~/api/revues'
import type { RevuesApi } from '~/api/revues.types'
import ParcoursValidation from '~/components/validation/ParcoursValidation.vue'
import EnteteBudgetInitiative from '~/components/budget/EnteteBudgetInitiative.vue'
import type { ValidationApi } from '~/utils/validation'
import { prochaineRevue } from '~/utils/a-completer'

/**
 * Bande d'en-tête condensée de la fiche initiative (variante B, validée par le porteur le 17 décembre) : une seule carte, la frise du parcours sur une ligne
 * à gauche (l'étape en cours avec sa complétude, la date de la prochaine porte dessous ou « Inscrire »), les quatre chiffres du budget à droite avec leur répartition
 * capex · opex. Tout vient des lectures du serveur (validation, revues, montants) ; une panne laisse la partie concernée absente. `prochaine` annonce à la page
 * les attendus de la prochaine porte, qu'elle range à droite des onglets.
 */
const props = defineProps<{ id: string; objet: Readonly<Record<string, unknown>>; version?: string | null | undefined; exerciceId?: string | undefined; budget: boolean }>()
const emit = defineEmits<{ ouvrir: [onglet: string]; prochaine: [porte: { libelle: string; fournis: number; total: number } | null] }>()
const { t } = useI18n()
const preparation = usePreparationPorte()
const api = useApiObjets()
const apiRevues = useApiRevues()
const validation = ref<ValidationApi | undefined>(undefined)
const revues = ref<RevuesApi | undefined>(undefined)
const charger = async (): Promise<void> => {
  try {
    const [v, r] = await Promise.all([api.lireValidation({ id: props.id }), apiRevues.lireRevues({ id: props.id })])
    validation.value = v
    revues.value = r
    const p = prochaineRevue(r)
    emit('prochaine', p === undefined ? null : { libelle: t(`revue.nom_court.${p.type}`), fournis: p.score.fournis, total: p.score.total })
  } catch {
    validation.value = undefined
    revues.value = undefined
    emit('prochaine', null)
  }
}
onMounted(charger)
watch(() => [props.id, props.version], () => void charger())
</script>

<template>
  <section
    class="entete-bande"
    data-testid="entete-initiative"
    :aria-label="t('fiche.frise.titre')"
  >
    <div
      v-if="validation !== undefined && revues !== undefined"
      class="parcours"
      data-testid="frise-ou-on-en-est"
    >
      <ParcoursValidation
        :parcours="validation.parcours"
        :revues="revues"
        :maturite="validation.maturiteChiffrage"
        sans-confiance
        compact
        @action="preparation.ouvrir('prochaine')"
      />
    </div>
    <EnteteBudgetInitiative
      v-if="budget"
      :id="id"
      :objet="objet"
      :version="version"
      :exercice-id="exerciceId"
      bande
    />
  </section>
</template>

<style scoped>
.entete-bande { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 0; padding: 0.55rem 1.1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.parcours { flex: 1 1 47rem; min-width: 0; padding-right: 1.1rem; }
.entete-bande > :deep(.cartouche) { flex: 0 1 auto; min-width: 0; }
@media (max-width: 56.25rem) { .entete-bande > :deep(.cartouche) { flex: 1 1 100%; } .parcours { padding-right: 0; } }
</style>
