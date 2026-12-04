<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { affichageCellule, cellule, celluleVide, groupes, type Cellule, type Filtres, type MatriceAdherencesApi, type Mode, type Unite } from '~/utils/adherences'

/**
 * Matrice des dépendances et des adhérences (maquette 17) : lignes et colonnes dans le même ordre, groupées par portefeuille, diagonale en
 * aplat. Ligne = projet, colonne = prérequis. Disque : dépendance obligatoire ; anneau : souhaitable ; case rosée : conflit de priorité
 * ou dépendance non tenue ; puce : adhérence à traiter (son score) ; cercle gris : adhérence qualifiée ou ignorée.
 * Présentation seulement : tout vient du serveur.
 */
const props = defineProps<{ matrice: MatriceAdherencesApi; unites: readonly Unite[]; mode: Mode; filtres: Filtres; selection: { ligne: string; colonne: string } | null }>()
const emit = defineEmits<{ choisir: [ligne: Unite, colonne: Unite, ancre: HTMLElement] }>()
const { t } = useI18n()

const blocs = computed(() => groupes(props.unites))
const table = ref<HTMLTableElement | null>(null)
/** Largeur minimale de la table : au-delà, c'est la matrice seule qui défile (CSSOM, jamais d'attribut `style`). */
const ajusterLargeur = (): void => {
  if (table.value !== null) table.value.style.minWidth = `calc(var(--matrice-fixe, 26rem) + ${props.unites.length} * var(--matrice-colonne, 4.4rem))`
}
onMounted(ajusterLargeur)
watch(() => props.unites.length, ajusterLargeur, { flush: 'post' })

const contenu = (c: Cellule): string => {
  const morceaux: string[] = []
  if (c.fleche) {
    morceaux.push(t(c.fleche.criticite === 'bloquante' ? 'adherences.cellule_fleche_bloquante' : 'adherences.cellule_fleche_souhaitable'))
    if (c.fleche.nonTenue) morceaux.push(t('adherences.cellule_non_tenue'))
    if (c.fleche.conflitPriorite) morceaux.push(t('adherences.cellule_conflit_priorite'))
  }
  if (c.adherence) morceaux.push(t('adherences.cellule_adherence', { symbole: t(`adherences.symbole.${c.adherence.symbole}`), score: c.adherence.score }))
  return morceaux.length === 0 ? t('adherences.cellule_vide') : morceaux.join(', ')
}
const priorite = (u: Unite): string | undefined => props.matrice.initiatives.find((i) => i.id === u.initiative)?.priorite
const libelleDe = (u: Unite): string => `${u.id} ${u.titre}`
const cellules = (ligne: Unite) =>
  props.unites.map((colonne) => {
    const c = cellule(props.matrice, ligne, colonne, props.mode, props.filtres)
    return { colonne, c, vue: affichageCellule(c, props.matrice.seuil), diagonale: ligne.id === colonne.id }
  })
const infobulle = (c: Cellule): string | undefined => {
  if (c.fleche?.nonTenue) return t('adherences.non_tenue_infobulle')
  if (c.fleche?.conflitPriorite) return t(c.fleche.criticite === 'bloquante' ? 'adherences.conflit_infobulle' : 'adherences.conflit_infobulle_souhaitable')
  return undefined
}

const racine = ref<HTMLElement | null>(null)
/** La case d'un croisement, pour y ancrer la popup (ouverture depuis le bandeau). */
const trouverCase = (ligne: string, colonne: string): HTMLElement | null =>
  racine.value?.querySelector<HTMLElement>(`button[data-ligne="${ligne}"][data-colonne="${colonne}"]`) ?? null
defineExpose({ trouverCase })
</script>

