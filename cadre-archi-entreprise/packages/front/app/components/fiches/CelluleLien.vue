<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import PastilleEditable from '~/components/socle/PastilleEditable.vue'
import type { LienApi } from '~/utils/fiches/types'
import { corpsMiseAJourLien, optionsAttributLien } from '~/utils/liens'

/**
 * Attribut énuméré d'un lien (niveau, nature, évaluation, action, bloquant…) dans une liste de liens : un clic ouvre les valeurs
 * disponibles, en choisir une met le lien à jour (`gererLien`). Même geste que les pastilles de statut.
 */
const props = defineProps<{ idObjet: string; lien: LienApi; attribut: string; libelle: string; code: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApiObjets()
const choix = optionsAttributLien(props.lien.type, props.attribut)
const libelleDe = (v: string): string => {
  if (te(`code.${props.code}.${v}`)) return t(`code.${props.code}.${v}`)
  if (te(`fiche.${v}`)) return t(`fiche.${v}`)
  return v
}
const options = (choix?.options ?? []).map((o) => ({ valeur: o, libelle: libelleDe(o), couleur: 'brouillon' as const }))

const ecrire = (valeur: string): Promise<unknown> => api.gererLien(corpsMiseAJourLien(props.idObjet, props.lien, props.attribut, valeur))
</script>

<template>
  <PastilleEditable
    :libelle="libelle"
    couleur="brouillon"
    :options="options"
    :etiquette="t('socle.pastille.changer_valeur', { valeur: libelle })"
    :menu="t('socle.pastille.menu')"
    :ecrire="ecrire"
    @change="emit('change')"
  />
</template>
