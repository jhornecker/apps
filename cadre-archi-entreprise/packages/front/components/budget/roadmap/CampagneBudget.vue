<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import BarresEmpilees, { type ColonneBarres, type SegmentBarre } from '~/components/socle/BarresEmpilees.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Indicateur from '~/components/socle/Indicateur.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { teintePortefeuille } from '~/utils/roadmap'
import type { ContributeurApi, RoadmapBudgetApi, TrimestreBudgetApi } from '~/utils/roadmap-campagne'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Roadmap de campagne, vue Budget (F09) : cinq indicateurs, barres empilées par trimestre (portefeuilles, reliquats hachurés, run induit), repère « budget ÷ 4 »,
 * tableau portefeuille × trimestre, « ce qui pèse déjà sur l'exercice suivant », capex / opex. Tout est calculé par le serveur : on met en forme.
 */
const props = defineProps<{ exercice: string; libelle: (code: string) => string; version: number }>()
const { t } = useI18n()
const api = useApi()
const f = useFormatBudget()
const donnees = ref<RoadmapBudgetApi | undefined>(undefined)
const echec = ref(false)
let numero = 0
const charger = async (): Promise<void> => {
  const mien = ++numero
  try {
    const lue = await api.lire<RoadmapBudgetApi>(`budget/exercices/${encodeURIComponent(props.exercice)}/roadmap-budget`)
    if (mien !== numero) return
    donnees.value = lue
    echec.value = false
  } catch {
    if (mien !== numero) return
    echec.value = true
  }
}
watch(() => [props.exercice, props.version], () => void charger(), { immediate: true })

const codes = computed(() => (donnees.value?.tableau ?? []).flatMap((l) => (l.portefeuille === null ? [] : [l.portefeuille])).filter((c, i, a) => a.indexOf(c) === i))
const nom = (code: string | null): string => (code === null ? t('budget.roadmap.sans_portefeuille') : props.libelle(code))
const libelleTrimestre = (q: string): string => t('budget.roadmap.trimestre_court', { n: partiesTrimestre(q).trimestre, an: partiesTrimestre(q).an })
const segments = (q: TrimestreBudgetApi): SegmentBarre[] => [
  ...q.portefeuilles.flatMap((p) => [
    { cle: `n-${p.portefeuille ?? '_'}`, libelle: nom(p.portefeuille), valeur: p.nouvelles, genre: 'teinte' as const, teinte: teintePortefeuille(codes.value, p.portefeuille ?? '') },
    { cle: `r-${p.portefeuille ?? '_'}`, libelle: t('budget.roadmap.reliquats_de', { portefeuille: nom(p.portefeuille) }), valeur: p.reliquats, genre: 'reliquat' as const },
  ]),
  { cle: 'run', libelle: t('budget.roadmap.run_induit'), valeur: q.runInduit, genre: 'run' as const },
]
const colonnes = computed<ColonneBarres[]>(() => (donnees.value?.trimestres ?? []).map((q, i, tout) => ({
  cle: q.trimestre, libelle: libelleTrimestre(q.trimestre), segments: segments(q), estompee: !q.dansExercice, separateurApres: q.dansExercice && tout[i + 1]?.dansExercice === false,
})))
const reperes = computed(() => (donnees.value?.repere == null ? [] : [{ cle: 'repere', libelle: t('budget.roadmap.repere'), valeur: donnees.value.repere, genre: 'repere' as const }]))
const trimestreDe = (cle: string): TrimestreBudgetApi | undefined => donnees.value?.trimestres.find((q) => q.trimestre === cle)
const contributeurs = (liste: readonly ContributeurApi[]): string[] => liste.map((c) => `${c.initiative} ${c.titre} : ${f.formaterMontantK(c.valeur)}${c.nature === null ? '' : ` (${t(`budget.run_nature.${c.nature}`)})`}`)

const ind = computed(() => donnees.value?.indicateurs)
const montant = (v: number | null): string => (v === null ? t('budget.roadmap.indefini') : f.formaterMontantK(v))
const colonnesTableau = computed<readonly Colonne[]>(() => [
  { cle: 'portefeuille', libelle: t('budget.param.portefeuille'), entete: true },
  ...[0, 1, 2, 3].map((i) => ({ cle: `q${String(i)}`, libelle: libelleTrimestre(donnees.value?.trimestres[i]?.trimestre ?? ''), aligne: 'droite' as const })),
  { cle: 'total', libelle: t('budget.roadmap.total'), aligne: 'droite' },
  { cle: 'enveloppe', libelle: t('budget.param.enveloppe'), aligne: 'droite' },
  { cle: 'ecart', libelle: t('budget.roadmap.ecart'), aligne: 'droite' },
])
const lignesTableau = computed(() => (donnees.value?.tableau ?? []).map((l) => ({
  cle: `${l.portefeuille ?? '_'}-${l.nature}`, portefeuille: `${nom(l.portefeuille)} · ${t(`budget.roadmap.nature.${l.nature}`)}`,
  q0: f.formaterK(l.parTrimestre[0] ?? 0), q1: f.formaterK(l.parTrimestre[1] ?? 0), q2: f.formaterK(l.parTrimestre[2] ?? 0), q3: f.formaterK(l.parTrimestre[3] ?? 0),
  total: f.formaterK(l.total), enveloppe: l.enveloppe === null ? '—' : f.formaterK(l.enveloppe), ecart: l.ecart === null ? '—' : f.formaterK(l.ecart),
})))
const colonnesSuivant = computed<readonly Colonne[]>(() => [
  { cle: 'initiative', libelle: t('budget.roadmap.suivant.initiative'), entete: true },
  { cle: 'nature', libelle: t('budget.roadmap.suivant.nature') },
  { cle: 'montant', libelle: t('budget.roadmap.suivant.montant'), aligne: 'droite' },
])
const lignesSuivant = computed(() => [
  ...(donnees.value?.suivant.engages ?? []).map((x) => ({ cle: `e-${x.initiative}`, id: x.initiative, titre: x.titre, nature: t(`budget.roadmap.suivant.${x.nature}`), montant: f.formaterMontantK(x.montant) })),
  ...(donnees.value?.suivant.runBasculant ?? []).map((x) => ({ cle: `r-${x.initiative}`, id: x.initiative, titre: x.titre, nature: t('budget.roadmap.suivant.run_basculant', { nature: t(`budget.run_nature.${x.nature}`) }), montant: t('budget.roadmap.suivant.par_an', { montant: f.formaterMontantK(x.montantAnnuel) }) })),
])
</script>

