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
.cartouche { background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre); overflow: hidden; }
dl { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); margin: 0; }
.chiffre { padding: 1rem 1.2rem; border-left: 1px solid var(--bordure); min-width: 0; }
.chiffre:first-child { border-left: 0; }
.chiffre.accent { background: var(--surface-douce); }
dt { font-size: 0.72rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); margin-bottom: 0.3rem; }
dd { margin: 0; font-size: 1.7rem; font-weight: 700; line-height: 1.1; overflow-wrap: anywhere; }
.accent dd { color: var(--couleur-accent); }
dd small { font-size: 0.9rem; font-weight: 500; color: var(--texte-secondaire); }
.c-ecart { color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
.precision { margin: 0.3rem 0 0; color: var(--texte-secondaire); font-size: 0.82rem; }
</style>
