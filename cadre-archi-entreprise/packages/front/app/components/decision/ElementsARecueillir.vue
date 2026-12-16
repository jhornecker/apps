<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import type { DossierDecisionApi } from '~/api/instances.types'

/**
 * « 3 · Éléments à recueillir » : la liste des pièces du dossier. Ce qui manque vient du serveur (`dossier.manquants`, codes) ; le front dit les codes en mots et marque le reste
 * comme fourni. Un code inconnu s'affiche tel quel plutôt que de disparaître.
 */
const props = defineProps<{ dossier: DossierDecisionApi | null; nOptions: number; avecDocument: boolean }>()
const { t } = useI18n()
/** Les quatre contrôles du serveur (`dossierDecision`) ; le document est montré à côté, sans compter. */
const CODES = ['decideur', 'deux_options', 'option_recommandee', 'effets_calculables'] as const
const lignes = computed(() => CODES.map((code) => ({ code, fait: props.dossier?.manquants.includes(code) !== true })))
const faits = computed(() => lignes.value.filter((l) => l.fait).length)
</script>

<template>
  <section
    class="carte"
    data-testid="elements-a-recueillir"
  >
    <h2>
      <span class="num">{{ t('geste_decision.elements.num') }}</span> {{ t('geste_decision.elements.titre') }}
      <Pill
        :couleur="faits === lignes.length ? 'conforme' : 'attente'"
        :libelle="t('geste_decision.elements.x_sur_n', { x: faits, n: lignes.length })"
      />
    </h2>
    <ul>
      <li
        v-for="l in lignes"
        :key="l.code"
        :class="{ manque: !l.fait }"
      >
        <span
          class="case"
          :class="{ ok: l.fait }"
          role="img"
          :aria-label="t(l.fait ? 'geste_decision.elements.fait' : 'geste_decision.elements.a_faire')"
        />
        <b>{{ t(`geste_decision.elements.ligne.${l.code}`) }}</b>
        <span class="detail">{{ l.fait ? t(`geste_decision.elements.detail.${l.code}`, { n: nOptions }, nOptions) : t(`geste_decision.elements.a_faire_${l.code}`) }}</span>
      </li>
      <li :class="{ manque: !avecDocument }">
        <span
          class="case"
          :class="{ ok: avecDocument }"
          role="img"
          :aria-label="t(avecDocument ? 'geste_decision.elements.fait' : 'geste_decision.elements.a_faire')"
        />
        <b>{{ t('geste_decision.elements.ligne.document') }}</b>
        <span class="detail">{{ t(avecDocument ? 'geste_decision.elements.detail.document' : 'geste_decision.elements.a_faire_document') }}</span>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.carte { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
h2 { margin: 0 0 0.6rem; font-size: 1rem; display: flex; gap: 0.5rem; align-items: center; }
.num { display: inline-grid; place-items: center; width: 1.4rem; height: 1.4rem; border-radius: 50%; background: color-mix(in srgb, var(--texte-secondaire) 14%, var(--surface)); font-size: 0.8125rem; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.2rem; }
@media (max-width: 56.25rem) { ul { grid-template-columns: minmax(0, 1fr); } }
li { display: grid; grid-template-columns: 1.4rem 11rem 1fr; gap: 0.6rem; align-items: center; padding: 0.3rem 0; border-bottom: 1px solid var(--bordure); }
.case { width: 1.2rem; height: 1.2rem; border: 2px solid var(--statut-attente); border-radius: 4px; }
.case.ok { background: var(--statut-conforme); border-color: var(--statut-conforme); position: relative; }
.case.ok::after { content: ''; position: absolute; left: 0.3rem; top: 0.05rem; width: 0.3rem; height: 0.6rem; border: solid var(--couleur-sur-statut); border-width: 0 2px 2px 0; transform: rotate(45deg); }
.detail { color: var(--texte-secondaire); }
.manque .detail { color: var(--statut-attente); }
</style>
