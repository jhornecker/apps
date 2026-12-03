<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { filtrerLignes, trierLignes, type Ligne, type Sens } from '~/utils/tableau'

/**
 * Tableau triable et filtrable. Les données arrivent par props (aucun appel réseau). Chaque cellule se personnalise
 * par le slot `cell-<cle>` (Pill, IdLink…) ; sinon la valeur est affichée telle quelle.
 */
export type Colonne = {
  cle: string
  libelle: string
  tri?: boolean
  filtre?: boolean
  /** Texte affiché pour la ligne (libellé traduit d'un statut…) : le tri et le filtre portent dessus, pas sur le code brut. */
  texte?: (ligne: Ligne) => string
  /** Valeur de tri (nombre, rang chronologique…) quand le texte affiché ne se trie pas comme la donnée ; `null` : en bas, quel que soit le sens. */
  valeurTri?: (ligne: Ligne) => string | number | null
}
const props = defineProps<{
  colonnes: readonly Colonne[]
  lignes: readonly Ligne[]
  cleLigne: string
  filtrable?: boolean
  /** Les lignes s'ouvrent (clic, Entrée, Espace) : sans cela, elles ne sont pas atteignables au clavier. */
  ouvrable?: boolean
  /** Tri initial. */
  triInitial?: { cle: string; sens: Sens }
  /** Cases à cocher (UX-E03-F08) : `selection` porte les valeurs de `cleLigne` cochées ; les libellés sont fournis par l'appelant (aucun texte ici). */
  selectionnable?: boolean
  selection?: readonly string[]
  etiquetteTout?: string
  etiquetteLigne?: (ligne: Ligne) => string
}>()
const emit = defineEmits<{ ouvrir: [ligne: Ligne]; 'update:selection': [ids: string[]] }>()
const { t } = useI18n()

const tri = ref<{ cle: string; sens: Sens } | undefined>(props.triInitial)
const filtre = ref('')
const clesFiltre = computed(() => props.colonnes.filter((c) => c.filtre !== false).map((c) => c.cle))
const LIGNE = '__ligne'
const cleTri = (cle: string): string => `__tri:${cle}`
const colonneTri = (cle: string): string => (props.colonnes.find((c) => c.cle === cle)?.valeurTri ? cleTri(cle) : cle)
/** Lignes préparées : chaque colonne porte sa valeur d'affichage, sur laquelle on trie et on filtre. */
const preparees = computed(() =>
  props.lignes.map((l) => ({
    ...Object.fromEntries(props.colonnes.map((c) => [c.cle, c.texte ? c.texte(l) : l[c.cle]])),
    ...Object.fromEntries(props.colonnes.filter((c) => c.valeurTri).map((c) => [cleTri(c.cle), c.valeurTri?.(l) ?? null])),
    [LIGNE]: l,
  })),
)
const affichees = computed(() => {
  const filtrees = filtrerLignes(preparees.value, filtre.value, clesFiltre.value)
  const triees = tri.value ? trierLignes(filtrees, colonneTri(tri.value.cle), tri.value.sens) : filtrees
  return triees.map((p) => p[LIGNE] as Ligne)
})
/** Un clic ou une touche sur un lien, un bouton ou un champ de la ligne reste à cet élément : la ligne ne s'ouvre pas en plus. */
const ouvrirLigne = (e: Event, l: Ligne): void => {
  if ((e.target as HTMLElement | null)?.closest('a, button, input, select, textarea')) return
  if (e instanceof KeyboardEvent && e.key === ' ') e.preventDefault()
  emit('ouvrir', l)
}
const cochees = computed(() => new Set(props.selection ?? []))
const idDe = (l: Ligne): string => String(l[props.cleLigne])
const toutCoche = computed(() => affichees.value.length > 0 && affichees.value.every((l) => cochees.value.has(idDe(l))))
const basculerLigne = (l: Ligne, coche: boolean): void => {
  const reste = (props.selection ?? []).filter((x) => x !== idDe(l))
  emit('update:selection', coche ? [...reste, idDe(l)] : reste)
}
/** Tout cocher ne touche que les lignes affichées (filtre actif) ; les cochées hors filtre restent cochées. */
const basculerTout = (coche: boolean): void => {
  const visibles = new Set(affichees.value.map(idDe))
  const reste = (props.selection ?? []).filter((x) => !visibles.has(x))
  emit('update:selection', coche ? [...reste, ...visibles] : reste)
}
const trier = (c: Colonne): void => {
  if (c.tri === false) return
  tri.value = tri.value?.cle === c.cle && tri.value.sens === 'asc' ? { cle: c.cle, sens: 'desc' } : { cle: c.cle, sens: 'asc' }
}
const sensAria = (c: Colonne): 'ascending' | 'descending' | 'none' | undefined => {
  if (c.tri === false) return undefined
  if (tri.value?.cle === c.cle) {
    if (tri.value.sens === 'asc') return 'ascending'
    return 'descending'
  }
  return 'none'
}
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
            v-if="selectionnable"
            scope="col"
            class="case"
          >
            <input
              type="checkbox"
              :checked="toutCoche"
              :aria-label="etiquetteTout"
              @change="basculerTout(($event.target as HTMLInputElement).checked)"
            >
          </th>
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
          v-for="(l, i) in affichees"
          :key="String(l[cleLigne] ?? i)"
          class="ligne"
          :tabindex="ouvrable ? 0 : undefined"
          @click="ouvrirLigne($event, l)"
          @keydown.enter="ouvrirLigne($event, l)"
          @keydown.space="ouvrirLigne($event, l)"
        >
          <td
            v-if="selectionnable"
            class="case"
          >
            <input
              type="checkbox"
              :checked="cochees.has(idDe(l))"
              :aria-label="etiquetteLigne?.(l)"
              @change="basculerLigne(l, ($event.target as HTMLInputElement).checked)"
            >
          </td>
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
    <p
      v-if="filtre.trim() !== '' && affichees.length > 0"
      class="visuel-cache"
      role="status"
    >
      {{ t('socle.tableau.lignes', affichees.length) }}
    </p>
    <EtatVide v-if="lignes.length === 0" />
    <EtatVide
      v-else-if="affichees.length === 0"
      :texte="t('socle.tableau.aucun_resultat', { filtre })"
    />
  </div>
