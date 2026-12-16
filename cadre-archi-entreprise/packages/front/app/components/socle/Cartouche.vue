<script setup lang="ts">
/**
 * Cartouche de chiffres clés : une carte, une colonne par chiffre (libellé, grande valeur, précision). Un chiffre peut être mis en
 * avant (`accent`) ou signalé (`couleur`). Les valeurs arrivent déjà formatées : le composant n'affiche que ce qu'on lui donne.
 */
export type ChiffreCartouche = { cle: string; libelle: string; valeur: string; unite?: string; precision?: string; accent?: boolean; couleur?: 'ecart' }
defineProps<{ chiffres: readonly ChiffreCartouche[]; etiquette: string }>()
</script>

<template>
  <section
    class="cartouche"
    :aria-label="etiquette"
  >
    <dl>
      <div
        v-for="c in chiffres"
        :key="c.cle"
        class="chiffre"
        :class="{ accent: c.accent }"
        :data-chiffre="c.cle"
      >
        <dt>{{ c.libelle }}</dt>
        <dd :class="c.couleur ? `c-${c.couleur}` : undefined">
          {{ c.valeur }}<small v-if="c.unite">{{ ` ${c.unite}` }}</small>
        </dd>
        <p
          v-if="c.precision"
          class="precision"
        >
          {{ c.precision }}
        </p>
      </div>
    </dl>
  </section>
</template>

<style scoped>
/* Tuile de chiffre unique (UX-E27) : cases séparées, quatre au plus par rangée, même hauteur, valeur toujours en noir ; un état = filet de couleur à gauche. */
.cartouche { background: none; border: 0; box-shadow: none; }
dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr)); gap: 0.75rem; margin: 0; }
.chiffre { padding: 0.9rem 1.1rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); min-width: 0; }
.chiffre.accent { border-left: 4px solid var(--statut-attente); }
.chiffre:has(.c-ecart) { border-left: 4px solid var(--statut-ecart); }
dt { font-size: 0.72rem; font-weight: 600; letter-spacing: 0.04em; text-transform: uppercase; color: var(--texte-secondaire); margin-bottom: 0.3rem; }
dd { margin: 0; font-size: 1.7rem; font-weight: 700; line-height: 1.1; overflow-wrap: anywhere; color: var(--texte); }
dd small { font-size: 0.9rem; font-weight: 500; color: var(--texte-secondaire); }
.precision { margin: 0.3rem 0 0; color: var(--texte-secondaire); font-size: 0.82rem; }
</style>
