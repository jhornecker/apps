<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { TypeObjet } from '~/composables/useI18nStatut'
import { lireErreurApi } from '~/utils/actions'
import PastilleEditable from './PastilleEditable.vue'

/**
 * Statut d'un objet, modifiable d'un clic : la pastille ouvre les statuts que le serveur annonce atteignables
 * (`statutsAtteignables`) ; en choisir un appelle `changerStatut`. Sans statut atteignable (rôle, état final, flux décidé
 * ailleurs), c'est une simple pastille. Un seul composant pour tous les types, partout où un statut s'affiche.
 */
const props = defineProps<{ id: string; type: TypeObjet; statut: string; atteignables?: readonly string[] | undefined; empreinte?: string | null }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const { libelleStatut } = useI18nStatut()
const api = useApi()
const envoi = ref(false)
const erreur = ref('')
const pastille = ref<InstanceType<typeof PastilleEditable> | null>(null)

const choisir = async (vers: string): Promise<void> => {
  if (envoi.value) return
  envoi.value = true
  erreur.value = ''
  try {
    await api.ecrire('commandes/changerStatut', 'POST', { id: props.id, vers, ...(props.empreinte ? { empreinte: props.empreinte } : {}) })
    pastille.value?.fermer()
    emit('change')
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
    pastille.value?.fermer()
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <PastilleEditable
    ref="pastille"
    :type="type"
    :code="statut"
    :options="(atteignables ?? []).map((s) => ({ valeur: s, type, code: s }))"
    :etiquette="`${t('socle.statut.changer')} : ${libelleStatut(type, statut)}`"
    :menu="t('socle.statut.menu')"
    :occupe="envoi"
    :erreur="erreur"
    @choisi="choisir"
  />
</template>
