<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import BoutonExportSlide from '~/components/socle/BoutonExportSlide.vue'

// Liste de la rubrique « nc » : tout est dans la configuration (utils/listes.ts) ; l'export de la slide « Règles en écart » s'ajoute aux outils.
const { t } = useI18n()
</script>

<template>
  <ListeObjets rubrique="nc">
    <template #outils>
      <BoutonExportSlide
        commande="exporterSlideReglesEcart"
        :libelle="t('export.slide_regles_ecart')"
        testid="exporter-slide-regles-ecart"
      />
    </template>
  </ListeObjets>
</template>
