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
  /** Une phrase qui explique le terme de la colonne : affichée en infobulle sur l'en-tête. */
  aide?: string
  tri?: boolean
  filtre?: boolean
  /** Colonne de nombres : valeurs et en-tête alignés à droite. */
  aligne?: 'droite'
  /** Cellule d'en-tête de ligne (`<th scope="row">`) : la colonne qui nomme la ligne (identifiant, libellé). */
  entete?: boolean
  /** Carte (téléphone) : `repere` = petite ligne de référence, `titre` = titre de la carte, `info` = pastille, `masque` = absente de la carte. Sans valeur : pastille pour les colonnes en 3e et 4e position, masquée au-delà. */
  carte?: 'repere' | 'titre' | 'info' | 'masque'
  /** Colonne secondaire : masquée de 40 à 70 rem (pliable, petite tablette), sauf choix de l'utilisateur dans « Colonnes ». */
  secondaire?: boolean
  /** Texte affiché pour la ligne (libellé traduit d'un statut…) : le tri et le filtre portent dessus, pas sur le code brut. */
  texte?: (ligne: Ligne) => string
}
const props = withDefaults(defineProps<{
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
  /**
   * Liste d'objets (design system mobile) : sous 40 rem chaque ligne devient une carte (la ligne s'ouvre, la modification passe par la fiche) ; de 40 à 70 rem la première
   * colonne reste figée et un bouton « Colonnes » choisit les colonnes secondaires. Par défaut : les tableaux dont les lignes s'ouvrent (`ouvrable`), hors grilles de saisie.
   */
  cartes?: boolean
  /** Cartes (téléphone) : clé de la colonne dont les valeurs deviennent des filtres rapides en un geste (ex. le statut). Sans effet au-delà de 40 rem. */
  puces?: string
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
}>(), { cartes: undefined, triInitial: undefined, puces: undefined, classeLigne: undefined, etendue: undefined, groupes: undefined, triExterne: undefined })
const emit = defineEmits<{ ouvrir: [ligne: Ligne]; trier: [tri: { cle: string; sens: Sens }]; /** Lignes réellement affichées (après filtre et tri) : l'export d'un tableau part de là. */ affichees: [lignes: readonly Ligne[]] }>()
const { t } = useI18n()
const enCartes = computed(() => props.cartes ?? true)
const lecture = computed(() => props.ouvrable !== true)
const indiceTitre = computed(() => (props.colonnes.some((c) => c.carte === 'titre' || c.cle === 'titre') ? -1 : props.colonnes.findIndex((c) => c.carte === undefined && c.cle !== 'id')))
/** Rôle d'une colonne dans la carte : l'annotation de la colonne, sinon pastille pour les 4 premières, masquée ensuite. */
const roleCarte = (c: Colonne, i: number): 'repere' | 'titre' | 'info' | 'masque' => {
  if (c.carte !== undefined) return c.carte
  if (c.cle === 'id') return 'repere'
  if (c.cle === 'titre') return 'titre'
  // Sans colonne titre ni repère, la première colonne sert de titre à la carte ; un tableau en lecture seule montre toutes ses colonnes.
  if (i === indiceTitre.value) return 'titre'
  return lecture.value || i < 4 ? 'info' : 'masque'
}
const secondaires = computed(() => props.colonnes.filter((c) => c.secondaire === true))
const montrees = ref<readonly string[]>([])
const bascule = (cle: string): void => {
  montrees.value = montrees.value.includes(cle) ? montrees.value.filter((x) => x !== cle) : [...montrees.value, cle]
}
const classeColonne = (c: Colonne, i: number): Record<string, boolean> => ({
  droite: c.aligne === 'droite',
  [`carte-${roleCarte(c, i)}`]: enCartes.value,
  'col-titre': roleCarte(c, i) === 'titre',
  secondaire: c.secondaire === true,
  affichee: c.secondaire === true && montrees.value.includes(c.cle),
})
const puceChoisie = ref('')
const valeurPuce = (l: Ligne): string => {
  const c = props.colonnes.find((x) => x.cle === props.puces)
  return c === undefined ? '' : String(c.texte ? c.texte(l) : (l[c.cle] ?? ''))
}
const optionsPuces = computed(() => {
  if (props.puces === undefined) return []
  const n = new Map<string, number>()
  for (const l of props.lignes) {
    const v = valeurPuce(l)
    if (v !== '') n.set(v, (n.get(v) ?? 0) + 1)
  }
  return [...n.entries()].map(([valeur, nombre]) => ({ valeur, nombre }))
})
const parPuce = (lignes: readonly Ligne[]): readonly Ligne[] => (puceChoisie.value === '' ? lignes : lignes.filter((l) => valeurPuce(l) === puceChoisie.value))
const deplies = ref<readonly string[]>([])
const cleDe = (l: Ligne, i: number): string => String(l[props.cleLigne] ?? i)
const basculerDeplie = (cle: string): void => {
  deplies.value = deplies.value.includes(cle) ? deplies.value.filter((x) => x !== cle) : [...deplies.value, cle]
}
const aDuMasque = computed(() => enCartes.value && props.colonnes.some((c, i) => roleCarte(c, i) === 'masque'))
const triables = computed(() => props.colonnes.filter((c) => c.tri !== false))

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
  if (externe.value) return parPuce(props.lignes)
  const filtrees = filtrerLignes(preparees.value, filtre.value, clesFiltre.value)
  const triees = tri.value ? trierLignes(filtrees, tri.value.cle, tri.value.sens) : filtrees
  return parPuce(triees.map((p) => p[LIGNE] as Ligne))
})
watch(affichees, (l) => emit('affichees', l), { immediate: true })
/** Un clic ou une touche sur un lien, un bouton ou un champ de la ligne reste à cet élément : la ligne ne s'ouvre pas en plus. */
const ouvrirLigne = (e: Event, l: Ligne): void => {
  if ((e.target as HTMLElement | null)?.closest('a, button, input, select, textarea')) return
  if (e instanceof KeyboardEvent && e.key === ' ') e.preventDefault()
  emit('ouvrir', l)
}
/** Cellules d'une ligne : celles couvertes par l'étendue d'une cellule précédente ne sont pas rendues. */
const cellules = (l: Ligne): readonly { colonne: Colonne; colspan: number; indice: number }[] => {
  const sortie: { colonne: Colonne; colspan: number; indice: number }[] = []
  let reste = 0
  for (const [indice, colonne] of props.colonnes.entries()) {
    if (reste > 0) {
      reste -= 1
      continue
    }
    const colspan = Math.max(1, Math.min(props.etendue?.(l, colonne.cle) ?? 1, props.colonnes.length))
    reste = colspan - 1
    sortie.push({ colonne, colspan, indice })
  }
  return sortie
}
const trier = (c: Colonne): void => {
  if (c.tri === false) return
  const suivant: { cle: string; sens: Sens } = tri.value?.cle === c.cle && tri.value.sens === 'asc' ? { cle: c.cle, sens: 'desc' } : { cle: c.cle, sens: 'asc' }
  if (externe.value) emit('trier', suivant)
  else interne.value = suivant
}
/** Tri choisi hors en-tête (cartes : l'en-tête est masqué). */
const trierSur = (cle: string, sens: Sens = 'asc'): void => {
  const suivant = { cle, sens }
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
    :class="{ dense, lisible, compact, deborde, 'en-cartes': enCartes, lecture }"
  >
    <div
      v-if="enCartes"
      class="outils-cartes"
    >
      <label class="tri-cartes">
        <span>{{ t('socle.tableau.trier_par') }}</span>
        <select
          :value="tri?.cle ?? ''"
          @change="trierSur(($event.target as HTMLSelectElement).value)"
        >
          <option
            value=""
            disabled
          >
            —
          </option>
          <option
            v-for="c in triables"
            :key="c.cle"
            :value="c.cle"
          >{{ c.libelle }}</option>
        </select>
      </label>
      <button
        v-if="tri"
        type="button"
        class="sens-cartes"
        :aria-label="t('socle.tableau.sens')"
        @click="trierSur(tri.cle, tri.sens === 'asc' ? 'desc' : 'asc')"
      >
        {{ tri.sens === 'asc' ? '↑' : '↓' }}
      </button>
      <div
        v-if="optionsPuces.length > 0"
        class="puces-cartes"
        role="group"
        :aria-label="t('socle.tableau.filtres_rapides')"
      >
        <button
          type="button"
          class="puce"
          :class="{ actif: puceChoisie === '' }"
          :aria-pressed="puceChoisie === ''"
          @click="puceChoisie = ''"
        >
          {{ t('socle.tableau.tous') }}
        </button>
        <button
          v-for="o in optionsPuces"
          :key="o.valeur"
          type="button"
          class="puce"
          :class="{ actif: puceChoisie === o.valeur }"
          :aria-pressed="puceChoisie === o.valeur"
          @click="puceChoisie = puceChoisie === o.valeur ? '' : o.valeur"
        >
          {{ o.valeur }} ({{ o.nombre }})
        </button>
      </div>
      <details
        v-if="secondaires.length > 0"
        class="choix-colonnes"
      >
        <summary>{{ t('socle.tableau.colonnes', { n: colonnes.length - secondaires.length + montrees.length, total: colonnes.length }) }}</summary>
        <div class="liste-colonnes">
          <label
            v-for="c in secondaires"
            :key="c.cle"
          >
            <input
              type="checkbox"
              :checked="montrees.includes(c.cle)"
              @change="bascule(c.cle)"
            >
            {{ c.libelle }}
          </label>
        </div>
      </details>
    </div>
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
            v-for="(c, i) in colonnes"
            :key="c.cle"
            scope="col"
            :class="classeColonne(c, i)"
            :aria-sort="sensAria(c)"
            :title="c.aide"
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
          :class="[classeLigne?.(l), { deplie: deplies.includes(cleDe(l, i)) }]"
          :tabindex="ouvrable ? 0 : undefined"
          @click="ouvrirLigne($event, l)"
          @keydown.enter="ouvrirLigne($event, l)"
          @keydown.space="ouvrirLigne($event, l)"
        >
          <component
            :is="c.entete ? 'th' : 'td'"
            v-for="{ colonne: c, colspan, indice } in cellules(l)"
            :key="c.cle"
            :scope="c.entete ? 'row' : undefined"
            :colspan="colspan > 1 ? colspan : undefined"
            :data-libelle="c.libelle"
            :class="{ ...classeColonne(c, indice), droite: c.aligne === 'droite' && colspan === 1 }"
          >
            <span class="texte-carte"><slot
              :name="`cell-${c.cle}`"
              :ligne="l"
              :valeur="l[c.cle]"
            >
              {{ l[c.cle] }}
            </slot></span>
            <button
              v-if="aDuMasque && roleCarte(c, indice) === 'titre'"
              type="button"
              class="voir-reste"
              :aria-expanded="deplies.includes(cleDe(l, i))"
              @click.stop="basculerDeplie(cleDe(l, i))"
            >
              {{ deplies.includes(cleDe(l, i)) ? t('socle.tableau.reduire') : t('socle.tableau.voir_reste') }}
            </button>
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
/* Pliable et petite tablette (en dessous de 70 rem, au-dessus des cartes) : la colonne du titre garde une largeur minimale lisible, le reste défile ou se masque (E13). */
@media (min-width: 40.01rem) and (max-width: 70rem) { :deep(.col-titre) { min-width: 14rem; } }
/* Écran étroit : un tableau plus large que son conteneur défile dans la carte au lieu de la déborder. */
.tableau { overflow-x: auto; }
.tableau.deborde { overflow-x: auto; }
/* Large écran : un tableau « débordant » déborde comme le tableau natif ; en dessous de 901 px il défile, avec un fondu qui signale la suite. */
@media (min-width: 901px) {
  .tableau.deborde { overflow-x: visible; }
}
@media (max-width: 70rem) {
  .tableau {
    background:
      linear-gradient(to right, var(--surface) 30%, transparent) left center / 2rem 100% no-repeat local,
      linear-gradient(to left, var(--surface) 30%, transparent) right center / 2rem 100% no-repeat local,
      linear-gradient(to right, color-mix(in srgb, var(--texte) 22%, transparent), transparent) left center / 0.6rem 100% no-repeat scroll,
      linear-gradient(to left, color-mix(in srgb, var(--texte) 22%, transparent), transparent) right center / 0.6rem 100% no-repeat scroll;
  }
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

/* Listes d'objets (design system mobile). Outils des cartes : tri et colonnes, visibles seulement quand ils servent. */
.outils-cartes { display: none; }
.voir-reste { display: none; }
.texte-carte { display: contents; }
@media (max-width: 40rem) {
  .tableau.en-cartes .outils-cartes { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; margin-bottom: 0.75rem; }
  .tableau.en-cartes .choix-colonnes { display: none; }
  .tri-cartes { display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.875rem; color: var(--texte-secondaire); }
  .tri-cartes select, .sens-cartes { font: inherit; padding: 0.4rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
  .sens-cartes { min-width: 2.5rem; cursor: pointer; }
  .tableau.en-cartes { overflow-x: visible; background: none; }
  /* `!important` : des pages posent une largeur minimale ou un défilement sur leur tableau ; en cartes, rien de tout cela ne doit s'appliquer. */
  .tableau.en-cartes, .tableau.en-cartes.deborde { overflow-x: visible !important; }
  .tableau.en-cartes table, .tableau.en-cartes tbody { display: block; width: 100% !important; min-width: 0 !important; max-width: 100%; }
  .tableau.en-cartes thead { display: none; }
  .tableau.en-cartes .ligne {
    position: relative; display: flex; flex-wrap: wrap; align-items: center; gap: 0.3rem 0.5rem; margin-bottom: 0.6rem; padding: 0.75rem 2.25rem 0.75rem 0.9rem;
    background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon);
  }
  .tableau.en-cartes .ligne::after { content: '›'; position: absolute; right: 0.9rem; top: 50%; transform: translateY(-50%); font-size: 1.4rem; color: var(--texte-secondaire); }
  .tableau.en-cartes .ligne > *, .tableau.en-cartes .ligne:nth-child(even) > *, .tableau.en-cartes .ligne:hover > * { padding: 0; border: 0; background: none; box-shadow: none; }
  .tableau.en-cartes .carte-repere { flex: 1 1 100%; font-size: 0.8125rem; color: var(--texte-secondaire); }
  .tableau.en-cartes .carte-titre { flex: 1 1 100%; font-size: 1rem; font-weight: 600; }
  .tableau.en-cartes .carte-info { font-size: 0.8125rem; }
  .tableau.en-cartes .carte-info::before { content: attr(data-libelle) ' : '; color: var(--texte-secondaire); }
  .tableau.en-cartes .carte-masque { display: none; }
  /* Cartes compactes : titre et pastilles coupés sur une ou deux lignes ; « Voir le reste… » déplie la carte. */
  .tableau.en-cartes .carte-titre > .texte-carte { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .tableau.en-cartes .carte-info { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tableau.en-cartes .ligne.deplie .carte-titre > .texte-carte { display: block; overflow: visible; }
  .tableau.en-cartes .ligne.deplie .carte-info { white-space: normal; }
  .tableau.en-cartes .ligne.deplie .carte-masque { display: block; flex: 1 1 100%; font-size: 0.8125rem; }
  .tableau.en-cartes .ligne.deplie .carte-masque::before { content: attr(data-libelle) ' : '; color: var(--texte-secondaire); }
  .tableau.en-cartes .voir-reste { display: block; margin-top: 0.25rem; padding: 0; font: inherit; font-size: 0.8125rem; font-weight: 400; color: var(--couleur-accent); background: none; border: 0; cursor: pointer; }
  .puces-cartes { display: flex; flex: 1 1 100%; gap: 0.4rem; overflow-x: auto; padding-bottom: 0.25rem; }
  .puce { flex: none; padding: 0.35rem 0.8rem; font: inherit; font-size: 0.8125rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: 999px; cursor: pointer; white-space: nowrap; }
  .puce.actif { color: var(--couleur-sur-accent); background: var(--couleur-accent); border-color: var(--couleur-accent); }
  .tableau.en-cartes.lecture .ligne { padding-right: 0.9rem; }
  .tableau.en-cartes.lecture .ligne::after { display: none; }
  .tableau.en-cartes.lecture .carte-info { white-space: normal; overflow: visible; }
  .tableau.en-cartes .carte-info:has(input, select, textarea, button, table) { max-width: 100%; overflow: visible; white-space: normal; }
  .tableau.en-cartes .carte-info:has(input, select, textarea) { flex: 1 1 100%; display: flex; align-items: center; gap: 0.4rem; }
  .tableau.en-cartes .carte-info:has(> .texte-carte:empty), .tableau.en-cartes .carte-info:has(> .texte-carte > .crayon:only-child) { display: none; }
  .tableau.en-cartes .ligne :deep(.pill), .tableau.en-cartes .ligne :deep(.ecart-equipes), .tableau.en-cartes .ligne :deep(.infobulle) { white-space: normal; max-width: 100%; overflow-wrap: anywhere; }
  .tableau.en-cartes .ligne :deep(.crayon) { display: none; }
  /* Tout par la fiche sur téléphone : le menu de statut devient une simple pastille, le toucher ouvre la fiche. */
  .tableau.en-cartes .ligne :deep(.declencheur) { pointer-events: none; cursor: default; }
  .tableau.en-cartes .ligne :deep(.declencheur)::after { display: none; }
}
/* Pliable et petite tablette (40 à 70 rem) : première colonne figée, colonnes secondaires derrière « Colonnes ». */
@media (min-width: 40.01rem) and (max-width: 70rem) {
  .tableau.en-cartes .secondaire:not(.affichee) { display: none; }
  .tableau.en-cartes .outils-cartes { display: flex; justify-content: flex-end; margin-bottom: 0.5rem; }
  .tableau.en-cartes .tri-cartes, .tableau.en-cartes .sens-cartes, .tableau.en-cartes .puces-cartes { display: none; }
  .tableau.en-cartes tr > :first-child { position: sticky; left: 0; z-index: 1; background: var(--surface); box-shadow: 6px 0 6px -6px color-mix(in srgb, var(--texte) 30%, transparent); }
  .tableau.en-cartes thead th:first-child { background: var(--tableau-entete); }
  .tableau.en-cartes .ligne:nth-child(even) > :first-child { background: var(--tableau-zebre); }
  .choix-colonnes { position: relative; }
  .choix-colonnes summary { cursor: pointer; padding: 0.4rem 0.75rem; color: var(--couleur-accent); font-weight: 600; background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); list-style: none; }
  .liste-colonnes { position: absolute; right: 0; z-index: 5; display: grid; gap: 0.4rem; min-width: 14rem; margin-top: 0.3rem; padding: 0.75rem 0.9rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre-panneau); }
}
@media (min-width: 70.01rem) {
  .tableau.en-cartes .outils-cartes { display: none; }
}
</style>
