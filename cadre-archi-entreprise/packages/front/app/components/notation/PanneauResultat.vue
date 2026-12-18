<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { AxeApercu } from '~/api/notation.types'
import ExplicationNote from '~/components/notation/ExplicationNote.vue'
import type { OptionRetenue } from '~/utils/notation'

/**
 * « Note proposée et retenue » d'une adéquation (UX-E19) : la note proposée du serveur, le choix de la note retenue parmi les options du serveur,
 * et le motif quand la note est forcée (le serveur dit quand le demander).
 */
defineProps<{ apercu: AxeApercu; modifiable: boolean; titre: string; axe: 'sante' | 'adequation' }>()
const retenue = defineModel<string>('retenue', { required: true })
const motif = defineModel<string>('motif', { required: true })
const { t } = useI18n()
const libelleOption = (o: OptionRetenue): string => t(`notation.resultat.option_${o.mode}`, { note: o.note })
</script>

<template>
  <Carte
    class="resultat"
    :titre="titre"
  >
    <div class="ligne">
      <span>{{ t('adequation.note.proposee') }}</span>
      <b :data-proposee="axe">{{ apercu.proposition.note ?? t('notation.tiret') }}</b>
    </div>
    <div class="ligne">
      <label :for="`retenue-${axe}`">{{ t('adequation.note.retenue') }}</label>
      <select
        :id="`retenue-${axe}`"
        v-model="retenue"
        class="selecteur"
        :disabled="!modifiable"
      >
        <option
          v-if="retenue === '' || apercu.options.length === 0"
          value=""
        >
          {{ t('notation.resultat.option_aucune') }}
        </option>
        <option
          v-for="o in apercu.options"
          :key="o.valeur"
          :value="o.valeur"
        >
          {{ libelleOption(o) }}
        </option>
      </select>
    </div>
    <ExplicationNote :proposition="apercu.proposition" />
    <div
      v-if="apercu.motifDemande"
      class="motif"
    >
      <label :for="`motif-${axe}`">{{ t('notation.resultat.motif') }} <span class="discret">{{ t('notation.resultat.motif_conseil') }}</span></label>
      <textarea
        :id="`motif-${axe}`"
        v-model="motif"
        :aria-label="t(`notation.resultat.motif_${axe}`)"
        :readonly="!modifiable"
        maxlength="500"
      />
    </div>
  </Carte>
</template>

<style scoped>
.ligne { display: flex; justify-content: space-between; align-items: center; gap: 0.6rem; padding: 0.35rem 0; font-size: 0.88rem; border-bottom: 1px solid var(--bordure); }
.ligne:last-child { border-bottom: 0; }
.ligne b { font-size: 1.05rem; }
.ligne .selecteur { max-width: 10rem; font-size: 0.85rem; padding: 0.3rem 0.5rem; }
.motif { display: grid; gap: 0.3rem; padding: 0.4rem 0; font-size: 0.82rem; font-weight: 600; }
@media (max-width: 56.25rem) { .motif { grid-template-columns: minmax(0, 1fr); } }
.motif textarea { font: inherit; font-weight: 400; font-size: 0.88rem; min-height: 3.2rem; resize: vertical; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; font-weight: 400; }
.pastilles { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; justify-content: flex-end; }
.ecart { color: var(--texte-ecart); font-size: 0.8rem; font-weight: 700; }
</style>
