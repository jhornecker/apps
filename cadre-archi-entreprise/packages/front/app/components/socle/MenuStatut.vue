<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import type { TypeObjet } from '~/composables/useI18nStatut'
import FormulaireCommande from '~/components/socle/FormulaireCommande.vue'
import type { ActionConfig } from '~/utils/actions'
import { configMotifStatut, motifRequisPourStatut } from '~/utils/decision'
import PastilleEditable from './PastilleEditable.vue'

/**
 * Statut d'un objet, modifiable d'un clic : la pastille ouvre les statuts que le serveur annonce atteignables
 * (`statutsAtteignables`) ; en choisir un appelle `changerStatut`. Sans statut atteignable (rôle, état final, flux décidé
 * ailleurs), c'est une simple pastille. Un seul composant pour tous les types, partout où un statut s'affiche.
 */
const props = defineProps<{ id: string; type: TypeObjet; statut: string; atteignables?: readonly string[] | undefined; empreinte?: string | null; /** Catégorie rappelée devant la valeur (« Cycle de vie : actuelle »), pour une étiquette qui parle d'elle-même. */ prefixe?: string }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { libelleStatut } = useI18nStatut()
const api = useApiObjets()

/** Transition qui défait ou retire une décision (ADR) : le statut ne change qu'avec un motif, demandé dans un dialogue. */
const motif = ref<ActionConfig | undefined>(undefined)
const motifDonne = (): void => {
  motif.value = undefined
  emit('change')
}

/** Écrit le statut choisi ; rend `false` quand un motif est d'abord requis (le dialogue prend le relais). */
const ecrire = async (vers: string): Promise<boolean> => {
  if (motifRequisPourStatut(props.type, props.statut, vers)) {
    motif.value = configMotifStatut(vers)
    return false
  }
  await api.changerStatut({ id: props.id, vers, ...(props.empreinte ? { empreinte: props.empreinte } : {}) })
  return true
}
</script>

<template>
  <PastilleEditable
    :type="type"
    :code="statut"
    :libelle="prefixe === undefined ? undefined : `${prefixe} : ${libelleStatut(type, statut)}`"
    :options="(atteignables ?? []).map((s) => ({ valeur: s, type, code: s }))"
    :etiquette="`${t('socle.statut.changer')} : ${libelleStatut(type, statut)}`"
    :menu="t('socle.statut.menu')"
    :ecrire="ecrire"
    @change="emit('change')"
  />
  <!-- Le dialogue vit dans une cellule de tableau « ouvrable » : ses clics ne doivent pas atteindre la ligne (ils ouvriraient la fiche). -->
  <span
    v-if="motif"
    @click.stop
    @keydown.stop
  >
    <FormulaireCommande
      :action="motif"
      :id-objet="id"
      @fait="motifDonne"
      @ferme="motif = undefined"
    />
  </span>
</template>
