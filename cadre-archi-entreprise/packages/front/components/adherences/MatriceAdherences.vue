<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { cellule, celluleVide, groupes, niveauScore, type Cellule, type Filtres, type MatriceAdherencesApi, type Mode, type Unite } from '~/utils/adherences'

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
    if (c.fleche.conflitPriorite) morceaux.push(t('adherences.cellule_conflit_priorite'))
  }
  if (c.adherence) morceaux.push(t('adherences.cellule_adherence', { symbole: t(`adherences.symbole.${c.adherence.symbole}`), score: c.adherence.score }))
  return morceaux.length === 0 ? t('adherences.cellule_vide') : morceaux.join(', ')
}
/** Seules les adhérences proposées ou à requalifier portent un score : leur case est teintée selon son intensité. */
const niveauDe = (c: Cellule): number | undefined =>
  c.adherence && (c.adherence.symbole === 'proposee' || c.adherence.symbole === 'a_requalifier') ? niveauScore(c.adherence.score, props.matrice.seuil) : undefined
const priorite = (u: Unite): string | undefined => props.matrice.initiatives.find((i) => i.id === u.initiative)?.priorite
const annulee = (u: Unite): boolean => props.matrice.initiatives.find((i) => i.id === u.initiative)?.annulee === true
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
          <th scope="col" />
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
            <span class="vertical">{{ u.id }} · {{ u.titre }}</span>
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
          >
            <th
              v-if="rang === 0"
              :rowspan="g.unites.length"
              scope="rowgroup"
              class="portefeuille"
            >
              <span class="vertical">{{ g.portefeuille ?? t('adherences.sans_portefeuille') }}</span>
            </th>
            <th
              scope="row"
              class="ligne"
              :class="{ 'annulee-brouillon': annulee(ligne) }"
            >
              <span
                v-if="priorite(ligne)"
                class="priorite"
                :class="`prio-${priorite(ligne)}`"
              >{{ t(`adherences.priorite.${priorite(ligne)}`) }}</span>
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
                'conflit-priorite': x.c.fleche?.conflitPriorite && !x.c.fleche?.nonTenue,
                'conflit-souple': x.c.fleche?.conflitPriorite && x.c.fleche?.criticite === 'souhaitable' && !x.c.fleche?.nonTenue,
                [`niveau-${niveauDe(x.c) ?? 0}`]: niveauDe(x.c) !== undefined,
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
                >{{ t(x.c.fleche.criticite === 'bloquante' ? 'adherences.fleche' : 'adherences.fleche_souhaitable') }}</span>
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
.annulee-brouillon { opacity: 0.55; text-decoration: line-through; }
.defilement { overflow-x: auto; padding-bottom: 0.25rem; }
/* Cases détachées (espacement) : chaque croisement se lit seul ; le fond de ligne alterne pour suivre l'œil. */
table { border-collapse: separate; border-spacing: 3px; min-width: 100%; }
th, td { padding: 0; text-align: center; }
thead th { font-size: 0.75rem; color: var(--texte-secondaire); font-weight: 600; vertical-align: bottom; }
thead th:first-child { text-align: left; text-transform: uppercase; letter-spacing: 0.07em; padding: 0 0.6rem 0.4rem; }
.colonne { height: 6.5rem; }
.vertical { display: inline-block; writing-mode: vertical-rl; transform: rotate(180deg); white-space: nowrap; padding: 0.55rem 0.3rem; border-radius: var(--rayon-petit); background: var(--tableau-entete); color: var(--texte); }
.portefeuille { background: var(--tableau-entete); border-left: 4px solid var(--couleur-accent); border-radius: var(--rayon-petit); width: 2rem; vertical-align: middle; font-size: 0.75rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.07em; }
.priorite { display: inline-block; margin-right: 0.5rem; padding: 0 0.4rem; border-radius: 999px; font-size: 0.7rem; font-weight: 700; background: var(--surface-douce); border: 1px solid var(--bordure); }
.prio-p1 { background: #111; color: #fff; border-color: #111; }
.prio-p2 { background: #b80f0f; color: #fff; border-color: #b80f0f; }
.prio-p3 { background: #2a6fb0; color: #fff; border-color: #2a6fb0; }
.cellule.conflit-priorite { background: color-mix(in srgb, var(--statut-ecart) 10%, var(--surface)); border-color: color-mix(in srgb, var(--statut-ecart) 30%, var(--bordure)); }
.cellule.conflit-souple { background: color-mix(in srgb, var(--statut-ecart) 5%, var(--surface)); border-color: var(--bordure); }
.groupe th { background: var(--tableau-entete); color: var(--texte); font-size: 0.75rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; text-align: left; padding: 0.55rem 0.8rem; border-radius: var(--rayon-petit); border-left: 4px solid var(--couleur-accent); }
.ligne { text-align: left; font-weight: 400; white-space: nowrap; padding: 0.35rem 0.8rem; background: var(--tableau-zebre); border-radius: var(--rayon-petit); }
.cellule { min-width: 3rem; height: 3rem; background: var(--tableau-zebre); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); transition: background-color var(--duree-effet) ease, box-shadow var(--duree-effet) ease; }
.cellule.diagonale { border-color: transparent; background: repeating-linear-gradient(135deg, var(--bordure) 0 3px, var(--surface) 3px 8px); }
.cellule.non-tenue { background: color-mix(in srgb, var(--statut-ecart) 22%, var(--surface)); border-color: var(--statut-ecart); }
/* Score : trois intensités de la teinte d'accent (relatives au seuil, voir niveauScore) ; le nombre reste écrit, la couleur ne porte rien seule. */
.cellule.niveau-1 { background: color-mix(in srgb, var(--couleur-accent) 16%, var(--surface)); border-color: color-mix(in srgb, var(--couleur-accent) 30%, var(--bordure)); }
.cellule.niveau-2 { background: color-mix(in srgb, var(--couleur-accent) 42%, var(--surface)); border-color: color-mix(in srgb, var(--couleur-accent) 55%, var(--bordure)); }
.cellule.niveau-3 { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); }
.cellule.choisie { outline: 3px solid var(--couleur-accent); outline-offset: 2px; position: relative; z-index: 1; }
.case { display: inline-flex; align-items: center; justify-content: center; gap: 0.2rem; width: 100%; height: 100%; min-width: 2.6rem; min-height: 2.6rem; border: 0; background: transparent; cursor: pointer; border-radius: var(--rayon-petit); padding: 0; color: inherit; font-size: 0.95rem; font-weight: 700; }
.case:hover, .case:focus-visible { box-shadow: inset 0 0 0 2px var(--couleur-accent); }
.fleche { color: var(--couleur-accent); font-size: 1.05rem; line-height: 1; }
.fleche.pleine { font-weight: 800; color: var(--couleur-accent); }
.fleche.pointillee { font-weight: 400; color: var(--texte-secondaire); opacity: 0.8; }
.point { display: inline-flex; align-items: center; justify-content: center; width: 1.35rem; height: 1.35rem; border-radius: 50%; font-size: 0.7rem; font-weight: 700; border: 2px solid transparent; box-sizing: border-box; }
/* Dans une case teintée par son score, le nombre se lit directement sur le fond : plus de pastille grise autour. */
.s-proposee, .s-a_requalifier { width: auto; height: auto; min-width: 1.35rem; font-size: 1rem; background: transparent; color: inherit; }
.s-a_requalifier { border: 0; text-decoration: underline wavy var(--statut-attente); text-underline-offset: 3px; }
.s-conflit_ouvert { background: var(--statut-ecart); }
.s-conflit { background: color-mix(in srgb, var(--statut-ecart) 35%, var(--surface)); border-color: var(--statut-ecart); }
.s-doublon { background: var(--statut-derogation); }
.s-voisinage { background: transparent; border-color: var(--statut-brouillon); }
.s-dependance { background: var(--couleur-accent); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
