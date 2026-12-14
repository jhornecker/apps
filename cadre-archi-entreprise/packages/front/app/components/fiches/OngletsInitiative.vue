<script setup lang="ts">
import { computed, ref } from 'vue'
import OngletArchitecture from '~/components/fiches/OngletArchitecture.vue'
import { useI18n } from 'vue-i18n'
import OngletCommentaires from '~/components/fiches/OngletCommentaires.vue'
import OngletDocuments from '~/components/fiches/OngletDocuments.vue'
import OngletHistorique from '~/components/fiches/OngletHistorique.vue'
import OngletLots from '~/components/fiches/OngletLots.vue'
import OngletPlanningBudget from '~/components/fiches/OngletPlanningBudget.vue'
import OngletQualification from '~/components/fiches/OngletQualification.vue'
import OngletSchemas from '~/components/fiches/OngletSchemas.vue'
import OngletMisesEnProduction from '~/components/mep/OngletMisesEnProduction.vue'
import OngletValeur from '~/components/valeur/OngletValeur.vue'
import OngletValidation from '~/components/validation/OngletValidation.vue'
import { propsOngletValeur } from '~/utils/fiches/onglets'
import type { FicheVue } from '~/utils/fiches/types'

/**
 * Les six onglets regroupés de la fiche initiative (UX-E20) : chacun empile, sous un titre, les anciens onglets qu'il remplace. Aucun
 * écran n'est réécrit : les composants existants sont réutilisés tels quels, seul leur regroupement change.
 */
const props = defineProps<{ fiche: FicheVue; onglet: string; budget: boolean; exerciceId?: string | undefined }>()
const emit = defineEmits<{ change: []; retour: [] }>()
const { t } = useI18n()
const qualification = ref<InstanceType<typeof OngletQualification> | null>(null)
const valeur = ref<InstanceType<typeof OngletValeur> | null>(null)
const occupe = ref(false)
/** Réponses déjà connues de Cadre (simulé : sponsor et catégorie de la fiche) : affichées « déduit », jamais ressaisies. */
const deduites = computed<Record<string, string>>(() => {
  const resultat: Record<string, string> = {}
  const sponsor = props.fiche.brut['sponsor']
  if (typeof sponsor === 'string' && sponsor !== '') resultat['sponsor'] = sponsor
  const categorie = props.fiche.brut['categorie']
  if (typeof categorie === 'string' && categorie !== '') resultat['nature'] = t(`code.categorie.${categorie}`)
  return resultat
})
const peutEnregistrer = computed(() => valeur.value?.modifiable === true || qualification.value !== null)
const aModifier = computed(() => (qualification.value?.nbModifiees ?? 0) > 0 || valeur.value?.modifie === true)
/** Un seul bouton Enregistrer pour tout l'onglet : les réponses modifiées, puis les notes de valeur. */
const enregistrerTout = async (): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  try {
    await qualification.value?.enregistrer()
    if (valeur.value?.modifie === true) await valeur.value.valider()
  } finally {
    occupe.value = false
  }
}
</script>

<template>
  <div class="regroupe">
    <div
      v-if="onglet === 'qualification-valeur'"
      class="qualif-valeur"
    >
      <div class="deux-colonnes deux-colonnes--qualif">
        <OngletQualification
          :id="fiche.id"
          ref="qualification"
          integre
          :qualification="(fiche.brut['qualification'] ?? {}) as never"
          :completude="Number(fiche.brut['completude'] ?? 0)"
          :deduites="deduites"
          @change="emit('change')"
        />
        <OngletValeur
          ref="valeur"
          integre
          v-bind="propsOngletValeur(fiche)"
          @change="emit('change')"
        />
      </div>
      <div
        v-if="peutEnregistrer"
        class="actions-onglet"
      >
        <button
          type="button"
          class="bouton principal"
          data-testid="enregistrer-onglet"
          :disabled="!aModifier || occupe"
          @click="enregistrerTout"
        >
          {{ t('qualification.enregistrer') }}
        </button>
        <button
          type="button"
          class="bouton"
          :disabled="!aModifier || occupe"
          @click="valeur?.annuler()"
        >
          {{ t('valeur.onglet.annuler') }}
        </button>
      </div>
    </div>
    <OngletPlanningBudget
      v-else-if="onglet === 'planning-budget'"
      :id="fiche.id"
      :budget="budget"
      :exercice-id="exerciceId"
      @change="emit('change')"
    />
    <template v-else-if="onglet === 'realisation'">
      <Carte :titre="t('fiche.groupe.lots')">
        <OngletLots :id="fiche.id" />
      </Carte>
      <Carte :titre="t('fiche.groupe.mep')">
        <OngletMisesEnProduction :id="fiche.id" />
      </Carte>
    </template>
    <template v-else-if="onglet === 'gouvernance'">
      <OngletValidation :id="fiche.id" />
    </template>
    <template v-else-if="onglet === 'architecture'">
      <div class="deux-colonnes deux-colonnes--architecture">
        <OngletSchemas
          :id="fiche.id"
          sous-onglets
          @change="emit('change')"
        />
        <OngletArchitecture
          :id="fiche.id"
          @change="emit('change')"
        />
      </div>
    </template>
    <template v-else-if="onglet === 'echanges'">
      <div class="deux-colonnes">
        <section
          class="carte-onglet"
          aria-labelledby="g-commentaires"
        >
          <h2 id="g-commentaires">
            {{ t('fiche.groupe.commentaires_n', { n: fiche.commentaires.length }) }}
          </h2>
          <OngletCommentaires
            :id="fiche.id"
            :commentaires="fiche.commentaires"
            :noms="fiche.noms"
            @change="emit('change')"
          />
        </section>
        <section
          class="carte-onglet"
          aria-labelledby="g-documents"
        >
          <h2 id="g-documents">
            {{ t('fiche.groupe.documents_n', { n: fiche.piecesJointes.length }) }}
          </h2>
          <OngletDocuments
            :id="fiche.id"
            :pieces="fiche.piecesJointes"
            :noms="fiche.noms"
            @change="emit('change')"
          />
          <p class="note-onglet">
            {{ t('fiche.groupe.documents_note') }}
          </p>
        </section>
      </div>
    </template>
    <template v-else>
      <p>
        <button
          type="button"
          class="retour"
          @click="emit('retour')"
        >
          {{ t('fiche.historique_retour') }}
        </button>
      </p>
      <OngletHistorique :id="fiche.id" />
    </template>
  </div>
</template>

<style scoped>
.regroupe { display: grid; gap: 1.75rem; }
h2 { margin: 0 0 0.75rem; font-size: 1.05rem; }

.qualif-valeur { display: grid; gap: 1rem; }
.actions-onglet { display: flex; gap: 0.6rem; }
.deux-colonnes--qualif { grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); }
.deux-colonnes--architecture { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); }
.deux-colonnes { display: grid; grid-template-columns: repeat(auto-fit, minmax(22rem, 1fr)); gap: 1rem; align-items: start; }
.carte-onglet { border: 1px solid var(--bordure); border-radius: 0.75rem; padding: 1rem 1.25rem; background: var(--surface); min-width: 0; }
.note-onglet { margin: 0.75rem 0 0; color: var(--texte-secondaire); font-size: 0.9rem; }
.retour::before { content: '← '; }
.retour { font: inherit; background: none; border: 0; color: var(--couleur-accent); cursor: pointer; padding: 0; }
</style>
