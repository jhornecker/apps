<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { pastilleModifiable } from '~/utils/edition'
import { couleurChamp } from '~/utils/statuts'
import type { TypeObjet } from '~/composables/useI18nStatut'
import type { ObjetApi } from '~/utils/fiches/types'
import PastilleEditable from '~/components/socle/PastilleEditable.vue'

/**
 * Pastille d'un champ à choix du bandeau (catégorie, classement, niveau…) : modifiable d'un clic quand le serveur annonce le champ
 * modifiable, sinon simple pastille. Même geste que le statut ; l'écriture passe par la commande de modification du type.
 */
const props = defineProps<{ type: TypeObjet; objet: ObjetApi; modifiable: readonly string[]; empreinte?: string | null; cle: string; code?: string | undefined; libelle: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const { aRole } = useSession()
const api = useApiObjets()

const modifiable = computed(() => pastilleModifiable(props.type, props.cle, props.modifiable, aRole('architecte')))
const libelleDe = (valeur: string): string => {
  const cle = `code.${props.code ?? props.cle}.${valeur}`
  return te(cle) ? t(cle) : valeur
}
/** Nom accessible : le champ puis la valeur (« Modifier la valeur — Priorité : P2 »), pour distinguer les pastilles du bandeau. */
const etiquette = computed(() => {
  const cle = `fiche.champ.${props.cle}`
  return te(cle) ? t('socle.pastille.changer_champ', { champ: t(cle), valeur: props.libelle }) : t('socle.pastille.changer_valeur', { valeur: props.libelle })
})
const couleur = computed(() => couleurChamp(props.cle, props.objet[props.cle]))
const options = computed(() => (modifiable.value?.options ?? []).map((o) => ({ valeur: o, libelle: libelleDe(o), couleur: 'brouillon' as const })))

const ecrire = async (valeur: string): Promise<boolean> => {
  const m = modifiable.value
  if (m === undefined) return false
  const { commande, corps } = m.ecrire(props.objet, valeur, props.empreinte ?? null)
  await api.executerCommande(commande, corps)
  return true
}
</script>

<template>
  <PastilleEditable
    :libelle="libelle"
    :couleur="couleur"
    :options="options"
    :etiquette="etiquette"
    :menu="t('socle.pastille.menu')"
    :ecrire="ecrire"
    @change="emit('change')"
  />
</template>
