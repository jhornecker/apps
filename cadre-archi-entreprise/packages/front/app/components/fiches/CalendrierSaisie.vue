<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SaisieCalendrierApi } from '~/api/objets.types'
import { useApercuCalendrier } from '~/composables/useApercuCalendrier'
import { libelleTrimestre } from '~/utils/edition-rubriques'
import type { CalendrierApi } from '~/utils/fiches/types'

/**
 * Rubrique « Calendrier » du formulaire d'une initiative (UX-E20, décision J6) : on saisit le début et la durée, ou la fin (avec la durée, ou seule
 * quand l'équipe permet de la tirer du budget). La fin ou le début calculé vient de l'aperçu du serveur, jamais d'un calcul local ; les refus du
 * serveur sont affichés tels quels, dans une zone annoncée (`role="status"`) que chaque champ cite (`aria-describedby`) et qui les marque invalides
 * (`aria-invalid`) tant que le serveur refuse. Le composant n'écrit rien : il annonce `saisie` (la saisie à enregistrer, `null` si rien n'a changé ou si elle est incomplète).
 */
const props = defineProps<{ id: string; calendrier: CalendrierApi | null }>()
const emit = defineEmits<{ 'update:saisie': [saisie: SaisieCalendrierApi | null] }>()
const { t } = useI18n()

const debutInitial = props.calendrier?.debut ?? ''
const dureeInitiale = props.calendrier?.debut == null ? '' : String(props.calendrier.duree)
const mode = ref<'debut' | 'fin'>('debut')
const debut = ref(debutInitial)
const fin = ref('')
const duree = ref(dureeInitiale)

/** Début souhaité : liste de trimestres (de l'an dernier à dans cinq ans), la valeur actuelle y reste toujours. */
const trimestres = computed(() => {
  const an = new Date().getFullYear()
  const liste = Array.from({ length: 7 * 4 }, (_, i) => `${an - 1 + Math.floor(i / 4)}-T${(i % 4) + 1}`)
  return debutInitial !== '' && !liste.includes(debutInitial) ? [debutInitial, ...liste] : liste
})

const dureeLue = computed<number | null>(() => {
  const n = Number(duree.value)
  return duree.value.trim() !== '' && Number.isInteger(n) ? n : null
})
/** Saisie à enregistrer : seulement quand elle diffère de l'état connu ; la validité (bornes, durée requise) est jugée par le serveur. */
const saisie = computed<SaisieCalendrierApi | null>(() => {
  if (mode.value === 'debut') {
    if (debut.value === '' || dureeLue.value === null) return null
    if (debut.value === debutInitial && String(dureeLue.value) === dureeInitiale) return null
    return { mode: 'debut', debut: debut.value, duree: dureeLue.value }
  }
  if (fin.value === '') return null
  return { mode: 'fin', fin: fin.value, duree: dureeLue.value }
})
watch(saisie, (s) => emit('update:saisie', s), { immediate: true, deep: true })

const { apercu, refus, chargement } = useApercuCalendrier(() => props.id, () => saisie.value)
const debutAffiche = computed(() => (apercu.value?.calendrier.debut ?? ''))
const finAffichee = computed(() => (apercu.value?.calendrier.fin ?? (saisie.value === null ? (props.calendrier?.fin ?? '') : '')))
const trim = (code: string): string => (code === '' ? '—' : libelleTrimestre(code))
</script>

<template>
  <div
    class="calendrier"
    data-testid="calendrier-saisie"
  >
    <p class="aide">
      {{ t(mode === 'fin' ? 'edition.calendrier_aide_fin' : 'edition.calendrier_aide') }}
    </p>
    <div
      class="mode"
      role="radiogroup"
      :aria-label="t('edition.mode.etiquette')"
    >
      <label><input
        v-model="mode"
        type="radio"
        value="debut"
        data-testid="mode-debut"
      > {{ t('edition.mode.debut') }}</label>
      <label><input
        v-model="mode"
        type="radio"
        value="fin"
        data-testid="mode-fin"
      > {{ t('edition.mode.fin') }}</label>
    </div>
    <div class="champs">
      <div
        v-if="mode === 'debut'"
        class="champ"
      >
        <label for="e-debut">{{ t('edition.champ.dateSouhaitee') }}</label>
        <select
          id="e-debut"
          v-model="debut"
          aria-describedby="e-calendrier-calcule"
          :aria-invalid="refus !== '' ? 'true' : undefined"
        >
          <option value="">
            {{ t('edition.choisir') }}
          </option>
          <option
            v-for="q in trimestres"
            :key="q"
            :value="q"
          >
            {{ libelleTrimestre(q) }}
          </option>
        </select>
      </div>
      <div
        v-else
        class="champ"
      >
        <label for="e-fin-souhaitee">{{ t('edition.fin_souhaitee') }}</label>
        <select
          id="e-fin-souhaitee"
          v-model="fin"
          aria-describedby="e-calendrier-calcule"
          :aria-invalid="refus !== '' ? 'true' : undefined"
        >
          <option value="">
            {{ t('edition.choisir') }}
          </option>
          <option
            v-for="q in trimestres"
            :key="q"
            :value="q"
          >
            {{ libelleTrimestre(q) }}
          </option>
        </select>
      </div>
      <div class="champ">
        <label for="e-duree">{{ t('edition.champ.dureeTrimestres') }}</label>
        <input
          id="e-duree"
          v-model="duree"
          type="text"
          inputmode="numeric"
          :aria-describedby="mode === 'fin' ? 'e-duree-aide e-calendrier-calcule' : 'e-calendrier-calcule'"
          :aria-invalid="refus !== '' ? 'true' : undefined"
        >
        <p
          v-if="mode === 'fin'"
          id="e-duree-aide"
          class="aide"
        >
          {{ t('edition.duree_facultative') }}
        </p>
      </div>
    </div>
    <p
      id="e-calendrier-calcule"
      class="calcule"
      data-testid="fin-calculee"
      role="status"
      aria-live="polite"
    >
      <template v-if="refus !== ''">
        <span data-testid="refus-calendrier">{{ refus }}</span>
      </template>
      <template v-else-if="chargement">
        {{ t('edition.calendrier_calcul') }}
      </template>
      <template v-else-if="mode === 'debut'">
        {{ t('edition.fin') }} :
        <strong>{{ trim(finAffichee) }}</strong>
        <span v-if="finAffichee !== ''"> · {{ t('edition.calculee') }}</span>
      </template>
      <template v-else>
        {{ t('edition.debut_calcule') }} :
        <strong>{{ trim(debutAffiche) }}</strong>
        <span v-if="apercu?.origineDuree === 'budget'"> · {{ t('edition.duree_budget', { n: apercu.calendrier.duree }, apercu.calendrier.duree) }}</span>
      </template>
    </p>
  </div>
</template>

<style scoped>
.calendrier { display: grid; gap: 0.75rem; grid-column: 1 / -1; }
@media (max-width: 56.25rem) { .calendrier { grid-template-columns: minmax(0, 1fr); } }
.champs { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 0.75rem; }
.champ { display: grid; gap: 0.3rem; align-content: start; grid-column: span 2; }
@media (max-width: 56.25rem) { .champ { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 800px) { .champ { grid-column: 1 / -1; } }
.mode { display: flex; gap: 1.25rem; }
.mode label { font-weight: 400; }
.calcule { margin: 0; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); font-size: 0.9rem; }
label { font-weight: 600; font-size: 0.9rem; }
input[type='text'], select { font: inherit; padding: 0.45rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.aide { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
</style>
