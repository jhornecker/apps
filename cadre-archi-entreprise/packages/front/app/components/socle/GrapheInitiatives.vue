<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import CoutValeurSvg from '~/components/budget/campagne/CoutValeurSvg.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { useParametrage } from '~/composables/useParametrage'
import { lienFiche } from '~/utils/ids'
import type { CoutValeurApi, PointCoutValeurApi } from '~/utils/cout-valeur'

/**
 * Vue « Coût × valeur » de la page Initiatives : le nuage de l'Arbitrage (`CoutValeurSvg`, même fiche au clic) et des cartes d'indicateurs à côté.
 * SIMULÉ en maquette : la source est la lecture coût × valeur de la campagne par défaut de l'exercice ; le coût total de chaque initiative, indépendant
 * de toute campagne, reste à servir. Le quadrant, les seuils et la médiane viennent du serveur : ici on liste et on compte, aucune règle.
 */
const { t, n } = useI18n()
const { formaterK } = useFormatBudget()
const { charger: chargerParametrage, libelle } = useParametrage()
const api = useApiBudget()
const donnees = ref<CoutValeurApi | null>(null)
const erreur = ref(false)
const ouverte = ref(false)

onMounted(async () => {
  try {
    void chargerParametrage()
    const { campagneParDefaut } = await api.listerExercices()
    donnees.value = campagneParDefaut === null ? null : await api.lireCoutValeurCampagne({ campagne: campagneParDefaut, portefeuille: null })
  } catch {
    erreur.value = true
  }
})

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
    class="grille"
    data-testid="graphe-initiatives"
  >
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
            <span class="chiffres">{{ t('initiatives_cv.ligne', { cout: formaterK(p.cout), valeur: n(p.valeur, 'dixieme') }) }}</span>
          </li>
        </ul>
      </Carte>
      <Carte class="indicateur">
        <h3>{{ t('initiatives_cv.ensemble.titre') }}</h3>
        <p class="discret">
          {{ t('initiatives_cv.ensemble.aide', { n: points.length }) }}
        </p>
        <ul>
          <li><span>{{ t('initiatives_cv.ensemble.cout_total') }}</span><span class="chiffres">{{ formaterK(coutTotal) }}</span></li>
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
</template>

<style scoped>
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
.simule { font-size: 0.8rem; margin-top: 0.75rem; }
</style>
