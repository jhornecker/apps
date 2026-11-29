<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { filtrerLignes, trierLignes, type Ligne, type Sens } from '~/utils/tableau'

/**
 * Tableau triable et filtrable. Les données arrivent par props (aucun appel réseau). Chaque cellule se personnalise
 * par le slot `cell-<cle>` (Pill, IdLink…) ; sinon la valeur est affichée telle quelle.
 */
export type Colonne = { cle: string; libelle: string; tri?: boolean; filtre?: boolean }
const props = defineProps<{
  colonnes: readonly Colonne[]
  lignes: readonly Ligne[]
  cleLigne: string
  filtrable?: boolean
  /** Tri initial. */
  triInitial?: { cle: string; sens: Sens }
}>()
const emit = defineEmits<{ ouvrir: [ligne: Ligne] }>()
const { t } = useI18n()

const tri = ref<{ cle: string; sens: Sens } | undefined>(props.triInitial)
const filtre = ref('')
const clesFiltre = computed(() => props.colonnes.filter((c) => c.filtre !== false).map((c) => c.cle))
const affichees = computed(() => {
  const filtrees = filtrerLignes(props.lignes, filtre.value, clesFiltre.value)
  return tri.value ? trierLignes(filtrees, tri.value.cle, tri.value.sens) : filtrees
})
const trier = (c: Colonne): void => {
  if (c.tri === false) return
  tri.value = tri.value?.cle === c.cle && tri.value.sens === 'asc' ? { cle: c.cle, sens: 'desc' } : { cle: c.cle, sens: 'asc' }
}
const sensAria = (c: Colonne): 'ascending' | 'descending' | 'none' =>
  tri.value?.cle === c.cle ? (tri.value.sens === 'asc' ? 'ascending' : 'descending') : 'none'
</script>

<template>
  <div class="tableau">
    <label
      v-if="filtrable"
      class="filtre"
    >
      <span class="visuel-cache">{{ t('socle.tableau.filtre') }}</span>
      <input
        v-model="filtre"
        type="search"
        :placeholder="t('socle.tableau.filtre_placeholder')"
      >
    </label>
    <table>
      <thead>
        <tr>
          <th
            v-for="c in colonnes"
            :key="c.cle"
            scope="col"
            :aria-sort="sensAria(c)"
          >
            <button
              v-if="c.tri !== false"
              type="button"
              class="tri"
              :aria-label="t('socle.tableau.trier', { colonne: c.libelle })"
              @click="trier(c)"
            >
              {{ c.libelle }}
              <span
                class="fleche"
                aria-hidden="true"
              >{{ tri?.cle === c.cle ? (tri.sens === 'asc' ? '↑' : '↓') : '' }}</span>
            </button>
            <template v-else>
              {{ c.libelle }}
            </template>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="l in affichees"
          :key="String(l[cleLigne])"
          class="ligne"
          tabindex="0"
          @click="emit('ouvrir', l)"
          @keydown.enter="emit('ouvrir', l)"
        >
          <td
            v-for="c in colonnes"
            :key="c.cle"
          >
            <slot
              :name="`cell-${c.cle}`"
              :ligne="l"
              :valeur="l[c.cle]"
            >
              {{ l[c.cle] }}
            </slot>
          </td>
        </tr>
      </tbody>
    </table>
    <EtatVide v-if="lignes.length === 0" />
    <EtatVide
      v-else-if="affichees.length === 0"
      :texte="t('socle.tableau.aucun_resultat', { filtre })"
    />
  </div>
</template>

<style scoped>
.filtre {
  display: block;
  margin-bottom: 0.75rem;
}
.filtre input {
  font: inherit;
  width: 100%;
  max-width: 20rem;
  padding: 0.4rem 0.7rem;
  border: 1px solid var(--bordure);
  border-radius: var(--rayon-petit);
  background: var(--surface);
  color: var(--texte);
}
.visuel-cache {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
table {
  width: 100%;
  border-collapse: collapse;
}
th {
  text-align: left;
  font-size: 0.75rem;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--texte-secondaire);
  padding: 0.5rem 0.6rem;
  border-bottom: 1px solid var(--bordure);
}
.tri {
  font: inherit;
  text-transform: inherit;
  letter-spacing: inherit;
  color: inherit;
  background: none;
  border: 0;
  padding: 0;
  cursor: pointer;
}
.fleche {
  display: inline-block;
  min-width: 1ch;
}
td {
  padding: 0.7rem 0.6rem;
  border-bottom: 1px solid var(--bordure);
  vertical-align: top;
}
.ligne:hover {
  background: var(--surface-douce);
}
</style>
