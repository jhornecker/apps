<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import DialogueMotif from '~/components/notation/DialogueMotif.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { Axe, Geste, LigneParc } from '~/utils/notation'

/**
 * Case de note du parc (maquette 06) : la note retenue (« ✎ » si forcée, « à saisir » si vide), un clic ouvre les options rendues par le
 * serveur. Une option forcée demande son motif dans un dialogue ; les autres s'écrivent tout de suite (`retenirNotes`).
 */
const props = defineProps<{ ligne: LigneParc; axe: Axe; geste?: Geste }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiNotation()
const a = computed(() => props.ligne[props.axe])
const forcer = ref<number | null>(null)
const libelle = computed(() => (a.value.retenue === null ? t('notation.parc.a_saisir') : `${a.value.retenue}${a.value.mode === 'forcee' ? ` ${t('notation.parc.marque_forcee')}` : ''}`))
const options = computed(() => a.value.options.map((o) => ({ valeur: o.valeur, libelle: t(`notation.resultat.option_${o.mode}`, { note: o.note }) })))
const ecrire = async (valeur: string): Promise<boolean> => {
  const o = a.value.options.find((x) => x.valeur === valeur)
  if (o === undefined) return false
  if (o.mode === 'forcee') {
    forcer.value = o.note
    return false
  }
  await api.retenirNotes({ id: props.ligne.application, [props.axe]: o.mode === 'proposee' ? { mode: 'proposee' } : { mode: o.mode, note: o.note } })
  return true
}
/** Case de l'assistant (maquette 06, « 2 ? ✓ ») : la note qui résulterait des propositions en attente ; ✓ les retient (`retenirPropositionsNotation`). */
const ia = computed(() => a.value.assistant?.note ?? null)
const { envoi, erreur, executer } = useEnvoi()
const retenirIa = async (): Promise<void> => {
  if (await executer(() => api.retenirPropositionsNotation({ id: props.ligne.application, axe: props.axe }))) emit('change')
}
const motif = computed(() => (a.value.mode === 'forcee' ? [t('notation.parc.proposee_info', { note: a.value.proposee ?? t('notation.tiret') }), ...(a.value.motif ? [a.value.motif] : [])] : []))
</script>

<template>
  <span
    class="cellule"
    :class="{ vide: a.retenue === null }"
  >
    <Infobulle
      v-if="motif.length > 0"
      :titre="t(`notation.axe.${axe}`)"
      :liste="motif"
      :focalisable="false"
    >
      <PastilleEditable
        :libelle="libelle"
        :couleur="a.retenue === null ? 'ecart' : 'brouillon'"
        :options="options"
        :etiquette="t('notation.parc.changer', { axe: t(`notation.axe.${axe}`), app: ligne.application, valeur: libelle })"
        :menu="t('notation.parc.menu')"
        :ecrire="ecrire"
        @change="emit('change')"
      />
    </Infobulle>
    <PastilleEditable
      v-else
      :libelle="libelle"
      :couleur="a.retenue === null ? 'ecart' : 'brouillon'"
      :options="options"
      :etiquette="t('notation.parc.changer', { axe: t(`notation.axe.${axe}`), app: ligne.application, valeur: libelle })"
      :menu="t('notation.parc.menu')"
      :ecrire="ecrire"
      @change="emit('change')"
    />
    <Infobulle
      v-if="ia !== null"
      :titre="t('assistant.parc.infobulle', a.assistant?.propositions ?? 0)"
      :focalisable="geste?.permis !== true"
    >
      <span class="ia">
        {{ t('assistant.parc.case', { note: ia }) }}
        <button
          v-if="geste?.permis"
          type="button"
          class="ok-mini"
          :aria-label="t('assistant.parc.retenir', { app: ligne.application, axe: t(`notation.axe.${axe}`), note: ia })"
          :disabled="envoi"
          @click="retenirIa"
        >{{ t('assistant.parc.coche') }}</button>
      </span>
    </Infobulle>
    <MessageErreur :message="erreur" />
    <DialogueMotif
      v-if="forcer !== null"
      :application="ligne.application"
      :titre="ligne.titre"
      :axe="axe"
      :note="forcer"
      :motif="a.motif"
      @ferme="forcer = null"
      @enregistre="forcer = null; emit('change')"
    />
  </span>
</template>

<style scoped>
.cellule { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.3rem; }
.ia { display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.05rem 0.4rem; font-size: 0.85rem; font-style: italic; color: var(--provenance-assistant-texte); background: var(--provenance-assistant-fond); border: 1px solid color-mix(in srgb, var(--provenance-assistant-texte) 30%, var(--surface)); border-radius: var(--rayon-petit); }
.ok-mini { padding: 0.05rem 0.35rem; font-size: 0.7rem; font-style: normal; color: var(--surface); background: var(--provenance-assistant-texte); border: 0; border-radius: 5px; cursor: pointer; }
</style>
