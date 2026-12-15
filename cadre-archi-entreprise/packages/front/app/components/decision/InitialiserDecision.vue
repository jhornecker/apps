<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'

/**
 * « 1 · Initialiser le dossier » : trois cases compactes (PNG `fiche-adr`). Seule la saisie à la main est réelle (elle mène à « + Ajouter une option »).
 * SIMULÉ dans la maquette : le serveur ne tire pas encore les options d'un ADR ou d'un arbitrage d'un document ni d'un échange avec l'assistant (seules les portes
 * le font, `proposerScenariosDossier`) ; la case le dit au clic.
 */
defineEmits<{ saisir: [] }>()
const { t } = useI18n()
declare const __MAQUETTE__: boolean | undefined
/** Mention « simulé » : seulement dans la maquette. */
const enMaquette = typeof __MAQUETTE__ === 'undefined' || __MAQUETTE__
const simule = ref(false)
</script>

<template>
  <section
    class="carte"
    data-testid="initialiser-decision"
  >
    <h2>
      <span class="num">{{ t('geste_decision.initialiser.num') }}</span> {{ t('geste_decision.initialiser.titre') }}
      <Pill
        couleur="brouillon"
        :libelle="t('geste_decision.initialiser.au_choix')"
      />
    </h2>
    <div class="trois">
      <button
        type="button"
        class="case"
        @click="simule = true"
      >
        <b>{{ t('geste_decision.initialiser.document') }}</b>
        <span>{{ t('geste_decision.initialiser.document_aide') }}</span>
      </button>
      <button
        type="button"
        class="case"
        @click="simule = true"
      >
        <b>{{ t('geste_decision.initialiser.assistant') }}</b>
        <span>{{ t('geste_decision.initialiser.assistant_aide') }}</span>
      </button>
      <button
        type="button"
        class="case"
        data-testid="saisir-a-la-main"
        @click="$emit('saisir')"
      >
        <b>{{ t('geste_decision.initialiser.main') }}</b>
        <span>{{ t('geste_decision.initialiser.main_aide') }}</span>
      </button>
    </div>
    <p
      v-if="simule && enMaquette"
      class="aide"
      role="status"
    >
      {{ t('geste_decision.initialiser.simule') }}
    </p>
  </section>
</template>

<style scoped>
.carte { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
h2 { margin: 0 0 0.6rem; font-size: 1rem; display: flex; gap: 0.5rem; align-items: center; }
.num { display: inline-grid; place-items: center; width: 1.4rem; height: 1.4rem; border-radius: 50%; background: color-mix(in srgb, var(--texte-secondaire) 14%, var(--surface)); font-size: 0.8125rem; }
.trois { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: 0.7rem; }
.case { display: grid; gap: 0.15rem; justify-items: center; text-align: center; padding: 0.5rem 0.8rem; background: var(--surface); color: var(--texte); border: 2px dashed var(--bordure); border-radius: var(--rayon-petit); font: inherit; cursor: pointer; }
.case span { color: var(--texte-secondaire); font-size: 0.875rem; }
.case:hover, .case:focus-visible { border-color: var(--couleur-accent); }
.aide { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0.5rem 0 0; }
</style>
