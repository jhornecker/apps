<script setup lang="ts">
import { computed, useId } from 'vue'
/** Onglets ARIA (tablist) : flèches, Début et Fin déplacent la sélection. Le contenu est dans le slot de l'onglet actif. */
export type Onglet = { cle: string; libelle: string; compteur?: number; /** Note sur 5 montrée en pastille bleue (fiche d'adéquation) ; l'étiquette lue au clavier garde le libellé et la note. */ note?: number }
const props = defineProps<{ onglets: readonly Onglet[]; modelValue: string; etiquette: string }>()
const emit = defineEmits<{ 'update:modelValue': [cle: string] }>()
const base = useId()
/** Onglet qui porte le focus par défaut : le courant, sinon le premier (valeur inconnue). */
const actifCle = computed(() => (props.onglets.some((o) => o.cle === props.modelValue) ? props.modelValue : props.onglets[0]?.cle))

const aller = (indice: number): void => {
  const n = props.onglets.length
  const cible = props.onglets[((indice % n) + n) % n]
  if (cible) {
    emit('update:modelValue', cible.cle)
    document.getElementById(`${base}-tab-${cible.cle}`)?.focus()
  }
}
const toucher = (e: KeyboardEvent, indice: number): void => {
  const touches: Record<string, number> = { ArrowRight: indice + 1, ArrowLeft: indice - 1, Home: 0, End: props.onglets.length - 1 }
  const cible = touches[e.key]
  if (cible === undefined) return
  e.preventDefault()
  aller(cible)
}
</script>

<template>
  <div class="onglets">
    <div
      class="liste"
      role="tablist"
      :aria-label="etiquette"
    >
      <button
        v-for="(o, i) in onglets"
        :id="`${base}-tab-${o.cle}`"
        :key="o.cle"
        type="button"
        role="tab"
        class="onglet"
        :class="{ actif: o.cle === modelValue }"
        :aria-selected="o.cle === modelValue"
        :aria-controls="`${base}-panneau`"
        :tabindex="o.cle === (actifCle) ? 0 : -1"
        @click="emit('update:modelValue', o.cle)"
        @keydown="toucher($event, i)"
      >
        {{ o.libelle }}<span v-if="o.compteur !== undefined"> ({{ o.compteur }})</span><span
          v-if="o.note !== undefined"
          class="note"
        >{{ o.note }}</span>
      </button>
    </div>
    <div
      :id="`${base}-panneau`"
      role="tabpanel"
      class="panneau"
      :aria-labelledby="`${base}-tab-${modelValue}`"
      tabindex="0"
    >
      <slot :actif="modelValue" />
    </div>
  </div>
</template>

<style scoped>
.onglets { min-width: 0; }
.liste {
  display: flex;
  gap: 1.5rem;
  border-bottom: 1px solid var(--bordure);
  overflow-x: auto;
}
.note { display: inline-grid; place-items: center; min-width: 1.25rem; height: 1.25rem; margin-left: 0.4rem; padding: 0 0.3rem; border-radius: 999px; background: var(--couleur-accent); color: var(--couleur-sur-accent); font-size: 0.75rem; font-weight: 700; }
.onglet {
  font: inherit;
  padding: 0.6rem 0.1rem;
  background: none;
  border: 0;
  border-bottom: 2px solid transparent;
  color: var(--texte-secondaire);
  cursor: pointer;
  white-space: nowrap;
}
.onglet:hover {
  color: var(--texte);
}
.onglet.actif {
  color: var(--texte);
  font-weight: 600;
  border-bottom-color: var(--couleur-accent);
}
.panneau {
  padding-top: 1.25rem;
}
</style>
