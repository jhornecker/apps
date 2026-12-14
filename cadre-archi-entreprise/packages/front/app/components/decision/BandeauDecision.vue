<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import type { FicheVue } from '~/utils/fiches/types'
import { libellePersonne } from '~/utils/personnes'

/**
 * Bandeau ambre d'une décision à rendre (UX-E27-F02, PNG `fiche-decision`) : la question, qui tranche, quand, ce que ça touche. Tout vient de la fiche ;
 * la teinte ambre est celle de « une décision à rendre ». Une fois rendue, le bandeau se fige et dit ce qui a été décidé (`retenue`).
 */
const props = defineProps<{ fiche: FicheVue; /** Phrase de l'option retenue, quand la décision est rendue. */ retenue?: string | undefined }>()
const { t } = useI18n()
const { date: formaterDate } = useFormat()
const liens = computed(() => (Array.isArray(props.fiche.brut['liens']) ? (props.fiche.brut['liens'] as { type?: string; cible?: string }[]) : []))
const cibles = (type: string): string[] => liens.value.filter((l) => l.type === type && typeof l.cible === 'string').map((l) => l.cible as string)
const initiatives = computed(() => cibles('decide_pour'))
const seance = computed(() => cibles('inscrit_a')[0])
const decideur = computed(() => libellePersonne(props.fiche.brut['decideur'], props.fiche.noms) || t('geste_decision.bandeau.decideur_inconnu'))
const rendue = computed(() => props.fiche.statut === 'acceptee' || props.fiche.statut === 'rejetee')
const derniere = computed(() => {
  const trace = Array.isArray(props.fiche.brut['trace']) ? (props.fiche.brut['trace'] as { date?: string; nature?: string }[]) : []
  return [...trace].reverse().find((e) => e.nature === 'issue')
})
</script>

<template>
  <section
    class="bandeau"
    :class="{ 'bandeau--rendue': rendue }"
    data-testid="bandeau-decision"
  >
    <p
      v-if="rendue"
      class="rendue"
    >
      {{ t('geste_decision.bandeau.rendue', { date: derniere?.date ? formaterDate(derniere.date) : '', qui: decideur, option: retenue ?? '' }) }}
    </p>
    <p class="question">
      {{ fiche.titre }}
    </p>
    <div class="trois">
      <div class="case">
        <span class="t">{{ t('geste_decision.bandeau.qui') }}</span>
        <span class="v">{{ decideur }}</span>
      </div>
      <div class="case">
        <span class="t">{{ t('geste_decision.bandeau.quand') }}</span>
        <span class="v"><IdLink
          v-if="seance"
          :id="seance"
        /><template v-else>{{ t('geste_decision.bandeau.pas_de_seance') }}</template></span>
      </div>
      <div class="case">
        <span class="t">{{ t('geste_decision.bandeau.touche') }}</span>
        <span class="v">{{ t('geste_decision.bandeau.touche_valeur', { n: initiatives.length }, initiatives.length) }}</span>
        <span class="d"><template
          v-for="(i, k) in initiatives"
          :key="i"
        ><template v-if="k > 0"> · </template><IdLink :id="i" /></template></span>
      </div>
    </div>
  </section>
</template>

<style scoped>
.bandeau { padding: 0.9rem 1.1rem; border: 1px solid var(--statut-attente); border-radius: var(--rayon); background: color-mix(in srgb, var(--statut-attente) 9%, var(--surface)); }
.bandeau--rendue { border-color: var(--bordure); background: var(--surface); }
.question { margin: 0 0 0.7rem; font-size: 1.05rem; font-weight: 700; }
.rendue { margin: 0 0 0.5rem; font-weight: 600; color: var(--statut-conforme); }
.trois { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: 0.7rem; }
.case { display: grid; gap: 0.15rem; padding: 0.55rem 0.8rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.t { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; font-weight: 700; color: var(--statut-attente); }
.bandeau--rendue .t { color: var(--texte-secondaire); }
.v { font-weight: 600; }
.d { color: var(--texte-secondaire); font-size: 0.875rem; }
</style>