<template>
  <div
    ref="racine"
    class="defilement"
  >
    <table ref="table">
      <caption class="visuel-cache">
        {{ t('adherences.matrice') }}
      </caption>
      <colgroup>
        <col class="c-port">
        <col class="c-proj">
        <col class="c-prio">
        <col
          v-for="u in unites"
          :key="u.id"
        >
      </colgroup>
      <thead>
        <tr>
          <th
            scope="col"
            class="gauche"
          >
            {{ t('adherences.colonne_portefeuille') }}
          </th>
          <th
            scope="col"
            class="gauche"
          >
            {{ t('adherences.ligne_colonne') }}
          </th>
          <th scope="col">
            <span class="visuel-cache">{{ t('adherences.colonne_priorite') }}</span>
          </th>
          <th
            v-for="u in unites"
            :key="u.id"
            scope="col"
            class="colonne"
            :title="libelleDe(u)"
          >
            <b>{{ u.titre }}</b>
            <span>{{ u.id }}</span>
          </th>
        </tr>
      </thead>
      <template
        v-for="g in blocs"
        :key="g.portefeuille ?? 'sans'"
      >
        <tbody>
          <tr
            v-for="(ligne, rang) in g.unites"
            :key="ligne.id"
            :class="{ fin: rang === g.unites.length - 1 }"
          >
            <th
              v-if="rang === 0"
              :rowspan="g.unites.length"
              scope="rowgroup"
              class="portefeuille"
            >
              {{ g.portefeuille ?? t('adherences.sans_portefeuille') }}
            </th>
            <th
              scope="row"
              class="ligne"
            >
              <b>{{ ligne.titre }}</b>
              <IdLink :id="ligne.id" />
            </th>
            <td class="prio">
              <span
                v-if="priorite(ligne)"
                class="priorite"
                :class="`prio-${priorite(ligne)}`"
              >{{ t(`adherences.priorite.${priorite(ligne)}`) }}</span>
            </td>
            <td
              v-for="x in cellules(ligne)"
              :key="x.colonne.id"
              class="cellule"
              :class="{
                diagonale: x.diagonale,
                'non-tenue': x.c.fleche?.nonTenue,
                'conflit-priorite': x.c.fleche?.conflitPriorite && !x.c.fleche?.nonTenue,
                'conflit-souple': x.c.fleche?.conflitPriorite && x.c.fleche?.criticite === 'souhaitable' && !x.c.fleche?.nonTenue,
                choisie: selection?.ligne === ligne.id && selection?.colonne === x.colonne.id,
              }"
              :title="infobulle(x.c)"
            >
              <span
                v-if="x.diagonale"
                class="visuel-cache"
              >{{ t('adherences.diagonale') }}</span>
              <button
                v-else
                type="button"
                class="case"
                :data-ligne="ligne.id"
                :data-colonne="x.colonne.id"
                :aria-label="t('adherences.cellule', { ligne: ligne.id, colonne: x.colonne.id, contenu: contenu(x.c) })"
                :aria-pressed="selection?.ligne === ligne.id && selection?.colonne === x.colonne.id"
                @click="emit('choisir', ligne, x.colonne, $event.currentTarget as HTMLElement)"
              >
                <span
                  v-if="x.vue.dependance === 'obligatoire'"
                  class="disque"
                  :class="{ rouge: x.vue.nonTenue }"
                  aria-hidden="true"
                />
                <span
                  v-else-if="x.vue.dependance === 'souhaitable'"
                  class="anneau"
                  :class="{ rouge: x.vue.nonTenue }"
                  aria-hidden="true"
                />
                <span
                  v-if="x.vue.adherence?.type === 'puce'"
                  class="puce"
                  :class="{ forte: x.vue.adherence.forte, 'a-requalifier': x.c.adherence?.symbole === 'a_requalifier' }"
                  aria-hidden="true"
                >{{ x.vue.adherence.score }}</span>
                <span
                  v-else-if="x.vue.adherence?.type === 'cercle'"
                  class="cercle"
                  aria-hidden="true"
                />
                <span
                  v-if="celluleVide(x.c)"
                  class="visuel-cache"
                >{{ t('adherences.cellule_vide') }}</span>
              </button>
            </td>
          </tr>
        </tbody>
      </template>
    </table>
  </div>
