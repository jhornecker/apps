<script setup lang="ts">
import ArbreLiens from '~/components/fiches/ArbreLiens.vue'
import CeQueToucheInitiative from '~/components/fiches/CeQueToucheInitiative.vue'
import FriseOuOnEnEst from '~/components/fiches/FriseOuOnEnEst.vue'
import CarteTags from '~/components/fiches/CarteTags.vue'
import CarteValeur from '~/components/fiches/CarteValeur.vue'
import DifferentielArbitrage from '~/components/fiches/DifferentielArbitrage.vue'
import AlertesRattachement from '~/components/fiches/AlertesRattachement.vue'
import EnfantsCapacite from '~/components/fiches/EnfantsCapacite.vue'
import ScoreCardInitiative from '~/components/fiches/ScoreCardInitiative.vue'
import SyntheseNotation from '~/components/notation/SyntheseNotation.vue'
import type { ParentCapacite } from '~/utils/capacites-ajout'
import { afficheEnArbre } from '~/utils/environnement'
import type { FicheVue } from '~/utils/fiches/types'
import { useI18n } from 'vue-i18n'

/**
 * Onglet Synthèse de la fiche générique (sorti de `pages/fiches/[id].vue`, audit UX-E10-L4 m7) : formulaire d'édition, cartes propres au
 * type (score, notation, alertes, arbitrage), corps, attributs, enfants d'une capacité, liens et citations. Configuration par type.
 */
defineProps<{ fiche: FicheVue; edition: boolean; budget: boolean; parentCapacite: ParentCapacite | undefined; enfantsVisibles: boolean }>()
const emit = defineEmits<{ change: []; ouvrir: [onglet: string]; annule: []; enregistre: [] }>()
const { t } = useI18n()
const formater = useFormatChamp()
</script>

<template>
  <div class="synthese">
    <FormulaireEdition
      v-if="edition"
      :fiche="fiche"
      @annule="emit('annule')"
      @enregistre="emit('enregistre')"
    />
    <FriseOuOnEnEst
      v-if="!edition && fiche.type === 'initiative'"
      :id="fiche.id"
    />
    <ScoreCardInitiative
      v-if="!edition && fiche.type === 'initiative'"
      :fiche="fiche"
      @ouvrir="emit('ouvrir', $event)"
    />
    <SyntheseNotation
      v-if="!edition && fiche.type === 'application'"
      :id="fiche.id"
      :version="fiche.empreinte"
      :criticite="typeof fiche.brut['criticite'] === 'string' ? fiche.brut['criticite'] : null"
      @noter="emit('ouvrir', `adequation-${$event}`)"
    />
    <AlertesRattachement
      v-if="!edition && fiche.type === 'initiative'"
      :id="fiche.id"
      :empreinte="fiche.empreinte ?? undefined"
    />
    <AlertesDecision
      v-if="!edition && fiche.type === 'decision'"
      :id="fiche.id"
      :empreinte="fiche.empreinte ?? undefined"
    />
    <BlocArbitrage
      v-if="!edition && fiche.type === 'decision' && fiche.brut['arbitrage']"
      :arbitrage="fiche.brut['arbitrage'] as never"
    />
    <DifferentielArbitrage
      v-if="!edition && fiche.type === 'decision' && budget && fiche.brut['arbitrageBudgetaire']"
      :arbitrage="fiche.brut['arbitrageBudgetaire'] as never"
    />
    <Carte
      v-if="!edition && fiche.corps"
      :titre="t('fiche.synthese.corps')"
    >
      <Markdown :source="fiche.corps" />
    </Carte>
    <div
      :class="fiche.type === 'initiative' ? 'deuxcol' : ''"
      class="bloc"
    >
      <Carte
        v-if="!edition && fiche.attributs.length > 0"
        :titre="t('fiche.synthese.attributs')"
      >
        <dl class="attributs">
          <template
            v-for="a in fiche.attributs"
            :key="a.cle"
          >
            <dt>{{ t(`fiche.champ.${a.cle}`) }}</dt>
            <dd>
              <TexteAvecIds
                v-if="a.format === 'texte'"
                :texte="formater(a)"
              />
              <template v-else>
                {{ formater(a) }}
              </template>
            </dd>
          </template>
        </dl>
      </Carte>
      <CarteValeur
        v-if="!edition && fiche.type === 'initiative'"
        :id="fiche.id"
        :valeur="fiche.brut['valeur'] as never"
        :version="fiche.empreinte"
      />
    </div>
    <CarteTags
      v-if="!edition && fiche.type === 'initiative'"
      :fiche="fiche"
      @change="emit('change')"
    />
    <EnfantsCapacite
      v-if="!edition && enfantsVisibles && parentCapacite"
      :parent="parentCapacite"
      :enfants="fiche.hierarchie?.enfants ?? []"
      @change="emit('change')"
    />
    <CeQueToucheInitiative
      v-if="!edition && fiche.type === 'initiative'"
      :fiche="fiche"
      @change="emit('change')"
      @ouvrir="emit('ouvrir', $event)"
    />
    <ArbreLiens
      v-if="!edition && fiche.type !== 'initiative' && afficheEnArbre(fiche.type, fiche.sections.length)"
      :fiche="fiche"
      @change="emit('change')"
      @ouvrir="emit('ouvrir', $event)"
    />
    <SectionLiens
      v-for="s in fiche.type === 'initiative' || afficheEnArbre(fiche.type, fiche.sections.length) ? [] : fiche.sections"
      :key="s.cle"
      :section="s"
      :id-objet="fiche.id"
      @change="emit('change')"
    />
    <BlocJurisprudence
      v-if="!edition && (fiche.type === 'regle' || fiche.type === 'decision')"
      :id="fiche.id"
    />
    <CitePar
      :groupes="fiche.citePar"
      @change="emit('change')"
    />
    <p
      v-if="!edition && fiche.type === 'initiative'"
      class="lien-historique"
    >
      <NuxtLink :to="{ query: { onglet: 'historique' } }">
        {{ t('fiche.historique_lien') }}
      </NuxtLink>
    </p>
  </div>
</template>

<style scoped>
.synthese { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.lien-historique { margin: 0; }
.bloc { display: grid; gap: 1.25rem; }
.deuxcol { grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr)); align-items: start; }
.attributs { display: grid; grid-template-columns: minmax(10rem, 14rem) 1fr; gap: 0.5rem 1.5rem; margin: 0; }
dt { color: var(--texte-secondaire); }
dd { margin: 0; overflow-wrap: anywhere; }
@media (max-width: 30rem) {
  .attributs { grid-template-columns: minmax(0, 1fr); gap: 0.15rem; }
  dd { margin-bottom: 0.6rem; }
}
</style>
