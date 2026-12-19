<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import CoutValeurSvg from '~/components/budget/campagne/CoutValeurSvg.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import FiltresTagsInitiatives from '~/components/socle/FiltresTagsInitiatives.vue'
import { useFiltresInitiatives } from '~/composables/useFiltresInitiatives'
import { useParametrage } from '~/composables/useParametrage'
import { lienFiche } from '~/utils/ids'
import { marqueCv, traceCv, type CoutValeurApi, type PointCoutValeurApi } from '~/utils/cout-valeur'

/**
 * Vue « Coût × valeur » de la page Initiatives : le nuage de l'Arbitrage (`CoutValeurSvg`, même fiche au clic) et des cartes d'indicateurs à côté.
 * SIMULÉ en maquette : la source est la lecture coût × valeur de la campagne annuelle de l'exercice par défaut ; le coût total de chaque initiative, indépendant
 * de toute campagne, reste à servir. Le quadrant, les seuils et la médiane viennent du serveur : ici on liste et on compte, aucune règle.
 */
const { t, n } = useI18n()
const { formaterMontantK } = useFormatBudget()
const { charger: chargerParametrage, libelle } = useParametrage()
const api = useApiBudget()
const brut = ref<CoutValeurApi | null>(null)
const { idsVisibles, charger: chargerTags } = useFiltresInitiatives()
const erreur = ref(false)
const ouverte = ref(false)

onMounted(async () => {
  try {
    void chargerParametrage()
    void chargerTags()
    const { campagneParDefaut } = await api.listerExercices()
    if (campagneParDefaut === null) { brut.value = null; return }
    const annuelle = (await api.lireSynthesesCampagnes({ exercice: campagneParDefaut })).campagnes.find((c) => c.nature === 'annuelle')
    brut.value = annuelle === undefined ? null : await api.lireCoutValeurCampagne({ campagne: annuelle.campagne, portefeuille: null })
  } catch {
    erreur.value = true
  }
})

/** Mêmes filtres de tags que la liste : on retire du nuage et des cartes les initiatives écartées par le filtre (les quadrants restent ceux du serveur). */
const garde = (id: string): boolean => idsVisibles.value === undefined || idsVisibles.value.has(id)
const donnees = computed<CoutValeurApi | null>(() => (brut.value === null ? null : { ...brut.value, points: brut.value.points.filter((p) => garde(p.initiative)), nonPlacees: brut.value.nonPlacees.filter((p) => garde(p.initiative)) }))
const points = computed<readonly PointCoutValeurApi[]>(() => donnees.value?.points ?? [])
const ecartees = computed(() => donnees.value?.nonPlacees ?? [])
const sansChiffrage = computed(() => ecartees.value.filter((p) => p.cout <= 0))
const sansNote = computed(() => ecartees.value.filter((p) => p.cout > 0))
const parQuadrant = (q: PointCoutValeurApi['quadrant']): PointCoutValeurApi[] => points.value.filter((p) => p.quadrant === q)
const quickWins = computed(() => parQuadrant('quick_wins'))
const aQuestionner = computed(() => parQuadrant('a_questionner'))
const coutTotal = computed(() => points.value.reduce((s, p) => s + p.cout, 0))
const valeurMoyenne = computed(() => (points.value.length === 0 ? 0 : points.value.reduce((s, p) => s + p.valeur, 0) / points.value.length))
const dedans = computed(() => points.value.filter((p) => p.dedans).length)
const legende = computed(() => (donnees.value?.portefeuilles ?? []).map((p) => ({ code: p, trace: traceCv('rond', 9, 9, 6), teinte: marqueCv(donnees.value?.ordrePortefeuilles ?? [], p).teinte })))
const rond = traceCv('rond', 9, 9, 6)
const ouvrir = (id: string): void => { void navigateTo(lienFiche(id)) }
</script>

