<script setup lang="ts">
import { computed, ref, TransitionGroup, watch } from 'vue'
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
  /** Colonne de nombres : valeurs et en-tête alignés à droite. */
  aligne?: 'droite'
  /** Cellule d'en-tête de ligne (`<th scope="row">`) : la colonne qui nomme la ligne (identifiant, libellé). */
  entete?: boolean
  /** Texte affiché pour la ligne (libellé traduit d'un statut…) : le tri et le filtre portent dessus, pas sur le code brut. */
  texte?: (ligne: Ligne) => string
}
const props = defineProps<{
  colonnes: readonly Colonne[]
  lignes: readonly Ligne[]
  cleLigne: string
  filtrable?: boolean
  /** Les lignes s'ouvrent (clic, Entrée, Espace) : sans cela, elles ne sont pas atteignables au clavier. */
  ouvrable?: boolean
  /** Les lignes glissent à leur nouvelle place quand l'ordre change (clés de ligne stables) ; sans effet si l'utilisateur réduit les animations. */
  animee?: boolean
  /** Tri initial. */
  triInitial?: { cle: string; sens: Sens }
  /** Cellules resserrées (tableaux de chiffres d'un écran de saisie). */
  dense?: boolean
  /** Grille de saisie des écrans de capacité : cellules serrées, en-têtes discrets (ni majuscules ni fond), ni zébrure ni survol. */
  compact?: boolean
  /** Liste de consultation : cellules aérées (0,85 rem), sans filet d'accent au survol de la ligne. */
  lisible?: boolean
  /** Tableau plus large que son conteneur : il le déborde au lieu d'y défiler, comme le tableau natif qu'il remplace (rendu inchangé de la liste des lots, de la lecture du planning et des portefeuilles). */
  deborde?: boolean
  /** Classe ajoutée à une ligne (ligne de total, ligne secondaire…). */
  classeLigne?: (ligne: Ligne) => string | undefined
  /** Cellule qui s'étend sur les suivantes (`colspan`) : nombre de colonnes couvertes par la cellule de cette colonne, 1 par défaut. */
  etendue?: (ligne: Ligne, cle: string) => number
  /** Première ligne d'en-tête : groupes de colonnes (`colonnes` = nombre de colonnes couvertes, dans l'ordre). Les libellés des colonnes passent sur la seconde ligne. */
  groupes?: readonly { libelle: string; colonnes: number }[]
  /**
   * Tri piloté par l'appelant (le serveur ordonne : un cumul dépend de l'ordre). Présent, même à `null`, le tableau ne trie ni ne filtre rien :
   * il affiche la flèche du tri reçu et annonce le geste par `trier`. Absent, le tableau trie lui-même.
   */
  triExterne?: { cle: string; sens: Sens } | null
}>()
const emit = defineEmits<{ ouvrir: [ligne: Ligne]; trier: [tri: { cle: string; sens: Sens }]; /** Lignes réellement affichées (après filtre et tri) : l'export d'un tableau part de là. */ affichees: [lignes: readonly Ligne[]] }>()
const { t } = useI18n()

