<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import DialogueMotif from '~/components/notation/DialogueMotif.vue'
import type { Axe, LigneParc } from '~/utils/notation'

/**
 * Case de note du parc (maquette 06) : la note retenue (« ✎ » si forcée, « à saisir » si vide), un clic ouvre les options rendues par le
 * serveur. Une option forcée demande son motif dans un dialogue ; les autres s'écrivent tout de suite (`retenirNotes`).
 */
const props = defineProps<{ ligne: LigneParc; axe: Axe }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApi()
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
  await api.ecrire('commandes/retenirNotes', 'POST', { id: props.ligne.application, [props.axe]: o.mode === 'proposee' ? { mode: 'proposee' } : { mode: o.mode, note: o.note } })
  return true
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
.cellule { display: inline-flex; }
</style>
