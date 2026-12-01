<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonProposerArbitrage from '~/components/fiches/BoutonProposerArbitrage.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { classeTon, texteInsight, type InsightApi } from '~/utils/planification'
import { teintePortefeuille, type CorrespondanceApi, type VueRoadmapApi } from '~/utils/roadmap'

/**
 * Sous le plan de métro (L4-E09-F02) : la liste des correspondances (fournit, attend, nature, écart) avec « Proposer un arbitrage »
 * (L4-E07-F02, brouillon de décision, jamais soumis par la machine) et la matrice des flux entre portefeuilles (qui attend qui).
 * Les écarts, marges et comptes viennent du serveur ; aucune règle ici.
 */
const props = defineProps<{ vue: VueRoadmapApi; libellePortefeuille: (code: string) => string; libelleTrimestre: (t: string) => string; phraseCentre: InsightApi | null }>()
const { t } = useI18n()

const codes = computed(() => props.vue.bandes.map((b) => b.portefeuille))
const teinte = (code: string): number => teintePortefeuille(codes.value, code)
const nature = (c: CorrespondanceApi): string => t('roadmap.correspondances.nature_valeur', { nature: t(`lots.nature.${c.nature}`), criticite: t(`lots.criticite.${c.criticite}`) })
const ecart = (c: CorrespondanceApi): string => {
  if (c.etat === 'classee') return t('roadmap.correspondances.classee')
  if (c.etat === 'tenue') return c.margeMois === null ? t('roadmap.correspondances.inconnu') : t('roadmap.correspondances.tenue', { mois: c.margeMois })
  if (c.etat === 'a_surveiller' || c.ecartMois === null) return t('roadmap.correspondances.a_surveiller')
  return t('roadmap.correspondances.non_tenue', { mois: c.ecartMois })
}
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'fournit', libelle: t('roadmap.correspondances.fournit'), tri: false, filtre: false },
  { cle: 'attend', libelle: t('roadmap.correspondances.attend'), tri: false, filtre: false },
  { cle: 'nature', libelle: t('roadmap.correspondances.nature'), tri: false, filtre: false },
  { cle: 'ecart', libelle: t('roadmap.correspondances.ecart'), tri: false, filtre: false },
  { cle: 'action', libelle: t('roadmap.correspondances.action'), tri: false, filtre: false },
])
const lignes = computed(() => props.vue.correspondances.map((c) => ({ ...c, nature: nature(c), ecart: ecart(c), action: '' })))
const brut = (l: Record<string, unknown>): CorrespondanceApi => l as unknown as CorrespondanceApi

const cellule = (fournit: string, attend: string) => props.vue.flux.cellules.find((c) => c.fournit === fournit && c.attend === attend)
const texteCellule = (fournit: string, attend: string): string => {
  if (fournit === attend) return t('roadmap.flux.diagonale')
  const c = cellule(fournit, attend)
  if (c === undefined) return t('roadmap.flux.zero')
  if (c.nonTenues > 0) return t('roadmap.flux.cellule_non_tenue', { n: c.n })
  if (c.tenues === c.n) return t('roadmap.flux.cellule_tenue', { n: c.n })
  return t('roadmap.flux.cellule_autre', { n: c.n })
}
const tonCellule = (fournit: string, attend: string): string => {
  const c = fournit === attend ? undefined : cellule(fournit, attend)
  if (c === undefined) return ''
  if (c.nonTenues > 0) return 'rouge'
  if (c.tenues === c.n) return 'vert'
  return ''
}
const phrase = computed(() => props.phraseCentre === null ? '' : texteInsight(props.phraseCentre, { t: (cle, params, plural) => (plural === undefined ? t(cle, params ?? {}) : t(cle, params ?? {}, plural)), trimestre: props.libelleTrimestre, portefeuille: props.libellePortefeuille }))
</script>

