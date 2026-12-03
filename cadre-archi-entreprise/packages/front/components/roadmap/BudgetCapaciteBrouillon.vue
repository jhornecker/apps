<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauBudget from '~/components/budget/roadmap/BandeauBudget.vue'
import VueCapacitaireTrimestre from '~/components/capacite/VueCapacitaireTrimestre.vue'
import Carte from '~/components/socle/Carte.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import { lignesEcartBudget, nombreSigne, type BudgetCapaciteBrouillonApi } from '~/utils/budget-brouillon'

/**
 * Budget et capacité de la roadmap en brouillon (UX-E03-F05) : le bandeau budget et la vue capacitaire de la roadmap, recalculés par le
 * serveur sur les placements du brouillon à chaque geste, avec les écarts avec la roadmap en vigueur. Aide à la décision seulement : aucun
 * verdict n'est appliqué, l'arbitrage reste de déplacer, allonger ou annuler dans la roadmap ci-dessus. Rien n'est écrit.
 */
const props = defineProps<{
  etat: 'chargement' | 'erreur' | 'pret'
  donnees: BudgetCapaciteBrouillonApi | undefined
  libelleTrimestre: (t: string) => string
  libellePortefeuille: (code: string) => string
}>()
const emit = defineEmits<{ reessayer: [] }>()
const { t } = useI18n()

const d = computed(() => (props.donnees === undefined || props.donnees === null ? null : props.donnees))
const devise = computed(() => d.value?.budget.brouillon.devise ?? 'EUR')
const lignes = computed(() => (d.value === null ? [] : lignesEcartBudget(d.value, devise.value)))
const ecartsCapacite = computed(() => (d.value?.capacite?.ecarts.portefeuilles ?? []).filter((e) => e.trimestresAuDessus !== 0 || e.verdictChange))
const auDessus = (portefeuille: string): number => d.value?.capacite?.brouillon.portefeuilles.find((p) => p.portefeuille === portefeuille)?.trimestresAuDessus ?? 0
</script>

<template>
  <Carte :titre="t('brouillon.budget.titre')">
    <p class="aide">
      {{ t('brouillon.budget.aide') }}
    </p>
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      :titre="t('brouillon.budget.erreur_titre')"
      :texte="t('brouillon.budget.erreur_texte')"
      @reessayer="emit('reessayer')"
    />
    <p
      v-else-if="d === null"
      class="aide"
    >
      {{ t('brouillon.budget.vide') }}
    </p>
    <div
      v-else
      class="contenu"
      data-testid="budget-brouillon"
    >
      <BandeauBudget :budget="d.budget.brouillon" />
      <section :aria-label="t('brouillon.budget.ecarts_titre')">
        <h3>{{ t('brouillon.budget.ecarts_titre') }}</h3>
        <p
          v-if="lignes.length === 0"
          class="aide"
          data-testid="budget-aucun-ecart"
        >
          {{ t('brouillon.budget.aucun_ecart') }}
        </p>
        <ul
          v-else
          class="ecarts"
        >
          <li
            v-for="l in lignes"
            :key="l.cle"
            :class="{ depasse: l.depasse }"
            :data-ecart="l.cle"
          >
            {{ t(l.avecEnveloppe ? (l.depasse ? 'brouillon.budget.ligne_depasse' : 'brouillon.budget.ligne_dans') : 'brouillon.budget.ligne_montant', { ligne: t(`brouillon.budget.${l.ligne}`), portefeuille: libellePortefeuille(l.portefeuille), valeur: l.valeur, variation: l.variation }) }}
          </li>
        </ul>
      </section>

      <template v-if="d.capacite !== null">
        <section :aria-label="t('brouillon.budget.capacite_titre')">
          <h3>{{ t('brouillon.budget.capacite_titre') }}</h3>
          <p
            v-if="ecartsCapacite.length === 0"
            class="aide"
            data-testid="capacite-aucun-ecart"
          >
            {{ t('brouillon.budget.capacite_aucun_ecart') }}
          </p>
          <ul
            v-else
            class="ecarts"
          >
            <li
              v-for="e in ecartsCapacite"
              :key="e.portefeuille"
              :data-ecart="`capacite-${e.portefeuille}`"
            >
              {{ t('brouillon.budget.capacite_ligne', { portefeuille: libellePortefeuille(e.portefeuille), n: auDessus(e.portefeuille), variation: nombreSigne(e.trimestresAuDessus) }, auDessus(e.portefeuille)) }}
              <template v-if="e.verdictChange">
                {{ t('brouillon.budget.verdict_change', { avant: t(`capacite.trimestre.verdict.${e.verdictVigueur}`), apres: t(`capacite.trimestre.verdict.${e.verdictBrouillon}`) }) }}
              </template>
            </li>
          </ul>
        </section>
        <VueCapacitaireTrimestre
          etat="pret"
          :vue="d.capacite.brouillon"
          :libelle-trimestre="libelleTrimestre"
          :libelle-portefeuille="libellePortefeuille"
        />
      </template>
    </div>
  </Carte>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); }
.contenu { display: grid; gap: 1rem; }
h3 { margin: 0 0 0.4rem; font-size: 0.95rem; }
.ecarts { list-style: none; padding: 0; margin: 0; display: grid; gap: 0.3rem; }
.depasse { color: var(--rouge-texte, var(--texte)); }
</style>
