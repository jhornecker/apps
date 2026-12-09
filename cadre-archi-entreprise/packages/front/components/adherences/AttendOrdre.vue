<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/** MAQUETTE SEULEMENT : « après INI-006, INI-002 » : chaque prérequis est un lien vers sa fiche (avec son titre quand la vue le connaît) ; le séparateur est un texte traduit. */
defineProps<{ ids: readonly string[]; titres: ReadonlyMap<string, string> }>()
const { t } = useI18n()
</script>

<template>
  <i18n-t
    keypath="maquette.ordre.attend"
    tag="span"
    class="attend"
  >
    <template #ids>
      <template
        v-for="(id, k) in ids"
        :key="id"
      >
        <span v-if="k > 0">{{ t('maquette.ordre.separateur') }}</span>
        <IdLink
          :id="id"
          :titre="titres.get(id)"
          en-ligne
        />
      </template>
    </template>
  </i18n-t>
</template>
