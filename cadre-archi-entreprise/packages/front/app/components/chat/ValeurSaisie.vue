<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import type { ValeurAfficheeApi } from '~/utils/chat'
import { lignesValeur } from '~/utils/saisie'

/**
 * Une valeur « avant » ou « après » d'une carte de modification : typée par le serveur, mise en forme ici (Intl, i18n). Une valeur vide
 * est dite (« vide »), jamais laissée blanche ; une référence est un lien d'ID avec son libellé.
 */
const props = defineProps<{ valeur: ValeurAfficheeApi; champ: string; type: string }>()
const { t, te, n, d } = useI18n()
const { libelle } = useParametrage()
const lignes = computed(() => lignesValeur(props.valeur, props.champ, props.type, { t: (c, p) => t(c, p ?? {}), te, n, d, portefeuille: libelle }))
const secondaires = computed(() => (props.valeur.genre === 'sous_enveloppes' ? props.valeur.lignes.map((l) => l.libelle) : []))
</script>

<template>
  <span
    v-if="valeur.genre === 'reference'"
    class="valeur"
  >
    <IdLink
      :id="valeur.id"
      :titre="valeur.titre ?? undefined"
      en-ligne
    />
  </span>
  <span
    v-else
    class="valeur"
    :class="{ sans: valeur.genre === 'vide' }"
  >
    <span
      v-for="(l, i) in lignes"
      :key="i"
      class="ligne"
    >
      {{ l }}
      <small
        v-if="secondaires[i]"
        class="src"
      >{{ secondaires[i] }}</small>
    </span>
  </span>
</template>

<style scoped>
.valeur { display: grid; gap: 0.1rem; min-width: 0; overflow-wrap: anywhere; }
@media (max-width: 56.25rem) { .valeur { grid-template-columns: minmax(0, 1fr); } }
.sans { color: var(--texte-secondaire); font-weight: 400; }
.src { color: var(--texte-secondaire); font-weight: 400; font-size: 0.74rem; }
</style>