</template>

<style scoped>
/* Écran étroit : un tableau plus large que son conteneur défile dans la carte au lieu de la déborder. */
.tableau { overflow-x: auto; }
.filtre {
  display: block;
  margin-bottom: 0.75rem;
}
.filtre input {
  font: inherit;
  width: 100%;
  max-width: 20rem;
  padding: 0.4rem 0.7rem;
  border: 1px solid var(--bordure-controle);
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
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--texte-secondaire);
  background: var(--tableau-entete);
  padding: 0.8rem 1rem;
  vertical-align: bottom;
  border-bottom: 2px solid var(--bordure-forte);
}
th:first-child { border-top-left-radius: var(--rayon-petit); }
th:last-child { border-top-right-radius: var(--rayon-petit); }
.tri {
  display: inline-flex;
  align-items: baseline;
  gap: 0.25rem;
  text-align: left;
  font: inherit;
  text-transform: inherit;
  letter-spacing: inherit;
  color: inherit;
  background: none;
  border: 0;
  padding: 0;
  cursor: pointer;
}
.tri:hover { color: var(--couleur-accent); }
.fleche {
  display: inline-block;
  min-width: 1ch;
}
td {
  padding: 0.95rem 1rem;
  border-bottom: 1px solid var(--bordure);
  vertical-align: top;
  transition: background-color var(--duree-effet) ease;
}
.ligne:nth-child(even) td { background: var(--tableau-zebre); }
/* Survol : fond teinté et filet d'accent à gauche de la ligne. */
.ligne:hover td,
.ligne:focus-visible td { background: var(--tableau-survol); }
.ligne:hover td:first-child,
.ligne:focus-visible td:first-child { box-shadow: inset 3px 0 0 var(--couleur-accent); }
.ligne[tabindex] { cursor: pointer; }
.case { width: 1%; padding-right: 0; }
</style>