<template>
  <p
    v-if="erreur"
    class="discret"
    role="alert"
  >
    {{ t('initiatives_cv.erreur') }}
  </p>
  <p
    v-else-if="donnees === null"
    class="discret"
  >
    {{ t('initiatives_cv.chargement') }}
  </p>
  <div
    v-else
    class="page"
    data-testid="graphe-initiatives"
  >
    <Carte class="filtres">
      <FiltresTagsInitiatives />
    </Carte>
    <div class="grille">
      <Carte class="graphe">
        <h2>{{ t('initiatives_cv.titre') }}</h2>
        <p class="discret">
          {{ t('initiatives_cv.aide') }}
        </p>
        <p
          v-if="points.length === 0"
          class="discret"
        >
          {{ t('initiatives_cv.aucune') }}
        </p>
        <CoutValeurSvg
          v-else
          :donnees="donnees"
          :libelle="libelle"
          @ouvrir="ouvrir"
        />
        <div
          v-if="points.length > 0"
          class="legende"
        >
          <span
            v-for="l in legende"
            :key="l.code"
          ><svg
            viewBox="0 0 18 18"
            class="marque"
          ><path
            :d="l.trace"
            :class="`teinte-${l.teinte}`"
          /></svg>{{ libelle(l.code) }}</span>
          <span><svg
            viewBox="0 0 18 18"
            class="marque"
          ><path
            :d="rond"
            class="neutre plein"
          /></svg>{{ t('valeur.cout_valeur.plein_annuelle') }}{{ t('valeur.cout_valeur.separateur_legende') }}<svg
            viewBox="0 0 18 18"
            class="marque"
          ><path
            :d="rond"
            class="neutre creux"
          /></svg>{{ t('valeur.cout_valeur.creux_annuelle') }}</span>
        </div>
        <p class="simule discret">
          {{ t('initiatives_cv.simule') }}
        </p>
      </Carte>
      <div class="cote">
        <Carte
          v-for="c in [{ cle: 'quick_wins', liste: quickWins }, { cle: 'a_questionner', liste: aQuestionner }]"
          :key="c.cle"
          class="indicateur"
        >
          <h3>{{ t(`initiatives_cv.${c.cle}.titre`) }} <span class="nombre">{{ c.liste.length }}</span></h3>
          <p class="discret">
            {{ t(`initiatives_cv.${c.cle}.aide`) }}
          </p>
          <p
            v-if="c.liste.length === 0"
            class="discret"
          >
            {{ t(`initiatives_cv.${c.cle}.aucune`) }}
          </p>
          <ul v-else>
            <li
              v-for="p in c.liste"
              :key="p.initiative"
            >
              <button
                type="button"
                class="lien"
                @click="ouvrir(p.initiative)"
              >
                <code>{{ p.initiative }}</code> {{ p.titre }}
              </button>
              <span class="chiffres">{{ t('initiatives_cv.ligne', { cout: formaterMontantK(p.cout), valeur: n(p.valeur, 'dixieme') }) }}</span>
            </li>
          </ul>
        </Carte>
        <Carte class="indicateur">
          <h3>{{ t('initiatives_cv.ensemble.titre') }}</h3>
          <p class="discret">
            {{ t('initiatives_cv.ensemble.aide', { n: points.length }) }}
          </p>
          <ul>
            <li><span>{{ t('initiatives_cv.ensemble.cout_total') }}</span><span class="chiffres">{{ formaterMontantK(coutTotal) }}</span></li>
            <li><span>{{ t('initiatives_cv.ensemble.valeur_moyenne') }}</span><span class="chiffres">{{ t('initiatives_cv.ensemble.sur_cinq', { valeur: n(valeurMoyenne, 'dixieme') }) }}</span></li>
            <li><span>{{ t('initiatives_cv.ensemble.dedans') }}</span><span class="chiffres">{{ t('initiatives_cv.ensemble.sur', { n: dedans, total: points.length }) }}</span></li>
          </ul>
        </Carte>
        <Carte class="indicateur ecartees">
          <h3>{{ t('initiatives_cv.ecartees.titre') }} <span class="nombre">{{ ecartees.length }}</span></h3>
          <p class="discret">
            {{ t('initiatives_cv.ecartees.aide', { placees: points.length, total: points.length + ecartees.length }) }}
          </p>
          <p
            v-if="ecartees.length === 0"
            class="discret"
          >
            {{ t('initiatives_cv.ecartees.aucune') }}
          </p>
          <template v-else>
            <ul>
              <li><span>{{ t('initiatives_cv.ecartees.sans_chiffrage') }}</span><span class="chiffres">{{ sansChiffrage.length }}</span></li>
              <li><span>{{ t('initiatives_cv.ecartees.sans_note') }}</span><span class="chiffres">{{ sansNote.length }}</span></li>
            </ul>
            <button
              type="button"
              class="lien"
              :aria-expanded="ouverte"
              @click="ouverte = !ouverte"
            >
              {{ ouverte ? t('initiatives_cv.ecartees.masquer') : t('initiatives_cv.ecartees.voir', { n: ecartees.length }) }}
            </button>
            <ul v-if="ouverte">
              <li
                v-for="p in ecartees"
                :key="p.initiative"
              >
                <button
                  type="button"
                  class="lien"
                  @click="ouvrir(p.initiative)"
                >
                  <code>{{ p.initiative }}</code> {{ p.titre }}
                </button>
              </li>
            </ul>
          </template>
        </Carte>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page { display: grid; gap: 1rem; }
.grille { display: grid; grid-template-columns: minmax(0, 1fr) 20rem; gap: 1rem; align-items: start; }
@media (max-width: 56.25rem) { .grille { grid-template-columns: minmax(0, 1fr); } }
.cote { display: grid; gap: 1rem; }
h2, h3 { margin: 0 0 0.3rem; }
h3 { display: flex; justify-content: space-between; align-items: baseline; font-size: 1rem; }
.nombre { font-size: 1.5rem; font-weight: 700; }
ul { list-style: none; margin: 0; padding: 0; }
li { display: flex; justify-content: space-between; gap: 0.5rem; padding: 0.35rem 0; border-top: 1px solid var(--bordure); font-size: 0.85rem; }
.chiffres { color: var(--texte-secondaire); white-space: nowrap; }
.lien { font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); cursor: pointer; text-align: left; }
.lien:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.ecartees { border-left: 4px solid var(--couleur-accent); }
.legende { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 1.2rem; color: var(--texte-secondaire); font-size: 0.82rem; margin-top: 0.5rem; }
.legende > span { display: inline-flex; align-items: center; gap: 0.35rem; }
.marque { width: 18px; height: 18px; }
.marque path { stroke-width: 2; }
.teinte-0 { --cv: var(--portefeuille-0); } .teinte-1 { --cv: var(--portefeuille-1); } .teinte-2 { --cv: var(--portefeuille-2); } .teinte-3 { --cv: var(--portefeuille-3); }
.teinte-4 { --cv: var(--portefeuille-4); } .teinte-5 { --cv: var(--portefeuille-5); } .teinte-6 { --cv: var(--portefeuille-6); }
.marque path[class*='teinte-'] { stroke: var(--cv); fill: var(--cv); }
.neutre { stroke: var(--texte-secondaire); }
.neutre.plein { fill: var(--texte-secondaire); }
.neutre.creux { fill: var(--surface); }
.simule { font-size: 0.8rem; margin-top: 0.75rem; }
</style>
