<script setup lang="ts">
import Infobulle from '~/components/socle/Infobulle.vue'
import IconeInfo from '~/components/socle/IconeInfo.vue'

/**
 * Petit « i » d'un terme chiffré (UX-E27) : au survol ou au focus, la définition d'une phrase puis, quand il y en a, le calcul en détail avec les chiffres du serveur
 * (« Enveloppe 3 498 − retenus 3 212 = 286 »). Les textes et les montants arrivent déjà traduits et formatés ; rien n'est calculé ici.
 */
defineProps<{ definition: string; lignes?: readonly { libelle: string; valeur: string }[] | undefined; etiquette: string; alignement?: 'gauche' | 'droite' }>()
</script>

<template>
  <Infobulle
    class="info-calcul"
    :titre="definition"
    :lignes="lignes"
    :alignement="alignement ?? 'gauche'"
  >
    <span
      class="i"
      role="img"
      :aria-label="etiquette"
    ><IconeInfo :taille="14" /></span>
  </Infobulle>
</template>

<style scoped>
.info-calcul { display: inline-flex; vertical-align: middle; margin-left: 0.25rem; color: var(--texte-secondaire); cursor: help; text-transform: none; letter-spacing: normal; font-weight: 400; }
.i { display: inline-flex; }
</style>
