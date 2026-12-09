<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { nomPortefeuille } from '~/utils/adherences'
import { lienFiche } from '~/utils/ids'
import { groupesColonnes, type GapMatrice, type InitiativeColonne, type MatriceGapsApi, type NiveauGap } from '~/utils/matrice-gaps'

/**
 * Grille de la matrice des gaps, dans le style de la matrice des adhérences : lignes fines groupées par enjeu, colonnes d'initiatives groupées par
 * portefeuille, un point plein (réduit), un demi-point (y contribue) ou rien. Le tri, le filtrage, la couverture et la mise en avant viennent du serveur ;
 * seul l'architecte peut cliquer un croisement (les autres rôles lisent : l'équivalent texte du point reste lu par les lecteurs d'écran).
 */
const props = defineProps<{ matrice: MatriceGapsApi; peutLier: boolean }>()
const emit = defineEmits<{ choisir: [initiative: string, gap: string, niveau: NiveauGap | undefined] }>()
const { t, te } = useI18n()

const blocs = computed(() => groupesColonnes(props.matrice.initiatives))
const nbColonnes = computed(() => props.matrice.initiatives.length)
const table = ref<HTMLTableElement | null>(null)
/** Largeur minimale de la table : au-delà, c'est la grille seule qui défile (CSSOM, jamais d'attribut `style`). */
const ajusterLargeur = (): void => {
  if (table.value !== null) table.value.style.minWidth = `calc(var(--grille-gap, 21rem) + ${nbColonnes.value} * var(--grille-colonne, 4.6rem))`
}
onMounted(ajusterLargeur)
watch(nbColonnes, ajusterLargeur, { flush: 'post' })

const libelleStatut = (s: string): string => (te(`statut.initiative.${s}`) ? t(`statut.initiative.${s}`) : s)
const priorite = (i: InitiativeColonne): string => t(`adherences.priorite.${i.priorite}`)
const resume = (i: InitiativeColonne): string => `${i.id} · ${i.titre} · ${libelleStatut(i.statut)} · ${priorite(i)}`
const priorGap = (g: GapMatrice): string => (te(`code.priorite.${g.priorite}`) ? t(`code.priorite.${g.priorite}`) : g.priorite)
const niveauDe = (g: GapMatrice, i: InitiativeColonne): NiveauGap | undefined => g.cellules[i.id]
const texteCellule = (g: GapMatrice, i: InitiativeColonne): string =>
  t('matrice.cellule', { gap: g.id, initiative: i.id, niveau: niveauDe(g, i) ? t(`code.lien_niveau.${niveauDe(g, i)}`) : t('matrice.aucun_lien') })
const couleur = (g: GapMatrice): 'conforme' | 'attente' | 'ecart' | 'brouillon' =>
  g.couverture === 'couvert' ? 'conforme' : g.couverture === 'partiel' ? 'attente' : g.sansInitiative ? 'ecart' : 'brouillon'
</script>

<template>
  <div class="defilement">
    <table
      ref="table"
      :class="{ 'sans-colonne': nbColonnes === 0 }"
    >
      <caption class="visuel-cache">
        {{ t('matrice.titre') }}
      </caption>
      <thead>
        <tr v-if="nbColonnes > 0">
          <th
            scope="col"
            class="coin"
            rowspan="2"
          >
            {{ t('matrice.colonne_gap') }}
          </th>
          <th
            v-for="b in blocs"
            :key="b.portefeuille ?? 'sans'"
            scope="colgroup"
            class="portefeuille"
            :colspan="b.colonnes.length"
          >
            {{ b.portefeuille === null ? t('matrice.sans_portefeuille') : nomPortefeuille(b.portefeuille) }}
          </th>
        </tr>
        <tr>
          <th
            v-if="nbColonnes === 0"
            scope="col"
            class="coin"
          >
            {{ t('matrice.colonne_gap') }}
          </th>
          <template
            v-for="b in blocs"
            :key="b.portefeuille ?? 'sans'"
          >
            <th
              v-for="i in b.colonnes"
              :key="i.id"
              scope="col"
              class="colonne"
              :title="resume(i)"
            >
              <NuxtLink :to="lienFiche(i.id)">
                <b>{{ i.titre }}</b>
                <span>{{ i.id }} · {{ priorite(i) }}</span>
              </NuxtLink>
            </th>
          </template>
        </tr>
      </thead>
      <template
        v-for="g in matrice.groupes"
        :key="g.enjeu?.id ?? 'sans'"
      >
        <tbody>
          <tr class="groupe">
            <th
              :colspan="nbColonnes + 1"
              scope="colgroup"
            >
              <span class="etiquette-groupe">
                <template v-if="g.enjeu">
                  <IdLink :id="g.enjeu.id" /> {{ g.enjeu.titre }}
                </template>
                <template v-else>
                  {{ t('matrice.sans_enjeu') }}
                </template>
              </span>
            </th>
          </tr>
          <tr
            v-for="gap in g.gaps"
            :key="gap.id"
            :class="{ 'sans-initiative': gap.sansInitiative }"
            :data-gap="gap.id"
          >
            <th
              scope="row"
              class="gap"
            >
              <b :title="gap.titre">{{ gap.titre }}</b>
              <span class="meta">
                <IdLink :id="gap.id" />
                <span class="prio"><span class="visuel-cache">{{ t('matrice.priorite') }} </span>{{ priorGap(gap) }}</span>
                <Pill
                  v-if="gap.statut === 'resorbe' && gap.couverture === 'aucune'"
                  type="gap"
                  code="resorbe"
                />
                <Pill
                  v-else
                  :libelle="t(`matrice.couverture_${gap.couverture}`)"
                  :couleur="couleur(gap)"
                />
              </span>
            </th>
            <td
              v-for="i in matrice.initiatives"
              :key="i.id"
              class="cellule"
            >
              <button
                v-if="peutLier"
                type="button"
                class="case"
                :aria-label="texteCellule(gap, i)"
                :data-gap="gap.id"
                :data-initiative="i.id"
                @click="emit('choisir', i.id, gap.id, niveauDe(gap, i))"
              >
                <span
                  v-if="niveauDe(gap, i)"
                  class="point"
                  :class="niveauDe(gap, i)"
                  aria-hidden="true"
                />
              </button>
              <template v-else-if="niveauDe(gap, i)">
                <span
                  class="point"
                  :class="niveauDe(gap, i)"
                  aria-hidden="true"
                />
                <span class="visuel-cache">{{ texteCellule(gap, i) }}</span>
              </template>
            </td>
          </tr>
        </tbody>
      </template>
    </table>
  </div>
