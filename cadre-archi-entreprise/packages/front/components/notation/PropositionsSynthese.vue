<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Axe, PropositionNotationApi } from '~/utils/notation'

/**
 * Propositions de l'assistant en attente sur un axe, dans la synthèse de la fiche (maquette 01, RG-IAN-07) : la valeur proposée et
 * l'effet rendu par le serveur (« la note proposée tomberait à 2 (plafond) »). Lecture seule : on retient dans l'onglet Notation.
 */
const props = defineProps<{ propositions: readonly PropositionNotationApi[]; axe: Axe }>()
const { t, te } = useI18n()
const lignes = computed(() => props.propositions.filter((p) => p.effet?.axe === props.axe).map((p) => {
  const cle = `notation.niveau.${p.critere}.${String(p.valeur)}`
  const champs = { critere: t(`notation.critere.${p.critere}`), valeur: te(cle) ? t(cle) : String(p.valeur), note: p.effet?.note ?? '' }
  const texte = p.effet?.note === null || p.effet === null ? 'propose' : p.effet.plafonnee ? 'propose_plafond' : 'propose_effet'
  return { cle: p.critere, texte: t(`assistant.synthese.${texte}`, champs) }
}))
</script>

<template>
  <ul
    v-if="lignes.length > 0"
    class="propositions-synthese"
  >
    <li
      v-for="l in lignes"
      :key="l.cle"
    >
      {{ l.texte }}
    </li>
  </ul>
</template>

<style scoped>
.propositions-synthese { margin: 0.4rem 0 0; padding: 0; list-style: none; font-size: 0.82rem; color: var(--provenance-assistant-texte); }
.propositions-synthese li::before { content: "● "; }
</style>