const interne = ref<{ cle: string; sens: Sens } | undefined>(props.triInitial)
const externe = computed(() => props.triExterne !== undefined)
const tri = computed<{ cle: string; sens: Sens } | undefined>(() => (externe.value ? (props.triExterne ?? undefined) : interne.value))
const filtre = ref('')
const clesFiltre = computed(() => props.colonnes.filter((c) => c.filtre !== false).map((c) => c.cle))
const LIGNE = '__ligne'
/** Lignes préparées : chaque colonne porte sa valeur d'affichage, sur laquelle on trie et on filtre. */
const preparees = computed(() =>
  props.lignes.map((l) => ({ ...Object.fromEntries(props.colonnes.map((c) => [c.cle, c.texte ? c.texte(l) : l[c.cle]])), [LIGNE]: l })),
)
const affichees = computed(() => {
  if (externe.value) return props.lignes
  const filtrees = filtrerLignes(preparees.value, filtre.value, clesFiltre.value)
  const triees = tri.value ? trierLignes(filtrees, tri.value.cle, tri.value.sens) : filtrees
  return triees.map((p) => p[LIGNE] as Ligne)
})
watch(affichees, (l) => emit('affichees', l), { immediate: true })
/** Un clic ou une touche sur un lien, un bouton ou un champ de la ligne reste à cet élément : la ligne ne s'ouvre pas en plus. */
const ouvrirLigne = (e: Event, l: Ligne): void => {
  if ((e.target as HTMLElement | null)?.closest('a, button, input, select, textarea')) return
  if (e instanceof KeyboardEvent && e.key === ' ') e.preventDefault()
  emit('ouvrir', l)
}
/** Cellules d'une ligne : celles couvertes par l'étendue d'une cellule précédente ne sont pas rendues. */
const cellules = (l: Ligne): readonly { colonne: Colonne; colspan: number }[] => {
  const sortie: { colonne: Colonne; colspan: number }[] = []
  let reste = 0
  for (const colonne of props.colonnes) {
    if (reste > 0) {
      reste -= 1
      continue
    }
    const colspan = Math.max(1, Math.min(props.etendue?.(l, colonne.cle) ?? 1, props.colonnes.length))
    reste = colspan - 1
    sortie.push({ colonne, colspan })
  }
  return sortie
}
const trier = (c: Colonne): void => {
  if (c.tri === false) return
  const suivant: { cle: string; sens: Sens } = tri.value?.cle === c.cle && tri.value.sens === 'asc' ? { cle: c.cle, sens: 'desc' } : { cle: c.cle, sens: 'asc' }
  if (externe.value) emit('trier', suivant)
  else interne.value = suivant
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
  <div
    class="tableau"
    :class="{ dense, lisible, compact, deborde }"
  >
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
        <tr
          v-if="groupes"
          class="groupes"
        >
          <th
            v-for="(g, i) in groupes"
            :key="i"
            scope="colgroup"
            :colspan="g.colonnes"
            class="groupe"
          >
            {{ g.libelle }}
          </th>
        </tr>
        <tr>
          <th
            v-for="c in colonnes"
            :key="c.cle"
            scope="col"
            :class="{ droite: c.aligne === 'droite' }"
            :aria-sort="sensAria(c)"
          >
            <slot
              :name="`entete-${c.cle}`"
              :colonne="c"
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
            </slot>
          </th>
        </tr>
      </thead>
      <component
        :is="animee ? TransitionGroup : 'tbody'"
        v-bind="animee ? { tag: 'tbody', name: 'ligne-mobile' } : {}"
      >
        <tr
          v-for="(l, i) in affichees"
          :key="String(l[cleLigne] ?? i)"
          class="ligne"
          :class="classeLigne?.(l)"
          :tabindex="ouvrable ? 0 : undefined"
          @click="ouvrirLigne($event, l)"
          @keydown.enter="ouvrirLigne($event, l)"
          @keydown.space="ouvrirLigne($event, l)"
        >
          <component
            :is="c.entete ? 'th' : 'td'"
            v-for="{ colonne: c, colspan } in cellules(l)"
            :key="c.cle"
            :scope="c.entete ? 'row' : undefined"
            :colspan="colspan > 1 ? colspan : undefined"
            :class="{ droite: c.aligne === 'droite' && colspan === 1 }"
          >
            <slot
              :name="`cell-${c.cle}`"
              :ligne="l"
              :valeur="l[c.cle]"
            >
              {{ l[c.cle] }}
            </slot>
          </component>
        </tr>
      </component>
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
.tableau.deborde { overflow-x: auto; }
/* Large écran : un tableau « débordant » déborde comme le tableau natif ; en dessous de 901 px il défile, avec un fondu qui signale la suite. */
@media (min-width: 901px) {
  .tableau.deborde { overflow-x: visible; }
}
.tableau {
  background:
    linear-gradient(to right, var(--surface) 30%, transparent) left center / 2rem 100% no-repeat local,
    linear-gradient(to left, var(--surface) 30%, transparent) right center / 2rem 100% no-repeat local,
    linear-gradient(to right, color-mix(in srgb, var(--texte) 22%, transparent), transparent) left center / 0.6rem 100% no-repeat scroll,
    linear-gradient(to left, color-mix(in srgb, var(--texte) 22%, transparent), transparent) right center / 0.6rem 100% no-repeat scroll;
}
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
/* Groupes de colonnes : ligne d'en-tête du dessus, centrée, sans arrondi (celui du coin reste sur la première ligne). */
th.groupe { text-align: center; border-bottom: 1px solid var(--bordure); border-left: 1px solid var(--bordure); }
th.groupe:first-child { border-left: 0; }
th:first-child { border-top-left-radius: var(--rayon-petit); }
th:last-child { border-top-right-radius: var(--rayon-petit); }
.tri {
  display: inline-flex;
  align-items: center;
  min-height: 1.5rem;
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
.droite { text-align: right; font-variant-numeric: tabular-nums; }
.dense th, .dense td { padding: 0.5rem 0.75rem; }
.ligne:nth-child(even) > * { background: var(--tableau-zebre); }
/* Ligne de total ou ligne secondaire d'un tableau de chiffres : posées par `classeLigne`. */
.ligne.total > * { font-weight: 700; border-top: 2px solid var(--bordure-forte); }
.ligne.secondaire > * { color: var(--texte-secondaire); font-size: 0.84rem; }
/* Survol : fond teinté et filet d'accent à gauche de la ligne. */
.ligne:hover > *,
.ligne:focus-visible > * { background: var(--tableau-survol); }
.ligne:hover > :first-child,
.ligne:focus-visible > :first-child { box-shadow: inset 3px 0 0 var(--couleur-accent); }
.ligne[tabindex] { cursor: pointer; }
/* Grille de saisie : l'en-tête de ligne reste en gras, les cellules s'alignent au milieu, aucun fond. */
.compact th, .compact td { padding: 0.4rem 0.6rem; border-bottom: 1px solid var(--bordure); vertical-align: middle; }
.compact thead th { font-size: 0.8125rem; font-weight: 700; letter-spacing: normal; text-transform: none; color: var(--texte-secondaire); background: none; border-radius: 0; }
.compact tbody th { font-weight: 700; }
.compact .ligne > *, .compact .ligne:nth-child(even) > *, .compact .ligne:hover > * { background: none; }
.compact .ligne:hover > :first-child { box-shadow: none; }
/* Liste de consultation : en-tête de ligne léger, cellules aérées, pas de filet d'accent ni d'angles arrondis. */
tbody th { font-size: inherit; font-weight: 400; letter-spacing: normal; text-transform: none; color: inherit; background: none; padding: 0.95rem 1rem; border-bottom: 1px solid var(--bordure); vertical-align: top; transition: background-color var(--duree-effet) ease; }
.dense tbody th { padding: 0.5rem 0.75rem; }
.lisible th, .lisible td { padding: 0.85rem 1rem; }
.lisible th:first-child, .lisible th:last-child { border-radius: 0; }
.lisible .ligne:hover > :first-child, .lisible .ligne:focus-visible > :first-child { box-shadow: none; }
.ligne-mobile-move { transition: transform 0.8s ease; position: relative; z-index: 1; }
/* La ligne qui change de place est surlignée le temps du déplacement : on voit laquelle bouge. */
.ligne-mobile-move > * { background-color: var(--surface-douce); transition: background-color 0.8s ease; }
@media (prefers-reduced-motion: reduce) { .ligne-mobile-move { transition: none; } .ligne-mobile-move > * { transition: none; } }
</style>
