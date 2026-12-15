<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import type { DecisionRevueApi } from '~/api/revues.types'
import { libellePersonne } from '~/utils/personnes'
import { codesLots, listeDe, estTranchee } from '~/utils/revues-engagement'

/**
 * Quatre tuiles au-dessus des onglets d'une décision de revue (UX-E21, R1 puis R6) : porte sur, séance, décideur, dossier. Tout vient de `lireDecisionRevue` :
 * la séance et ses jours, le décideur (nom de l'annuaire, jamais l'identifiant), le dossier (attendus et avis préalable).
 */
const props = defineProps<{ vue: DecisionRevueApi }>()
const { t, te, locale } = useI18n()
const { date: formaterDate } = useFormat()
const revue = computed(() => props.vue.revue)
const tranchee = computed(() => estTranchee(revue.value))
const perimetre = computed(() => (revue.value.perimetre.portee === 'initiative' ? t('revue.budget.toute') : listeDe(codesLots(revue.value.perimetre.lots), locale.value)))
/** Le serveur pose `a_designer` tant qu'aucun décideur n'est nommé : ce code neutre se lit « à désigner ». */
const decideur = computed(() => (props.vue.decideur === 'a_designer' ? '' : libellePersonne(props.vue.decideur, props.vue.noms)))
const seance = computed(() => props.vue.seance)
const instance = computed(() => (seance.value === null ? '' : te(`validation.porte.instance.${seance.value.typeInstance}`) ? t(`validation.porte.instance.${seance.value.typeInstance}`) : seance.value.typeInstance))
const etatAvis = computed(() => t(`revue.avis.tuile.${revue.value.avisPrealable.etat}`))
</script>

<template>
  <div
    class="quatre"
    data-testid="tuiles-decision"
  >
    <div class="carte-info">
      <p class="etiquette">
        {{ t('revue.decision.porte_sur') }}
      </p>
      <p class="gras">
        <IdLink
          :id="vue.initiative.id"
          :titre="vue.initiative.titre"
          en-ligne
        />
      </p>
      <p class="detail">
        {{ t('revue.decision.perimetre', { lots: perimetre }) }}
      </p>
    </div>
    <div class="carte-info">
      <p class="etiquette">
        {{ t('revue.decision.seance') }}
      </p>
      <p
        v-if="seance"
        class="gras"
      >
        {{ instance }} {{ t('revue.decision.du', { date: formaterDate(seance.date) }) }}
      </p>
      <p
        v-else
        class="gras"
      >
        {{ t('revue.decision.pas_de_seance') }}
      </p>
      <p
        v-if="seance && seance.jours !== null && !tranchee"
        class="detail"
      >
        {{ t('revue.decision.dans_jours', { n: seance.jours }, seance.jours) }}<template v-if="seance.statut !== 'ordre_du_jour_valide'">
          · {{ t('revue.decision.odj_a_valider') }}
        </template>
      </p>
    </div>
    <div class="carte-info">
      <p class="etiquette">
        {{ t('revue.decision.decideur') }}
      </p>
      <p class="gras">
        {{ decideur || t('revue.decision.decideur_a_designer') }}
      </p>
    </div>
    <div class="carte-info">
      <p class="etiquette">
        {{ t('revue.decision.dossier') }}
      </p>
      <p class="gras">
        {{ t('revue.decision.attendus', { fournis: revue.score.fournis, total: revue.score.total }, revue.score.fournis) }}
      </p>
      <p class="detail">
        {{ etatAvis }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.quatre { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.75rem; }
.carte-info { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.carte-info p { margin: 0; }
.etiquette { font-size: 0.75rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--texte-secondaire); }
.gras { font-weight: 700; }
.detail { color: var(--texte-secondaire); font-size: 0.875rem; }
@media (max-width: 900px) { .quatre { grid-template-columns: 1fr; } }
</style>
