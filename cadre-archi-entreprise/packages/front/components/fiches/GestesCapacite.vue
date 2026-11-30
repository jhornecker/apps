<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonRattacher from '~/components/capacites/BoutonRattacher.vue'
import BoutonSupprimerCapacite from '~/components/capacites/BoutonSupprimerCapacite.vue'
import { estOrphelineBrute, niveauParentAttendu, peutGererCapacites, type NiveauCapacite } from '~/utils/capacites'

/**
 * Gestes « Rattacher à… » (orpheline seulement) et « Supprimer » du haut d'une fiche de capacité, pour l'architecte. « Retirer »
 * (statut `retiree`) reste la pastille de statut : un autre geste. `supprimee` : la capacité n'existe plus, la page retourne à la carte.
 */
const props = defineProps<{ capacite: { id: string; titre: string; niveau: NiveauCapacite; parent: unknown }; nbEnfants: number }>()
const emit = defineEmits<{ change: []; supprimee: [] }>()
const { t } = useI18n()
const { etat } = useSession()
const visible = computed(() => peutGererCapacites(etat.value.roles))
const orpheline = computed(() => estOrphelineBrute({ niveau: props.capacite.niveau, parent: props.capacite.parent }) && niveauParentAttendu(props.capacite.niveau) !== null)
</script>

<template>
  <div
    v-if="visible"
    class="gestes"
    role="group"
    :aria-label="t('capacites.gestes')"
    data-test="gestes-capacite"
  >
    <p
      v-if="orpheline"
      class="aide"
    >
      {{ t('capacites.orphelines.fiche_aide') }}
    </p>
    <BoutonRattacher
      v-if="orpheline"
      :cible="{ id: capacite.id, titre: capacite.titre, niveau: capacite.niveau }"
      @rattachee="emit('change')"
    />
    <BoutonSupprimerCapacite
      :cible="{ id: capacite.id, titre: capacite.titre, niveau: capacite.niveau, nbEnfants }"
      @supprimee="emit('supprimee')"
    />
  </div>
</template>

<style scoped>
.gestes { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; }
.aide { flex-basis: 100%; margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
