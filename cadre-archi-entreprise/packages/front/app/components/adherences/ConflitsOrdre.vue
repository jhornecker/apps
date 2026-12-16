<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { OrdreConstructionApi } from '~/utils/adherences'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * MAQUETTE SEULEMENT (écran pas encore validé) : synthèse et liste « À trancher » de la vue ordre de construction. Le serveur dit tout (boucles, dates en conflit
 * et leur écart en trimestres, liens tenus, point bloquant) : ce composant n'additionne ni ne compare rien, il écrit les nombres reçus.
 * Un conflit de date est un signal, jamais un blocage.
 */
const props = defineProps<{ ordre: OrdreConstructionApi; titres: ReadonlyMap<string, string>; demarrages: ReadonlyMap<string, string | null>; partie: 'synthese' | 'a_trancher' }>()
const { t } = useI18n()

const trimestre = (id: string): string => {
  const d = props.demarrages.get(id) ?? null
  return d === null ? t('ordre.arbre.non_place') : t('budget.grille.trimestre', { n: partiesTrimestre(d).trimestre, annee: partiesTrimestre(d).annee })
}
const colonnes = computed<Colonne[]>(() => [
  { cle: 'type', libelle: t('ordre.conflits.colonne.type'), tri: false, filtre: false },
  { cle: 'amont', libelle: t('ordre.conflits.colonne.amont'), tri: false, filtre: false },
  { cle: 'aval', libelle: t('ordre.conflits.colonne.aval'), tri: false, filtre: false },
  { cle: 'constat', libelle: t('ordre.conflits.colonne.constat'), tri: false, filtre: false },
])
type LigneConflit = { cle: string; type: 'boucle' | 'date'; amont: string; aval: string; ecart: number | null }
const lignes = computed<LigneConflit[]>(() => [
  ...props.ordre.bloques.flatMap((b, k) =>
    b.initiatives.flatMap((i) => i.attend.filter((a) => b.initiatives.some((m) => m.id === a)).map((a) => ({ cle: `b${k}-${a}-${i.id}`, type: 'boucle' as const, amont: a, aval: i.id, ecart: null }))),
  ),
  ...props.ordre.conflits.map((c) => ({ cle: `d-${c.amont}-${c.aval}`, type: 'date' as const, amont: c.amont, aval: c.aval, ecart: c.ecart })),
])
const nbBoucles = computed(() => props.ordre.bloques.length)
const nbConflits = computed(() => props.ordre.conflits.length)
const nbATrancher = computed(() => nbBoucles.value + nbConflits.value)
const sans = computed(() => nbATrancher.value === 0)
</script>

<template>
  <section
    class="conflits"
    :data-test="partie === 'synthese' ? 'ordre-synthese' : 'ordre-conflits'"
  >
    <ul
      v-if="partie === 'synthese'"
      class="synthese"
      :aria-label="t('ordre.conflits.synthese')"
    >
      <li
        v-if="nbBoucles > 0"
        class="puce rouge"
        data-test="ordre-puce-boucles"
      >
        {{ t('ordre.conflits.boucles', nbBoucles) }}
      </li>
      <li
        v-if="nbConflits > 0"
        class="puce rouge"
        data-test="ordre-puce-dates"
      >
        {{ t('ordre.conflits.dates', nbConflits) }}
      </li>
      <li
        v-if="ordre.pointBloquant"
        class="puce ambre"
        data-test="ordre-puce-bloquant"
      >
        {{ t('ordre.conflits.bloquant', { id: ordre.pointBloquant.initiative, n: ordre.pointBloquant.touchees }) }}
      </li>
      <li class="puce">
        {{ t('ordre.conflits.tenus', ordre.liensTenus) }}
      </li>
    </ul>
    <p
      v-if="partie === 'a_trancher' && sans"
      class="rien"
      data-test="ordre-aucun-conflit"
    >
      {{ t('ordre.conflits.aucun') }}
    </p>
    <div
      v-else-if="partie === 'a_trancher'"
      class="a-trancher"
    >
      <h3>{{ t('ordre.conflits.titre', nbATrancher) }}</h3>
      <Tableau
        :colonnes="colonnes"
        :lignes="lignes"
        cle-ligne="cle"
        dense
      >
        <template #cell-type="{ ligne }">
          <span class="type">{{ t(`ordre.conflits.type.${(ligne as LigneConflit).type}`) }}</span>
        </template>
        <template #cell-amont="{ ligne }">
          <IdLink
            :id="(ligne as LigneConflit).amont"
            :titre="titres.get((ligne as LigneConflit).amont)"
          />
          <span
            v-if="(ligne as LigneConflit).type === 'date'"
            class="quand"
          > · {{ trimestre((ligne as LigneConflit).amont) }}</span>
        </template>
        <template #cell-aval="{ ligne }">
          <IdLink
            :id="(ligne as LigneConflit).aval"
            :titre="titres.get((ligne as LigneConflit).aval)"
          />
          <span
            v-if="(ligne as LigneConflit).type === 'date'"
            class="quand"
          > · {{ trimestre((ligne as LigneConflit).aval) }}</span>
        </template>
        <template #cell-constat="{ ligne }">
          <span
            v-if="(ligne as LigneConflit).ecart !== null"
            class="ecart"
          >{{ t('ordre.conflits.ecart', (ligne as LigneConflit).ecart ?? 0) }}</span>
          <span v-else>{{ t('ordre.conflits.boucle_constat') }}</span>
        </template>
      </Tableau>
    </div>
  </section>
</template>

<style scoped>
.conflits { display: grid; gap: 0.75rem; min-width: 0; }
@media (max-width: 56.25rem) { .conflits { grid-template-columns: minmax(0, 1fr); } }
.synthese { display: flex; flex-wrap: wrap; gap: 0.5rem; list-style: none; margin: 0; padding: 0; }
.puce { padding: 0.3rem 0.7rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface-douce); font-size: 0.85rem; }
.puce.rouge { border-color: var(--statut-ecart); background: color-mix(in srgb, var(--statut-ecart) 10%, var(--surface)); color: var(--texte-ecart); font-weight: 600; }
.puce.ambre { border-color: var(--statut-attente); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); font-weight: 600; }
.a-trancher { display: grid; gap: 0.5rem; min-width: 0; }
@media (max-width: 56.25rem) { .a-trancher { grid-template-columns: minmax(0, 1fr); } }
.a-trancher h3 { margin: 0; font-size: 0.95rem; }
.rien { margin: 0; color: var(--texte-secondaire); font-size: 0.9rem; }
.type, .ecart { color: var(--texte-ecart); font-weight: 700; }
.quand { color: var(--texte-secondaire); }
</style>