<template>
  <section
    class="vue-budget"
    data-testid="campagne-budget"
  >
    <Chargement v-if="donnees === undefined && !echec" />
    <Erreur
      v-else-if="donnees === undefined || ind === undefined"
      :texte="t('budget.roadmap.erreur_lecture')"
      @reessayer="charger"
    />
    <template v-else>
      <div
        class="indicateurs"
        data-testid="indicateurs-budget"
      >
        <Indicateur
          :libelle="t('budget.roadmap.indicateur.budget_projets')"
          :valeur="montant(ind.budgetProjets)"
        />
        <Indicateur
          :libelle="t('budget.roadmap.indicateur.projete')"
          :valeur="montant(ind.projete)"
        />
        <Indicateur
          :libelle="t('budget.roadmap.indicateur.ecart')"
          :valeur="montant(ind.ecart)"
          :couleur="ind.ecart !== null && ind.ecart < 0 ? 'ecart' : 'conforme'"
        />
        <Indicateur
          :libelle="t('budget.roadmap.indicateur.run_induit')"
          :valeur="montant(ind.runInduit)"
        />
        <Indicateur
          :libelle="t('budget.roadmap.indicateur.engage_suivant')"
          :valeur="montant(ind.engageSuivant)"
        />
      </div>
      <BarresEmpilees
        :colonnes="colonnes"
        :reperes="reperes"
        :titre="t('budget.roadmap.graphe_budget')"
        :formater="f.formaterMontantK"
        :libelle-separateur="t('budget.roadmap.exercice_suivant')"
      >
        <template #infobulle="{ colonne }">
          <template v-if="trimestreDe(colonne.cle)">
            <strong>{{ colonne.libelle }} · {{ f.formaterMontantK(trimestreDe(colonne.cle)?.total ?? 0) }}</strong>
            <ul class="detail">
              <li
                v-for="p in trimestreDe(colonne.cle)?.portefeuilles ?? []"
                :key="p.portefeuille ?? '_'"
              >
                {{ nom(p.portefeuille) }} : {{ f.formaterMontantK(p.nouvelles) }}<template v-if="p.reliquats > 0">
                  , {{ t('budget.roadmap.reliquats') }} {{ f.formaterMontantK(p.reliquats) }}
                </template>
              </li>
              <li>{{ t('budget.roadmap.run_induit') }} : {{ f.formaterMontantK(trimestreDe(colonne.cle)?.runInduit ?? 0) }}</li>
              <li
                v-for="c in contributeurs([...(trimestreDe(colonne.cle)?.portefeuilles.flatMap((p) => p.contributeurs) ?? []), ...(trimestreDe(colonne.cle)?.contributeursRun ?? [])])"
                :key="c"
                class="contributeur"
              >
                {{ c }}
              </li>
            </ul>
          </template>
        </template>
      </BarresEmpilees>
      <Tableau
        :colonnes="colonnesTableau"
        :lignes="lignesTableau"
        cle-ligne="cle"
        dense
      />
      <h3>{{ t('budget.roadmap.suivant.titre') }}</h3>
      <p
        v-if="lignesSuivant.length === 0"
        class="rien"
      >
        {{ t('budget.roadmap.suivant.rien') }}
      </p>
      <Tableau
        v-else
        :colonnes="colonnesSuivant"
        :lignes="lignesSuivant"
        cle-ligne="cle"
        dense
      >
        <template #cell-initiative="{ ligne }">
          <IdLink
            :id="String(ligne['id'])"
            :titre="String(ligne['titre'])"
          />
        </template>
      </Tableau>
      <dl
        class="capex"
        data-testid="capex-opex"
      >
        <div>
          <dt>{{ t('budget.roadmap.capex') }}</dt><dd>{{ f.formaterMontantK(donnees.capexOpex.capex) }}</dd>
        </div>
        <div>
          <dt>{{ t('budget.roadmap.opex') }}</dt><dd>{{ f.formaterMontantK(donnees.capexOpex.opex) }}</dd>
        </div>
      </dl>
    </template>
  </section>
</template>

<style scoped>
.vue-budget { display: grid; gap: 1rem; min-width: 0; }
.indicateurs { display: grid; grid-template-columns: repeat(auto-fit, minmax(10rem, 1fr)); gap: 0.75rem; }
.indicateurs :deep(.valeur) { font-size: 1.4rem; }
h3 { margin: 0.5rem 0 0; font-size: 1.05rem; }
.rien { margin: 0; color: var(--texte-secondaire); }
.detail { margin: 0.3rem 0 0; padding-left: 1rem; font-size: 0.8125rem; }
.contributeur { color: var(--texte-secondaire); }
.capex { display: flex; flex-wrap: wrap; gap: 0.5rem 2rem; margin: 0; }
.capex div { display: flex; gap: 0.5rem; }
.capex dt { color: var(--texte-secondaire); }
.capex dd { margin: 0; font-weight: 600; }
</style>
