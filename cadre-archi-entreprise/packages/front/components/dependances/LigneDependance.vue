<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import BoutonProposerArbitrage from '~/components/fiches/BoutonProposerArbitrage.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import { arbitrable, idFicheDe, initiativesArbitrage, type DependanceApi } from '~/utils/dependances'
import { couleurNiveauAlerte } from '~/utils/statuts'

/**
 * Une dépendance : l'autre extrémité (cible pour « dépend de », source pour « requis par ») cliquable, nature, criticité, état calculé par
 * le serveur, écart et date tenable, dérogation qui classe l'alerte. « Proposer un arbitrage » n'apparaît que sur une alerte non classée.
 */
const props = defineProps<{ dependance: DependanceApi; sens: 'depend_de' | 'requis_par'; modifiable?: boolean | undefined; avecSource?: boolean | undefined }>()
const emit = defineEmits<{ retirer: [dependance: DependanceApi]; confirmer: [dependance: DependanceApi] }>()
const { t, te } = useI18n()
const autre = (): { id: string; titre: string | null } => (props.sens === 'depend_de' ? { id: props.dependance.cible, titre: props.dependance.cibleTitre } : { id: props.dependance.source, titre: props.dependance.sourceTitre })
const etat = (): string => (te(`dependances.etat.${props.dependance.etat}`) ? t(`dependances.etat.${props.dependance.etat}`) : props.dependance.etat)
const arbitrage = (): readonly [string, string] | null => (arbitrable(props.dependance) ? initiativesArbitrage(props.dependance) : null)
</script>

<template>
  <li class="dependance">
    <span
      v-if="avecSource"
      class="cible"
    >
      <IdLink
        :id="idFicheDe(dependance.source)"
        :titre="dependance.sourceTitre ?? undefined"
      />
      <code v-if="dependance.source !== idFicheDe(dependance.source)">{{ dependance.source }}</code>
      <span aria-hidden="true">{{ t('dependances.fleche') }}</span>
    </span>
    <span class="cible">
      <IdLink
        :id="idFicheDe(autre().id)"
        :titre="autre().titre ?? undefined"
      />
      <code v-if="autre().id !== idFicheDe(autre().id)">{{ autre().id }}</code>
    </span>
    <span class="meta">{{ t(`lots.nature.${dependance.nature}`) }} · {{ t(`lots.criticite.${dependance.criticite}`) }}</span>
    <Pill
      v-if="dependance.alerte"
      :couleur="couleurNiveauAlerte(dependance.alerte.niveau)"
      :libelle="t(`dependances.alerte.${dependance.alerte.code}`)"
    />
    <span
      v-else
      class="meta"
    >{{ etat() }}</span>
    <Pill
      v-if="dependance.aConfirmer"
      couleur="attente"
      :libelle="t('dependances.a_confirmer')"
    />
    <span
      v-if="dependance.entrePortefeuilles"
      class="meta"
    >{{ t('dependances.entre_portefeuilles') }}</span>
    <span
      v-if="dependance.ecartTrimestres !== null && dependance.ecartTrimestres > 0"
      class="meta"
    >{{ t('dependances.ecart', { n: dependance.ecartTrimestres, date: dependance.dateTenable ?? '' }) }}</span>
    <span
      v-if="dependance.cycle"
      class="meta"
    >{{ t('dependances.cycle', { chemin: dependance.cycle.join(' → ') }) }}</span>
    <span
      v-if="dependance.classeePar"
      class="meta"
    >
      {{ t('dependances.classee') }} <IdLink :id="dependance.classeePar" />
    </span>
    <span
      v-if="dependance.justification"
      class="meta"
    >{{ dependance.justification }}</span>
    <BoutonProposerArbitrage
      v-if="arbitrage()"
      nature="dependance_non_tenue"
      :initiatives="arbitrage() as readonly [string, string]"
      :ecart-jours="dependance.ecartJours"
    />
    <button
      v-if="modifiable && sens === 'depend_de' && dependance.aConfirmer"
      type="button"
      class="retirer"
      :aria-label="t('dependances.confirmer_cible', { cible: dependance.cible })"
      @click="emit('confirmer', dependance)"
    >
      {{ t('dependances.confirmer') }}
    </button>
    <button
      v-if="modifiable && sens === 'depend_de'"
      type="button"
      class="retirer"
      :aria-label="t('dependances.retirer_cible', { cible: dependance.cible })"
      @click="emit('retirer', dependance)"
    >
      {{ t('dependances.retirer') }}
    </button>
  </li>
</template>

<style scoped>
.dependance { display: flex; flex-wrap: wrap; gap: 0.4rem 0.75rem; align-items: center; padding: 0.35rem 0; border-bottom: 1px solid var(--bordure); }
.cible { display: inline-flex; gap: 0.4rem; align-items: baseline; }
.meta { color: var(--texte-secondaire); font-size: 0.85rem; }
.retirer { font: inherit; font-size: 0.85rem; padding: 0.15rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
</style>
