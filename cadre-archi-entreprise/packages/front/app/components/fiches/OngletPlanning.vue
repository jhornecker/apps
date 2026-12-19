<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import FormulaireDependance from '~/components/dependances/FormulaireDependance.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Pill from '~/components/socle/Pill.vue'
import { creerPlanning, fournirPlanning } from '~/composables/planning/contexte'
import FormulaireLot from './FormulaireLot.vue'
import PlanningActions from './planning/PlanningActions.vue'
import PlanningAide from './planning/PlanningAide.vue'
import PlanningGrille from './planning/PlanningGrille.vue'
import PlanningLecture from './planning/PlanningLecture.vue'
import PlanningLotChoisi from './planning/PlanningLotChoisi.vue'

/**
 * Onglet « Planning » d'une initiative : les lots se succèdent dans l'ordre (durée en trimestres, à partir de la date souhaitée), les autres
 * projets liés sont des lignes en pointillé (leur période est celle de leurs lots datés, à défaut elle est estimée avec la même règle), les
 * dépendances des connecteurs (vert : tenue, rouge : non tenue). On règle la durée d'un lot en tirant son bord droit (ou aux flèches) ;
 * « Lier un autre projet » puis un clic sur la cible crée le lien. C'est une lecture d'ordre et de durée : les dates restent
 * celles de l'initiative et de ses lots. Tout est calculé par le serveur ou par `utils/planning-initiative.ts` ; ce composant dessine.
 *
 * L'état et les gestes sont dans `composables/planning/` (contexte fourni aux sous-composants de `planning/`).
 */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const plan = creerPlanning(() => props.id, () => emit('change'))
fournirPlanning(plan)
const { etat, lots, deps, erreur, charger, horsFenetre, nbNonTenues, lienDepuis, cibleLien, modifierLot, annulerLien, apresFormulaire } = plan
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !lots || !deps"
    @reessayer="charger"
  />
  <div
    v-else
    class="planning"
  >
    <MessageErreur
      :message="erreur"
      classe="alerte"
    />

    <Carte :titre="t('planning.titre')">
      <template #action>
        <PlanningActions />
      </template>
      <PlanningAide />
      <GrapheEnGrand :titre="t('socle.graphe.titres.planning')">
        <PlanningGrille />
      </GrapheEnGrand>
      <p
        v-if="horsFenetre > 0"
        class="note"
        role="status"
      >
        {{ t('planning.hors_fenetre', { n: horsFenetre }, horsFenetre) }}
      </p>
      <Pill
        v-if="nbNonTenues > 0"
        couleur="ecart"
        :libelle="t('planning.non_tenues', { n: nbNonTenues }, nbNonTenues)"
      />
    </Carte>

    <PlanningLotChoisi />

    <Carte v-if="lienDepuis || modifierLot">
      <FormulaireDependance
        v-if="lienDepuis"
        :key="`${lienDepuis}-${cibleLien ?? ''}`"
        :initiative="id"
        :noeuds="deps.noeuds"
        :source-initiale="lienDepuis"
        :cible-initiale="cibleLien"
        @fait="apresFormulaire"
        @annule="annulerLien"
      />
      <FormulaireLot
        v-else-if="modifierLot && lots.lots.find((x) => x.id === modifierLot)"
        :initiative="id"
        :lot="lots.lots.find((x) => x.id === modifierLot)"
        @fait="apresFormulaire"
        @annule="modifierLot = undefined"
      />
    </Carte>

    <PlanningLecture />
  </div>
</template>

<style scoped>
.planning { display: grid; gap: 1.1rem; }
@media (max-width: 56.25rem) { .planning { grid-template-columns: minmax(0, 1fr); } }
.note { margin: 0.6rem 0 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.alerte { margin: 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon); color: inherit; background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
</style>
