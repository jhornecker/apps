<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PastilleEditable from '~/components/socle/PastilleEditable.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { LienApi } from '~/utils/fiches/types'
import { corpsMiseAJourLien, optionsAttributLien } from '~/utils/liens'

/**
 * Attribut énuméré d'un lien (niveau, nature, évaluation, action, bloquant…) dans une liste de liens : un clic ouvre les valeurs
 * disponibles, en choisir une met le lien à jour (`gererLien`). Même geste que les pastilles de statut.
 */
const props = defineProps<{ idObjet: string; lien: LienApi; attribut: string; libelle: string; code: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const pastille = ref<InstanceType<typeof PastilleEditable> | null>(null)
const choix = optionsAttributLien(props.lien.type, props.attribut)
const libelleDe = (v: string): string => {
  if (te(`code.${props.code}.${v}`)) return t(`code.${props.code}.${v}`)
  if (te(`fiche.${v}`)) return t(`fiche.${v}`)
  return v
}
const options = (choix?.options ?? []).map((o) => ({ valeur: o, libelle: libelleDe(o), couleur: 'brouillon' as const }))

const choisir = async (valeur: string): Promise<void> => {
  if (envoi.value) return
  const ok = await executer(() => api.ecrire('commandes/gererLien', 'POST', corpsMiseAJourLien(props.idObjet, props.lien, props.attribut, valeur)))
  pastille.value?.fermer()
  if (ok) emit('change')
}
</script>

<template>
  <PastilleEditable
    ref="pastille"
    :libelle="libelle"
    couleur="brouillon"
    :options="options"
    :etiquette="`${t('socle.pastille.changer')} : ${libelle}`"
    :menu="t('socle.pastille.menu')"
    :occupe="envoi"
    :erreur="erreur"
    @choisi="choisir"
  />
</template>
