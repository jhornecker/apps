<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import Pill from '~/components/socle/Pill.vue'
import { alertesAffichees, livrablesDe, type LotInitApi } from '~/utils/lots'
import { couleurNiveauAlerte } from '~/utils/statuts'

/** Les deux fenêtres de l'onglet Lots : livrables complets d'un lot, alertes (de tous les lots ou d'un seul). */
const props = defineProps<{ popup: { genre: 'livrables' | 'alertes'; lot?: LotInitApi | undefined }; lots: readonly LotInitApi[] }>()
const emit = defineEmits<{ ferme: [] }>()
const { t, te } = useI18n()
const alertes = computed(() => alertesAffichees(props.lots))
const alertesPopup = computed(() => (props.popup.lot ? alertes.value.filter((a) => a.lot === props.popup.lot?.id) : alertes.value))
const libelleAlerte = (code: string): string => (te(`lots.alerte.${code}`) ? t(`lots.alerte.${code}`) : te(`dependances.alerte.${code}`) ? t(`dependances.alerte.${code}`) : code)
</script>

<template>
  <Dialogue
    v-if="popup?.genre === 'livrables' && popup.lot"
    variante="popup"
    croix
    :titre="t('lots.popup.livrables', { lot: popup.lot.id })"
    @ferme="emit('ferme')"
  >
    <ul class="liste-popup">
      <li
        v-for="(l, i) in livrablesDe(popup.lot)"
        :key="i"
      >
        {{ l }}
      </li>
    </ul>
  </Dialogue>
  <Dialogue
    v-if="popup?.genre === 'alertes'"
    variante="popup"
    croix
    :titre="t('lots.popup.alertes')"
    @ferme="emit('ferme')"
  >
    <p
      v-if="alertesPopup.length === 0"
      class="vide"
    >
      {{ t('lots.popup.alertes_vide') }}
    </p>
    <ul class="liste-popup">
      <li
        v-for="(a, i) in alertesPopup"
        :key="i"
      >
        <Pill
          :couleur="couleurNiveauAlerte(a.niveau)"
          :libelle="libelleAlerte(a.code)"
        />
        <code>{{ a.lot }}</code>
        <IdLink
          v-if="a.cible !== null"
          :id="a.cible"
        />
      </li>
    </ul>
  </Dialogue>
</template>

<style scoped>
.vide { margin: 0.75rem 0 0; color: var(--texte-secondaire); }
.liste-popup { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .liste-popup { grid-template-columns: minmax(0, 1fr); } }
.liste-popup li { display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap; }
</style>
