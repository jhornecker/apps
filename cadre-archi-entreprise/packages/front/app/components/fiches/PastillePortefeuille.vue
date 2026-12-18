<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import PastilleEditable from '~/components/socle/PastilleEditable.vue'
import Pill from '~/components/socle/Pill.vue'
import type { ObjetApi } from '~/utils/fiches/types'

/**
 * Portefeuille d'une initiative : pastille de l'en-tête et ligne de la Synthèse. Modifiable d'un clic quand le serveur annonce le
 * champ modifiable (liste = portefeuilles du Paramétrage), sinon simple pastille. L'écriture passe par `modifierObjet` ; le serveur
 * revalide le droit et l'état de l'initiative.
 */
const props = defineProps<{ objet: ObjetApi; modifiable: readonly string[]; empreinte?: string | null; sansPastille?: boolean }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiObjets()
const { parametrage, charger, libelle } = useParametrage()
onMounted(() => { void charger() })

const code = computed(() => (typeof props.objet['portefeuille'] === 'string' ? props.objet['portefeuille'] : null))
const texte = computed(() => (code.value === null ? t('fiche.portefeuille.aucun') : libelle(code.value)))
const editable = computed(() => props.modifiable.includes('portefeuille') && parametrage.value.portefeuilles.length > 0)
const options = computed(() => parametrage.value.portefeuilles.map((p) => ({ valeur: p.code, libelle: p.libelle, couleur: 'brouillon' as const })))
const etiquette = computed(() => t('socle.pastille.changer_champ', { champ: t('fiche.champ.portefeuille'), valeur: texte.value }))

const ecrire = async (valeur: string): Promise<boolean> => {
  await api.executerCommande('modifierObjet', { id: props.objet.id, champs: { portefeuille: valeur }, ...(props.empreinte ? { empreinte: props.empreinte } : {}) })
  return true
}
</script>

<template>
  <PastilleEditable
    v-if="editable"
    :libelle="texte"
    couleur="brouillon"
    :options="options"
    :etiquette="etiquette"
    :menu="t('socle.pastille.menu')"
    :ecrire="ecrire"
    data-test="pastille-portefeuille"
    @change="emit('change')"
  />
  <Pill
    v-else
    couleur="brouillon"
    :libelle="texte"
    data-test="pastille-portefeuille"
  />
</template>