</template>

<style scoped>
.defilement { overflow-x: auto; --grille-gap: 21rem; --grille-colonne: 4.6rem; }
table { border-collapse: collapse; width: 100%; table-layout: fixed; }
.coin { width: var(--grille-gap); }
thead th { background: var(--marine); color: var(--sur-marine); font-size: 0.75rem; padding: 0.4rem 0.3rem; vertical-align: middle; text-align: center; line-height: 1.2; overflow-wrap: anywhere; }
thead th.coin { text-align: left; padding-left: 0.8rem; font-size: 0.85rem; border-radius: 8px 0 0 0; position: sticky; left: 0; z-index: 2; }
thead th:last-child { border-radius: 0 8px 0 0; }
thead th.portefeuille { font-size: 0.78rem; font-weight: 700; border-bottom: 1px solid color-mix(in srgb, var(--sur-marine) 25%, var(--marine)); border-left: 1px solid color-mix(in srgb, var(--sur-marine) 25%, var(--marine)); }
thead th.colonne { height: 3.6rem; padding: 0; }
thead th.colonne a { display: flex; flex-direction: column; justify-content: center; height: 100%; min-height: 3.6rem; padding: 0.4rem 0.3rem; color: inherit; text-decoration: none; }
thead th.colonne a:hover, thead th.colonne a:focus-visible { background: color-mix(in srgb, var(--sur-marine) 14%, var(--marine)); }
thead th b { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; font-weight: 700; }
thead th span { display: block; font: 400 0.68rem var(--police-mono); opacity: 0.8; margin-top: 0.15rem; }
tbody td, tbody th { border-bottom: 1px solid var(--bordure); padding: 0; }
.groupe th { background: var(--tableau-entete); text-align: left; padding: 0.35rem 0.8rem; font-size: 0.82rem; font-weight: 700; border-left: 4px solid var(--couleur-accent); border-bottom: 2px solid var(--bordure-forte); }
.etiquette-groupe { position: sticky; left: 0.8rem; display: inline-block; max-width: min(40rem, calc(100vw - 6rem)); }
th.gap { position: sticky; left: 0; z-index: 1; background: var(--surface); text-align: left; padding: 0.3rem 0.8rem; font-weight: 400; border-left: 4px solid transparent; }
th.gap b { display: block; font-size: 0.88rem; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.meta { display: flex; flex-wrap: wrap; align-items: center; gap: 0.1rem 0.5rem; margin-top: 0.1rem; font-size: 0.72rem; color: var(--texte-secondaire); }
.meta :deep(.id-link), .etiquette-groupe :deep(.id-link) { display: inline-flex; align-items: center; min-height: 1.5rem; font-size: 0.72rem; padding: 0; background: none; }
.meta :deep(.pill) { font-size: 0.7rem; padding: 0 0.5rem; }
.prio { font-weight: 600; }
/* Un gap qui attend une initiative se voit tout de suite : filet et fond de l'alerte, sans toucher au reste de la ligne. */
tr.sans-initiative th.gap, tr.sans-initiative td { background: color-mix(in srgb, var(--statut-ecart) 9%, var(--surface)); }
tr.sans-initiative th.gap { border-left-color: var(--statut-ecart); }
.cellule { text-align: center; height: 2.9rem; }
.case { display: inline-flex; align-items: center; justify-content: center; width: 100%; height: 100%; min-height: 2.9rem; border: 0; background: transparent; cursor: pointer; padding: 0; color: inherit; }
.case:hover, .case:focus-visible { box-shadow: inset 0 0 0 2px var(--couleur-accent); }
.point { display: inline-block; width: 0.85rem; height: 0.85rem; border-radius: 50%; box-sizing: border-box; border: 2px solid var(--symbole); vertical-align: middle; }
.point.reduit { background: var(--symbole); }
/* Demi-point dessiné (pas de glyphe, dont le rendu varie d'une police à l'autre). */
.point.contribue { background: linear-gradient(90deg, var(--symbole) 50%, transparent 50%); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 640px) {
  .defilement { --grille-gap: 12.5rem; --grille-colonne: 4.2rem; }
  th.gap b { white-space: normal; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; }
}
</style>
