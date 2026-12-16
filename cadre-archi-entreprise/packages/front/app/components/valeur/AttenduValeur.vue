<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import { hauteurAuto } from '~/utils/personnes'
import { basculerNature, NATURES_VALEUR } from '~/utils/valeur'

/**
 * Carte « Valeur attendue » de l'onglet Valeur (UX-E08-F03, RG-OVA-03, maquette écran 1) : natures en puces à choix multiple, description libre (pleine largeur,
 * grandit avec le texte puis défile ; hauteur par le CSSOM, jamais par un `style` en ligne), rappel « pas forcément en euros ». Hors droit d'écrire : lecture seule.
 */
const props = defineProps<{ nature: readonly string[]; valeurAttendue: string; modifiable: boolean; integre?: boolean }>()
const emit = defineEmits<{ 'update:nature': [nature: string[]]; 'update:valeurAttendue': [texte: string] }>()
const { t } = useI18n()
const zone = ref<HTMLTextAreaElement | null>(null)
const ajuster = (): void => {
  const z = zone.value
  if (z === null) return
  z.style.height = 'auto'
  z.style.height = `${String(hauteurAuto(z.scrollHeight, 68, 320))}px`
}
watch(() => props.valeurAttendue, async () => {
  await nextTick()
  ajuster()
})
onMounted(ajuster)
const basculer = (code: string): void => {
  if (props.modifiable) emit('update:nature', basculerNature(props.nature, code))
}
</script>

<template>
  <component
    :is="integre ? 'div' : Carte"
    :titre="integre ? undefined : t('valeur.attendue.titre')"
  >
    <div class="corps">
      <div>
        <span
          id="valeur-natures"
          class="k"
        >{{ integre ? t('valeur.integre.nature') : t('valeur.attendue.nature') }}</span>
        <div
          class="puces"
          role="group"
          aria-labelledby="valeur-natures"
        >
          <button
            v-for="c in NATURES_VALEUR"
            :key="c"
            type="button"
            class="puce"
            :aria-pressed="nature.includes(c)"
            :disabled="!modifiable"
            @click="basculer(c)"
          >
            {{ t(`priorisation.nature.${c}`) }}
          </button>
        </div>
      </div>
      <div>
        <label
          class="k"
          for="valeur-attendue"
        >{{ integre ? t('valeur.integre.attendue') : t('valeur.attendue.description') }}</label>
        <textarea
          id="valeur-attendue"
          ref="zone"
          :value="valeurAttendue"
          rows="3"
          maxlength="2000"
          :readonly="!modifiable"
          @input="emit('update:valeurAttendue', ($event.target as HTMLTextAreaElement).value)"
        />
      </div>
      <p
        v-if="!integre"
        class="rappel"
      >
        {{ t('valeur.attendue.rappel') }}
      </p>
    </div>
  </component>
</template>

<style scoped>
.corps { display: grid; gap: 0.8rem; }
@media (max-width: 56.25rem) { .corps { grid-template-columns: minmax(0, 1fr); } }
.k { display: block; margin-bottom: 0.3rem; font-size: 0.7rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.puces { display: flex; flex-wrap: wrap; gap: 0.4rem; }
.puce { display: inline-flex; align-items: center; padding: 0.2rem 0.6rem; border: 1px solid var(--bordure-controle); border-radius: 99px; font: inherit; font-size: 0.82rem; cursor: pointer; background: var(--surface); color: var(--texte); }
.puce[aria-pressed='true'] { border-color: var(--couleur-accent); background: var(--surface-douce); color: var(--couleur-accent); font-weight: 600; }
.puce:disabled { cursor: not-allowed; }
textarea { box-sizing: border-box; width: 100%; min-height: 4.2rem; padding: 0.5rem 0.6rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); font: inherit; resize: vertical; overflow-y: auto; background: var(--surface); color: var(--texte); }
.rappel { margin: 0; color: var(--texte-secondaire); font-size: 0.84rem; }
</style>