</template>

<style scoped>
.defilement { overflow-x: auto; --matrice-fixe: 26rem; --matrice-colonne: 4.4rem; }
table { border-collapse: collapse; width: 100%; table-layout: fixed; }
.c-port { width: 6.5rem; }
.c-proj { width: 17rem; }
.c-prio { width: 2.5rem; }
thead th { background: var(--marine); color: var(--sur-marine); font-size: 0.75rem; padding: 0.5rem 0.3rem; vertical-align: middle; text-align: center; line-height: 1.2; height: 3.6rem; overflow-wrap: anywhere; }
thead th.gauche { text-align: left; padding-left: 0.8rem; font-size: 0.85rem; }
thead th b { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; font-weight: 700; }
thead th span { display: block; font: 400 0.68rem var(--police-mono); opacity: 0.75; margin-top: 0.15rem; }
thead th:first-child { border-radius: 8px 0 0 0; }
thead th:last-child { border-radius: 0 8px 0 0; }
tbody td, tbody th { height: 2.5rem; padding: 0; text-align: center; border-bottom: 1px solid var(--bordure); }
tbody tr.fin td, tbody tr.fin th { border-bottom: 2px solid var(--bordure-forte); }
.portefeuille { background: var(--tableau-entete); text-align: left; padding: 0 0.8rem; font-weight: 700; font-size: 0.9rem; border-bottom: 2px solid var(--bordure-forte); overflow-wrap: anywhere; }
.ligne { text-align: left; padding-left: 0.8rem; font-weight: 400; overflow: hidden; }
.ligne b { display: block; font-size: 0.9rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ligne :deep(.id-link) { font-size: 0.7rem; padding: 0; background: none; color: var(--texte-secondaire); }
.priorite { display: inline-block; min-width: 2.1rem; padding: 0.1rem 0.3rem; border-radius: 4px; color: var(--surface); font-weight: 800; font-size: 0.75rem; }
.prio-p1 { background: var(--priorite-1); }
.prio-p2 { background: var(--priorite-2); }
.prio-p3 { background: var(--priorite-3); }
.cellule.diagonale { background: var(--tableau-entete); }
.cellule.conflit-priorite, .cellule.non-tenue { background: color-mix(in srgb, var(--statut-ecart) 14%, var(--surface)); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--statut-ecart) 35%, var(--surface)); }
.cellule.conflit-souple { background: color-mix(in srgb, var(--statut-ecart) 6%, var(--surface)); box-shadow: none; }
.cellule.choisie { outline: 2px solid var(--couleur-accent); outline-offset: -2px; border-radius: 6px; }
.case { display: inline-flex; align-items: center; justify-content: center; gap: 0.25rem; width: 100%; height: 100%; min-height: 2.4rem; border: 0; background: transparent; cursor: pointer; padding: 0; color: inherit; }
.case:hover, .case:focus-visible { box-shadow: inset 0 0 0 2px var(--couleur-accent); }
.disque, .anneau, .cercle { display: inline-block; flex: none; border-radius: 50%; box-sizing: border-box; }
.disque { width: 0.8rem; height: 0.8rem; background: var(--symbole); }
.anneau { width: 0.8rem; height: 0.8rem; border: 2px solid var(--symbole); }
.disque.rouge { background: var(--statut-ecart); }
.anneau.rouge { border-color: var(--statut-ecart); }
.cercle { width: 0.9rem; height: 0.9rem; border: 2px solid var(--statut-brouillon); }
.puce { min-width: 1.9rem; padding: 0.12rem 0.4rem; border-radius: 999px; font-weight: 700; font-size: 0.8rem; color: var(--couleur-accent); background: color-mix(in srgb, var(--couleur-accent) 14%, var(--surface)); }
.puce.forte { color: var(--couleur-sur-accent); background: var(--couleur-accent); }
.puce.a-requalifier { outline: 2px dashed var(--statut-attente); outline-offset: 1px; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
