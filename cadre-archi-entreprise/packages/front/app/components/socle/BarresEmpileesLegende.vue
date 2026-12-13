<script setup lang="ts">
import type { EntreeLegendeBarres, RepereBarres } from '~/utils/barres-empilees'

/** Légende de `BarresEmpilees` : pastilles des segments (teinte de portefeuille, hachuré, run), puis un trait par repère. Décorative : le tableau équivalent porte les valeurs. */
defineProps<{ legende: readonly EntreeLegendeBarres[]; reperes: readonly RepereBarres[]; formater: (valeur: number) => string }>()
</script>

<template>
  <ul
    class="legende"
    aria-hidden="true"
  >
    <li
      v-for="e in legende"
      :key="e.cle"
      :data-legende="e.cle"
    >
      <span :class="['pastille', e.genre, e.genre === 'teinte' ? `teinte-${String(e.teinte ?? 0)}` : '']" />{{ e.libelle }}
    </li>
    <li
      v-for="r in reperes"
      :key="r.cle"
    >
      <span :class="['trait', r.genre]" />{{ r.valeurs ? r.libelle : `${r.libelle} : ${formater(r.valeur)}` }}
    </li>
  </ul>
</template>

<style scoped>
.legende { display: flex; flex-wrap: wrap; gap: 0.25rem 1rem; margin: 0; padding: 0; list-style: none; font-size: 0.8125rem; color: var(--texte-secondaire); }
.legende li { display: inline-flex; align-items: center; gap: 0.35rem; }
.pastille { display: inline-block; width: 0.75rem; height: 0.75rem; border-radius: 50%; background: var(--graphe-run); }
.pastille.hachure { border-radius: 2px; background: repeating-linear-gradient(45deg, var(--graphe-reliquat) 0 2px, var(--surface) 2px 4px); }
.pastille.teinte-0 { background: var(--portefeuille-0); }
.pastille.teinte-1 { background: var(--portefeuille-1); }
.pastille.teinte-2 { background: var(--portefeuille-2); }
.pastille.teinte-3 { background: var(--portefeuille-3); }
.pastille.teinte-4 { background: var(--portefeuille-4); }
.pastille.teinte-5 { background: var(--portefeuille-5); }
.pastille.teinte-6 { background: var(--portefeuille-6); }
.pastille.clair { background: var(--texte-secondaire); opacity: 0.4; }
.pastille.repere { width: 1.25rem; height: 0; border-radius: 0; background: none; border-top: 2px dashed var(--graphe-repere); }
.trait { display: inline-block; width: 1.25rem; border-top: 2px dashed var(--graphe-repere); }
.trait.capacite { border-top: 2px solid var(--graphe-capacite); }
.trait.moyenne { border-top: 2px dashed var(--graphe-moyenne); }
</style>
