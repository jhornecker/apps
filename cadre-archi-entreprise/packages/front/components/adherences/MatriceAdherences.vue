<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { cellule, celluleVide, groupes, type Cellule, type Filtres, type MatriceAdherencesApi, type Mode, type Unite } from '~/utils/adherences'

/**
 * Matrice carrée des adhérences (grammaire de la matrice des gaps) : lignes et colonnes dans le même ordre, groupées par portefeuille,
 * diagonale vide. Ligne = source, colonne = cible. Flèche : dépendance déclarée ; point : adhérence (gris avec score, rouge, violet, cercle
 * vide) ; fond rouge pâle : dépendance non tenue. Présentation seulement : tout vient du serveur.
 */
const props = defineProps<{ matrice: MatriceAdherencesApi; unites: readonly Unite[]; mode: Mode; filtres: Filtres; selection: { ligne: string; colonne: string } | null }>()
const emit = defineEmits<{ choisir: [ligne: Unite, colonne: Unite] }>()
const { t } = useI18n()

const blocs = computed(() => groupes(props.unites))
const contenu = (c: Cellule): string => {
  const morceaux: string[] = []
  if (c.fleche) {
    morceaux.push(t(c.fleche.criticite === 'bloquante' ? 'adherences.cellule_fleche_bloquante' : 'adherences.cellule_fleche_souhaitable'))
    if (c.fleche.nonTenue) morceaux.push(t('adherences.cellule_non_tenue'))
  }
  if (c.adherence) morceaux.push(t('adherences.cellule_adherence', { symbole: t(`adherences.symbole.${c.adherence.symbole}`), score: c.adherence.score }))
  return morceaux.length === 0 ? t('adherences.cellule_vide') : morceaux.join(', ')
}
const libelleDe = (u: Unite): string => `${u.id} ${u.titre}`
const cellules = (ligne: Unite) => props.unites.map((colonne) => ({ colonne, c: cellule(props.matrice, ligne, colonne, props.mode, props.filtres), diagonale: ligne.id === colonne.id }))
</script>

<template>
  <div class="defilement">
    <table>
      <caption class="visuel-cache">
        {{ t('adherences.matrice') }}
      </caption>
      <thead>
        <tr>
          <th scope="col">
            {{ t('adherences.ligne_colonne') }}
          </th>
          <th
            v-for="u in unites"
            :key="u.id"
            scope="col"
            class="colonne"
            :title="libelleDe(u)"
          >
            <span class="vertical">{{ u.id }}</span>
          </th>
        </tr>
      </thead>
      <template
        v-for="g in blocs"
        :key="g.portefeuille ?? 'sans'"
      >
        <tbody>
          <tr class="groupe">
            <th
              :colspan="unites.length + 1"
              scope="colgroup"
            >
              {{ g.portefeuille ?? t('adherences.sans_portefeuille') }}
            </th>
          </tr>
          <tr
            v-for="ligne in g.unites"
            :key="ligne.id"
          >
            <th
              scope="row"
              class="ligne"
            >
              <IdLink
                :id="ligne.id"
                :titre="ligne.titre"
              />
            </th>
            <td
              v-for="x in cellules(ligne)"
              :key="x.colonne.id"
              class="cellule"
              :class="{
                diagonale: x.diagonale,
                'non-tenue': x.c.fleche?.nonTenue,
                choisie: selection?.ligne === ligne.id && selection?.colonne === x.colonne.id,
              }"
            >
              <span
                v-if="x.diagonale"
                class="visuel-cache"
              >{{ t('adherences.diagonale') }}</span>
              <button
                v-else
                type="button"
                class="case"
                :aria-label="t('adherences.cellule', { ligne: ligne.id, colonne: x.colonne.id, contenu: contenu(x.c) })"
                :aria-pressed="selection?.ligne === ligne.id && selection?.colonne === x.colonne.id"
                @click="emit('choisir', ligne, x.colonne)"
              >
                <span
                  v-if="x.c.fleche"
                  class="fleche"
                  :class="x.c.fleche.criticite === 'bloquante' ? 'pleine' : 'pointillee'"
                  aria-hidden="true"
                >{{ t('adherences.fleche') }}</span>
                <span
                  v-if="x.c.adherence"
                  class="point"
                  :class="`s-${x.c.adherence.symbole}`"
                  aria-hidden="true"
                >{{ x.c.adherence.symbole === 'proposee' || x.c.adherence.symbole === 'a_requalifier' ? x.c.adherence.score : '' }}</span>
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
.defilement { overflow-x: auto; }
table { border-collapse: collapse; min-width: 100%; }
th, td { padding: 0.25rem 0.3rem; border-bottom: 1px solid var(--bordure); text-align: center; }
thead th { font-size: 0.75rem; color: var(--texte-secondaire); font-weight: 600; vertical-align: bottom; }
thead th:first-child { text-align: left; text-transform: uppercase; letter-spacing: 0.06em; }
.colonne { height: 7rem; padding: 0.25rem 0.15rem; }
.vertical { writing-mode: vertical-rl; transform: rotate(180deg); white-space: nowrap; }
.groupe th { background: var(--surface-douce); font-weight: 600; text-align: left; padding: 0.4rem 0.6rem; }
.ligne { text-align: left; font-weight: 400; white-space: nowrap; padding-right: 0.8rem; }
.cellule { min-width: 2.2rem; }
.cellule.diagonale { background: repeating-linear-gradient(135deg, var(--surface-douce) 0 4px, var(--surface) 4px 8px); }
.cellule.non-tenue { background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
.cellule.choisie { outline: 2px solid var(--couleur-accent); outline-offset: -2px; }
.case { display: inline-flex; align-items: center; justify-content: center; gap: 0.15rem; min-width: 1.8rem; min-height: 1.8rem; border: 0; background: transparent; cursor: pointer; border-radius: var(--rayon-petit); padding: 0; color: var(--texte); }
.case:hover, .case:focus-visible { background: var(--surface-douce); }
.fleche { font-size: 1rem; line-height: 1; }
.fleche.pleine { font-weight: 800; color: var(--couleur-accent); }
.fleche.pointillee { font-weight: 400; color: var(--texte-secondaire); opacity: 0.75; }
.point { display: inline-flex; align-items: center; justify-content: center; width: 1.35rem; height: 1.35rem; border-radius: 50%; font-size: 0.7rem; font-weight: 700; border: 2px solid transparent; box-sizing: border-box; }
.s-proposee { background: var(--statut-brouillon); color: var(--couleur-sur-statut); }
.s-a_requalifier { background: var(--statut-brouillon); color: var(--couleur-sur-statut); border-color: var(--statut-attente); }
.s-conflit_ouvert { background: var(--statut-ecart); }
.s-conflit { background: color-mix(in srgb, var(--statut-ecart) 35%, var(--surface)); border-color: var(--statut-ecart); }
.s-doublon { background: var(--statut-derogation); }
.s-voisinage { background: transparent; border-color: var(--statut-brouillon); }
.s-dependance { background: var(--couleur-accent); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
