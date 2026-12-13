<script setup lang="ts">
import { ref, useId } from 'vue'

/**
 * Infobulle de la campagne (F08) : la cible est le slot, la bulle (`role="tooltip"`) s'ouvre au survol et au focus, se ferme à la sortie ou par
 * Échap. Les textes arrivent déjà traduits et formatés par l'appelant ; jamais de HTML injecté. `focalisable: false` quand la cible
 * est déjà un bouton ou un lien : le focus de la cible suffit à ouvrir la bulle.
 */
withDefaults(defineProps<{
  titre?: string
  lignes?: readonly { libelle: string; valeur: string }[]
  liste?: readonly string[]
  titreListe?: string
  position?: 'haut' | 'bas'
  focalisable?: boolean
  /** Bord de la cible sur lequel la bulle s'aligne (UX-E08-F04 : `droite` pour une cible près du bord droit). */
  alignement?: 'gauche' | 'droite'
}>(), { titre: undefined, lignes: undefined, liste: undefined, titreListe: undefined, position: 'bas', focalisable: true, alignement: 'gauche' })
const ouverte = ref(false)
const id = useId()
</script>

<template>
  <span
    class="infobulle"
    :tabindex="focalisable ? 0 : undefined"
    :aria-describedby="ouverte ? id : undefined"
    @mouseenter="ouverte = true"
    @mouseleave="ouverte = false"
    @focusin="ouverte = true"
    @focusout="ouverte = false"
    @keydown.esc="ouverte = false"
  >
    <slot />
    <span
      v-if="ouverte"
      :id="id"
      class="bulle"
      :class="[position, alignement]"
      role="tooltip"
    >
      <strong
        v-if="titre"
        class="titre"
      >{{ titre }}</strong>
      <span
        v-for="l in lignes ?? []"
        :key="l.libelle"
        class="ligne"
      ><span>{{ l.libelle }}</span><span class="valeur">{{ l.valeur }}</span></span>
      <template v-if="liste && liste.length > 0">
        <span
          v-if="titreListe"
          class="sous-titre"
        >{{ titreListe }}</span>
        <span
          v-for="element in liste"
          :key="element"
          class="element"
        >{{ element }}</span>
      </template>
    </span>
  </span>
</template>

<style scoped>
.infobulle { position: relative; display: inline-block; }
.infobulle:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; border-radius: var(--rayon-petit); }
.bulle {
  position: absolute; z-index: 20; left: 0; min-width: 12rem; max-width: 22rem; display: grid; gap: 0.2rem; padding: 0.55rem 0.75rem; text-align: left; white-space: normal;
  font-size: 0.8125rem; font-weight: 400; letter-spacing: normal; text-transform: none; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-forte);
  border-radius: var(--rayon-petit); box-shadow: var(--ombre-panneau);
}
.bulle.bas { top: calc(100% + 0.3rem); }
.bulle.haut { bottom: calc(100% + 0.3rem); }
.bulle.droite { left: auto; right: 0; }
.titre { font-weight: 700; }
.ligne { display: flex; justify-content: space-between; gap: 1rem; }
.valeur { font-variant-numeric: tabular-nums; font-weight: 600; }
.sous-titre { margin-top: 0.2rem; color: var(--texte-secondaire); font-weight: 600; }
.element { padding-left: 0.6rem; }
</style>
