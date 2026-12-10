<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonOrdreConstruction from '~/components/adherences/BoutonOrdreConstruction.vue'
import OrdreConstruction from '~/components/adherences/OrdreConstruction.vue'
import BoutonExportSlide from '~/components/socle/BoutonExportSlide.vue'
import Carte from '~/components/socle/Carte.vue'

/**
 * MAQUETTE SEULEMENT (route `GET /adherences/ordre` servie, écran pas encore validé) : la carte de la vue « ordre de construction » (titre, retour à la matrice,
 * rendu arbre ou liste). Chargée par `__MAQUETTE__` ; le rendu choisi est reporté dans l'URL (`?rendu=liste`, l'arbre est le défaut).
 */
const emit = defineEmits<{ retour: [] }>()
const { t } = useI18n()
const route = useRoute()
const rendu = ref<'arbre' | 'liste'>(route.query['rendu'] === 'liste' ? 'liste' : 'arbre')
watch(rendu, () => {
  void navigateTo({ query: { ...route.query, rendu: rendu.value === 'liste' ? 'liste' : undefined } }, { replace: true })
})
</script>

<template>
  <Carte :titre="t('maquette.ordre.titre')">
    <template #action>
      <BoutonExportSlide
        commande="exporterSlideLots"
        :libelle="t('export.slide_lots')"
        testid="exporter-slide-lots"
      />
      <BoutonOrdreConstruction
        ouvert
        @bascule="emit('retour')"
      />
    </template>
    <OrdreConstruction v-model:rendu="rendu" />
  </Carte>
</template>
