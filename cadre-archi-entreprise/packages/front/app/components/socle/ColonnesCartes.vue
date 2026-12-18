<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import MenuStatut from '~/components/socle/MenuStatut.vue'
import { lienFiche } from '~/utils/ids'

/** Une liste rangée en colonnes de cartes (une colonne par valeur du champ de regroupement) : titre, identifiant, statut et quelques repères. */
export type CarteListe = { id: string; titre: string; type: string; statut: string; atteignables: readonly string[]; reperes: readonly { libelle: string; valeur: string }[] }
export type ColonneListe = { cle: string; libelle: string; cartes: readonly CarteListe[] }
/** Un repli sous les colonnes (ex. « Archivées », « À venir ») : les mêmes colonnes, fermées par défaut. */
export type RepliListe = { cle: string; libelle: string; colonnes: readonly ColonneListe[] }
const props = defineProps<{ colonnes: readonly ColonneListe[]; replis?: readonly RepliListe[] }>()
/** Une colonne vide ne prend que la moitié de la place : le regard va aux colonnes qui ont des cartes. */
const gabarit = computed(() => props.colonnes.map((c) => (c.cartes.length === 0 ? 'minmax(9rem, 0.4fr)' : 'minmax(16rem, 1fr)')).join(' '))
const total = (r: RepliListe): number => r.colonnes.reduce((n, c) => n + c.cartes.length, 0)
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
</script>

<template>
  <div
    class="colonnes"
    :style="{ gridTemplateColumns: gabarit }"
  >
    <section
      v-for="c in colonnes"
      :key="c.cle"
      class="colonne"
      :aria-label="c.libelle"
    >
      <h3>
        {{ c.libelle }} <span class="nombre">{{ c.cartes.length }}</span>
      </h3>
      <p
        v-if="c.cartes.length === 0"
        class="vide"
      >
        {{ t('liste.colonne_vide') }}
      </p>
      <article
        v-for="k in c.cartes"
        :key="k.id"
        class="carte"
      >
        <header>
          <IdLink :id="k.id" />
          <MenuStatut
            :id="k.id"
            :type="k.type as never"
            :statut="k.statut"
            :atteignables="k.atteignables"
            @change="emit('change')"
          />
        </header>
        <NuxtLink
          :to="lienFiche(k.id)"
          class="titre"
        >
          {{ k.titre }}
        </NuxtLink>
        <dl v-if="k.reperes.length > 0">
          <template
            v-for="r in k.reperes"
            :key="r.libelle"
          >
            <dt>{{ r.libelle }}</dt>
            <dd>{{ r.valeur }}</dd>
          </template>
        </dl>
      </article>
    </section>
  </div>
  <details
    v-for="r in replis ?? []"
    :key="r.cle"
    class="repli"
    :data-testid="`repli-${r.cle}`"
  >
    <summary>
      {{ r.libelle }} <span class="nombre">{{ total(r) }}</span>
    </summary>
    <ColonnesCartes
      :colonnes="r.colonnes"
      @change="emit('change')"
    />
  </details>
</template>

<style scoped>
.colonnes { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(16rem, 1fr); gap: 1rem; overflow-x: auto; align-items: start; padding-bottom: 0.5rem; }
.colonne { display: grid; gap: 0.6rem; align-content: start; padding: 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); min-width: 0; }
@media (max-width: 56.25rem) { .colonne { grid-template-columns: minmax(0, 1fr); } }
.repli { margin-top: 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.5rem 0.75rem; background: var(--surface); }
.repli summary { cursor: pointer; font-weight: 600; display: flex; gap: 0.5rem; }
.repli[open] summary { margin-bottom: 0.6rem; }
h3 { margin: 0; font-size: 0.95rem; display: flex; justify-content: space-between; gap: 0.5rem; }
.nombre { color: var(--texte-secondaire); font-weight: 400; }
.vide { margin: 0; color: var(--texte-secondaire); }
.carte { display: grid; gap: 0.35rem; padding: 0.6rem 0.7rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); }
@media (max-width: 56.25rem) { .carte { grid-template-columns: minmax(0, 1fr); } }
.carte header { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
.titre { color: var(--texte); font-weight: 600; text-decoration: none; overflow-wrap: anywhere; }
.titre:hover { color: var(--couleur-accent); text-decoration: underline; }
dl { display: grid; grid-template-columns: auto 1fr; gap: 0.15rem 0.6rem; margin: 0; font-size: 0.85rem; }
dt { color: var(--texte-secondaire); }
dd { margin: 0; overflow-wrap: anywhere; }
</style>
