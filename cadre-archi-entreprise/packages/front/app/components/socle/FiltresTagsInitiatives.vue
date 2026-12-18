<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFiltresInitiatives } from '~/composables/useFiltresInitiatives'

/** Filtres de tags « famille : valeur » de la page Initiatives : pastilles retirables et deux listes pour en ajouter. Même état pour la liste et le graphe. */
const { t } = useI18n()
const { filtres, familles, etat, ajouter, retirer } = useFiltresInitiatives()
const nouvelleFamille = ref('')
const nouvelleValeur = ref('')
const valeursPossibles = computed(() => familles.value.find((f) => f.famille === nouvelleFamille.value)?.valeurs ?? [])
const choisirValeur = (): void => {
  ajouter({ famille: nouvelleFamille.value, valeur: nouvelleValeur.value })
  nouvelleValeur.value = ''
}
const CROIX = '×'
</script>

<template>
  <div class="tags-filtres">
    <span class="legende">{{ t('tags.liste.filtre_etiquette') }}</span>
    <p
      v-if="etat === 'chargement'"
      class="note"
    >
      {{ t('tags.liste.chargement') }}
    </p>
    <ul
      v-if="filtres.length > 0"
      class="pastilles"
    >
      <li
        v-for="f in filtres"
        :key="f.famille + f.valeur"
        class="pastille"
      >
        <span class="famille">{{ f.famille }} :</span>{{ f.valeur }}
        <button
          type="button"
          :aria-label="t('tags.liste.filtre_retirer', { tag: `${f.famille} : ${f.valeur}` })"
          @click="retirer(f)"
        >
          {{ CROIX }}
        </button>
      </li>
    </ul>
    <div class="ajout">
      <select
        v-model="nouvelleFamille"
        :aria-label="t('tags.liste.filtre_famille')"
        @change="nouvelleValeur = ''"
      >
        <option value="">
          {{ t('tags.liste.filtre_famille') }}
        </option>
        <option
          v-for="f in familles"
          :key="f.famille"
          :value="f.famille"
        >
          {{ f.famille }}
        </option>
      </select>
      <select
        v-model="nouvelleValeur"
        :aria-label="t('tags.liste.filtre_valeur')"
        :disabled="nouvelleFamille === ''"
        @change="choisirValeur"
      >
        <option value="">
          {{ t('tags.liste.filtre_valeur') }}
        </option>
        <option
          v-for="v in valeursPossibles"
          :key="v.valeur"
          :value="v.valeur"
        >
          {{ v.valeur }} ({{ v.nombre }})
        </option>
      </select>
    </div>
  </div>
</template>

<style scoped>
.tags-filtres { grid-column: 1 / -1; }
.legende { display: block; margin-bottom: 0.35rem; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.note { margin: 0.25rem 0 0; color: var(--texte-secondaire); font-size: 0.8rem; }
.pastilles { list-style: none; margin: 0 0 0.5rem; padding: 0; display: flex; flex-wrap: wrap; gap: 0.4rem; }
.pastille { display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.1rem 0.6rem; border: 1px solid var(--bordure); border-radius: 999px; background: var(--surface-douce); font-size: 0.85rem; }
.pastille button { border: 0; background: none; color: var(--texte-secondaire); cursor: pointer; font-size: 1rem; padding: 0; }
.famille { color: var(--texte-secondaire); font-weight: 600; }
.ajout { display: flex; gap: 0.6rem; flex-wrap: wrap; }
.ajout select { width: auto; min-width: 12rem; font: inherit; padding: 0.4rem 0.65rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
</style>
