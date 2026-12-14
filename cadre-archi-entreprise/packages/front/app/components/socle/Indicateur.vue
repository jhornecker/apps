<script setup lang="ts">
import { computed } from 'vue'
import type { CouleurStatut } from '~/utils/statuts'

/**
 * Tuile de chiffre unique (UX-E27, charte des tuiles) : libellé en petites capitales grises, valeur en gras avec l'unité en petit, une ligne de précision.
 * La valeur reste toujours en noir ; un filet de couleur à gauche signale un état (rouge alerte, vert dans la limite, ambre décision à rendre).
 * L'unité est lue à la fin de la valeur déjà formatée (« 765 k€ », « 4,8 ETP ») : l'appelant n'a rien à changer.
 */
const props = defineProps<{ libelle: string; valeur: string; precision?: string; couleur?: CouleurStatut }>()
const decoupe = computed(() => {
  const m = /^(.*?\d)\s+([^\d\s][^\d]*)$/.exec(props.valeur)
  return m === null ? { nombre: props.valeur, unite: '' } : { nombre: m[1] ?? props.valeur, unite: m[2] ?? '' }
})
</script>

<template>
  <div
    class="tuile"
    :class="couleur ? `etat-${couleur}` : undefined"
  >
    <p class="libelle">
      {{ libelle }}
    </p>
    <p class="valeur">
      {{ decoupe.nombre }}<span
        v-if="decoupe.unite"
        class="unite"
      >{{ decoupe.unite }}</span>
    </p>
    <p
      v-if="precision"
      class="precision"
    >
      {{ precision }}
    </p>
  </div>
</template>

<style scoped>
.tuile { background: var(--surface); border: 1px solid var(--bordure); border-left-width: 1px; border-radius: var(--rayon); padding: 0.9rem 1.1rem; box-sizing: border-box; }
p { margin: 0; }
.libelle { color: var(--texte-secondaire); font-size: 0.75rem; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; }
.valeur { color: var(--texte); font-size: 1.9rem; font-weight: 700; line-height: 1.3; }
.unite { margin-left: 0.25rem; color: var(--texte-secondaire); font-size: 1rem; font-weight: 500; }
.precision { color: var(--texte-secondaire); font-size: 0.875rem; }
.etat-conforme { border-left: 4px solid var(--statut-conforme); }
.etat-attente { border-left: 4px solid var(--statut-attente); }
.etat-ecart { border-left: 4px solid var(--statut-ecart); }
.etat-nuance { border-left: 4px solid var(--statut-nuance); }
</style>
