<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormat } from '~/composables/useFormat'
import type { Provenance } from '~/utils/notation'
import { nomAffiche, type NomsApi } from '~/utils/personnes'

/** Provenance d'une valeur de la notation (saisi, importé, assistant, calculé) ; l'auteur et la date, quand ils sont connus, dans une infobulle. */
const props = defineProps<{ provenance: Provenance; par?: string | null; le?: string | null; noms?: NomsApi | undefined }>()
const { t } = useI18n()
const { date } = useFormat()
const lignes = computed(() => [
  ...(props.par ? [{ libelle: t('notation.provenance_par'), valeur: nomAffiche(props.noms, props.par) }] : []),
  ...(props.le ? [{ libelle: t('notation.provenance_le'), valeur: date(props.le) }] : []),
])
</script>

<template>
  <Infobulle
    v-if="lignes.length > 0"
    :titre="t(`notation.provenance.${provenance}`)"
    :lignes="lignes"
  >
    <span
      class="prov"
      :class="provenance"
    >{{ t(`notation.provenance.${provenance}`) }}</span>
  </Infobulle>
  <span
    v-else
    class="prov"
    :class="provenance"
  >{{ t(`notation.provenance.${provenance}`) }}</span>
</template>

<style scoped>
.prov { display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.08rem 0.5rem; border-radius: var(--rayon-petit); font-size: 0.75rem; font-weight: 600; white-space: nowrap; }
.prov::before { content: ''; width: 0.45rem; height: 0.45rem; border-radius: 50%; background: currentcolor; }
.saisi { background: var(--provenance-saisi-fond); color: var(--provenance-saisi-texte); }
.importe { background: var(--provenance-importe-fond); color: var(--provenance-importe-texte); }
.assistant { background: var(--provenance-assistant-fond); color: var(--provenance-assistant-texte); }
.calcul { background: var(--provenance-calcul-fond); color: var(--provenance-calcul-texte); }
</style>
