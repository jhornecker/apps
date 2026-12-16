<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import type { NoeudOrphelinApi } from '~/utils/capacites'
import BoutonRattacher from './BoutonRattacher.vue'
import BoutonSupprimerCapacite from './BoutonSupprimerCapacite.vue'
import NoeudOrphelin from './NoeudOrphelin.vue'

/**
 * Bloc « Capacités orphelines » de la carte : une capacité hors zone dont le parent a été supprimé garde son sous-arbre et reste
 * visible ici. Pour chacune : « Rattacher à… » (parent du niveau immédiatement supérieur) et « Supprimer » ; seul l'architecte
 * les voit (`peutGerer`). Le bloc n'est affiché par la page que s'il y a des orphelines.
 */
defineProps<{ orphelines: readonly NoeudOrphelinApi[]; peutGerer?: boolean }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
</script>

<template>
  <Carte
    id="orphelines"
    class="bloc-orphelines"
    :titre="t('capacites.orphelines.titre')"
    data-test="orphelines"
  >
    <p class="explication">
      {{ t('capacites.orphelines.explication') }}
    </p>
    <ul class="racines">
      <li
        v-for="o in orphelines"
        :key="o.id"
        class="racine"
      >
        <div class="entete">
          <Pill
            :libelle="t(`code.niveau_capacite.${o.niveau}`)"
            couleur="attente"
          />
          <IdLink
            :id="o.id"
            :titre="o.titre"
          />
          <span
            v-if="o.enfants.length > 0"
            class="nb"
          >{{ t('capacites.orphelines.enfants', { n: o.enfants.length }, o.enfants.length) }}</span>
          <span
            v-if="peutGerer"
            class="gestes"
          >
            <BoutonRattacher
              :cible="{ id: o.id, titre: o.titre, niveau: o.niveau }"
              @rattachee="emit('change')"
            />
            <BoutonSupprimerCapacite
              :cible="{ id: o.id, titre: o.titre, niveau: o.niveau, nbEnfants: o.enfants.length }"
              @supprimee="emit('change')"
            />
          </span>
        </div>
        <NoeudOrphelin
          v-if="o.enfants.length > 0"
          :enfants="o.enfants"
        />
      </li>
    </ul>
  </Carte>
</template>

<style scoped>
.bloc-orphelines { margin-top: 1.25rem; }
.explication { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.9375rem; }
.racines { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .racines { grid-template-columns: minmax(0, 1fr); } }
.racine { padding: 0.6rem 0.75rem; border: 1px solid var(--bordure); border-left: 4px solid var(--statut-attente); border-radius: var(--rayon-petit); background: var(--surface); }
.entete { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; }
.nb { color: var(--texte-secondaire); font-size: 0.8125rem; }
.gestes { display: inline-flex; flex-wrap: wrap; gap: 0.5rem; margin-left: auto; }
</style>
