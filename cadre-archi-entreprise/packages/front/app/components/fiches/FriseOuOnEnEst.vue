<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import ParcoursValidation from '~/components/validation/ParcoursValidation.vue'
import type { ValidationApi } from '~/utils/validation'

/**
 * Frise « Vous êtes ici » en haut de la synthèse d'une initiative (UX-E20, décision G1) : l'étape en cours, la prochaine échéance
 * de gouvernance et l'avancement des attendus tiennent en une phrase au-dessus du parcours. Tout vient de la lecture de validation
 * (serveur) ; une panne laisse la frise absente sans toucher au reste de la synthèse.
 */
const props = defineProps<{ id: string }>()
const { t, d } = useI18n()
const api = useApiObjets()
const validation = ref<ValidationApi | undefined>(undefined)
const charger = async (): Promise<void> => {
  try {
    validation.value = await api.lireValidation({ id: props.id })
  } catch {
    validation.value = undefined
  }
}
onMounted(charger)
watch(() => props.id, () => { validation.value = undefined; void charger() })

/** Les « étapes » comptées par la phrase sont les phases (idée, avant-projet, construction, livrée) ; les portes sont des jalons entre elles. */
const phases = computed(() => (validation.value?.parcours ?? []).filter((e) => e.code !== 'porte_a' && e.code !== 'porte_b'))
const courante = computed(() => phases.value.findIndex((e) => e.etat === 'courant'))
const porteProchaine = computed(() => {
  const p = validation.value?.gouvernance.prochaine
  return p === null || p === undefined ? undefined : validation.value?.portes.find((x) => x.code === p.porte)
})
const date = (iso: string): string => d(new Date(`${iso}T00:00:00`), 'court')
const phrase = computed(() => {
  const v = validation.value
  if (v === undefined || courante.value < 0) return ''
  const etape = phases.value[courante.value]
  if (etape === undefined) return ''
  const base = t('fiche.frise.etape', { n: courante.value + 1, total: phases.value.length, etape: t(`validation.parcours.${etape.code}`) })
  const p = porteProchaine.value
  if (p === undefined) return base
  const quand = p.prevue === null ? t('fiche.frise.sans_date') : t('fiche.frise.au', { instance: t(`validation.porte.instance.${p.instance}`), date: date(p.prevue) })
  return `${base} ${t('fiche.frise.echeance', { porte: p.code.toUpperCase(), quand, fournis: p.score.fournis, total: p.score.total })}`
})
</script>

<template>
  <section
    v-if="validation !== undefined"
    class="frise"
    :aria-label="t('fiche.frise.titre')"
    data-testid="frise-ou-on-en-est"
  >
    <p
      v-if="phrase"
      class="phrase"
    >
      {{ phrase }}
    </p>
    <ParcoursValidation
      :parcours="validation.parcours"
      :portes="validation.portes"
      :maturite="validation.maturiteChiffrage"
      marquer-ici
      sans-confiance
    />
  </section>
</template>

<style scoped>
.frise { padding: 1rem 1.25rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); display: grid; gap: 1rem; }
.phrase { margin: 0; }
</style>