<template>
  <div class="dessous">
    <section
      class="carte correspondances"
      :aria-label="t('roadmap.correspondances.aria_tableau')"
    >
      <h2>{{ t('roadmap.correspondances.titre') }}</h2>
      <p
        v-if="lignes.length === 0"
        class="vide"
      >
        {{ t('roadmap.correspondances.vide') }}
      </p>
      <Tableau
        v-else
        :colonnes="colonnes"
        :lignes="lignes"
        cle-ligne="cle"
      >
        <template #cell-fournit="{ ligne }">
          <span class="initiative">
            <span
              class="point"
              :class="`portefeuille--${teinte(brut(ligne).fournitPortefeuille)}`"
              aria-hidden="true"
            />
            <IdLink
              :id="brut(ligne).fournit"
              :titre="brut(ligne).fournitTitre"
            />
          </span>
        </template>
        <template #cell-attend="{ ligne }">
          <span class="initiative">
            <span
              class="point"
              :class="`portefeuille--${teinte(brut(ligne).attendPortefeuille)}`"
              aria-hidden="true"
            />
            <IdLink
              :id="brut(ligne).attend"
              :titre="brut(ligne).attendTitre"
            />
          </span>
        </template>
        <template #cell-nature="{ ligne }">
          {{ ligne['nature'] }}
        </template>
        <template #cell-ecart="{ ligne }">
          <strong
            class="ecart"
            :class="brut(ligne).etat"
          >{{ ligne['ecart'] }}</strong>
        </template>
        <template #cell-action="{ ligne }">
          <BoutonProposerArbitrage
            v-if="brut(ligne).etat === 'non_tenue'"
            nature="dependance_non_tenue"
            :initiatives="[brut(ligne).attend, brut(ligne).fournit]"
            :ecart-jours="brut(ligne).ecartJours"
            :portefeuille="brut(ligne).attendPortefeuille"
          />
        </template>
      </Tableau>
    </section>
    <section
      class="carte flux"
      :aria-label="t('roadmap.flux.titre')"
    >
      <h2>{{ t('roadmap.flux.titre') }}</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">
              {{ t('roadmap.flux.entete') }}
            </th>
            <th
              v-for="p in vue.flux.portefeuilles"
              :key="p"
              scope="col"
            >
              {{ libellePortefeuille(p) }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="f in vue.flux.portefeuilles"
            :key="f"
          >
            <th scope="row">
              {{ libellePortefeuille(f) }}
            </th>
            <td
              v-for="a in vue.flux.portefeuilles"
              :key="a"
              :class="tonCellule(f, a)"
            >
              {{ texteCellule(f, a) }}
            </td>
          </tr>
        </tbody>
      </table>
      <p
        v-if="phrase"
        class="centre"
        :class="classeTon('neutre')"
        :data-insight="'flux_centre'"
      >
        {{ phrase }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.dessous { display: grid; grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); gap: 1rem; align-items: start; }
@media (max-width: 62rem) { .dessous { grid-template-columns: minmax(0, 1fr); } }
.carte { padding: 1rem 1.1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); box-shadow: var(--ombre); overflow-x: auto; }
h2 { margin: 0 0 0.7rem; font-size: 1rem; }
.vide { margin: 0; color: var(--texte-secondaire); }
.initiative { display: inline-flex; align-items: center; gap: 0.45rem; }
.point { --p: var(--portefeuille-0); flex: none; width: 0.65rem; height: 0.65rem; border-radius: 50%; background: var(--p); }
.portefeuille--1 { --p: var(--portefeuille-1); }
.portefeuille--2 { --p: var(--portefeuille-2); }
.portefeuille--3 { --p: var(--portefeuille-3); }
.portefeuille--4 { --p: var(--portefeuille-4); }
.portefeuille--5 { --p: var(--portefeuille-5); }
.portefeuille--6 { --p: var(--portefeuille-6); }
.ecart.non_tenue { color: var(--statut-ecart); }
.ecart.tenue { color: var(--statut-conforme); }
.flux table { width: 100%; border-collapse: collapse; font-size: 0.875rem; }
.flux th, .flux td { padding: 0.4rem 0.6rem; text-align: center; border-bottom: 1px solid var(--bordure); }
.flux th { color: var(--texte-secondaire); font-weight: 500; }
.flux tbody th { text-align: left; }
.flux td.rouge { color: var(--statut-ecart); font-weight: 700; background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
.flux td.vert { color: var(--statut-conforme); font-weight: 700; background: color-mix(in srgb, var(--statut-conforme) 12%, var(--surface)); }
.centre { margin: 0.8rem 0 0; font-size: 0.875rem; }
</style>
