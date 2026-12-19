<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import CarteComplexite from '~/components/fiches/CarteComplexite.vue'
import OngletArchitecture from '~/components/fiches/OngletArchitecture.vue'
import { useI18n } from 'vue-i18n'
import OngletCommentaires from '~/components/fiches/OngletCommentaires.vue'
import OngletDocuments from '~/components/fiches/OngletDocuments.vue'
import OngletHistorique from '~/components/fiches/OngletHistorique.vue'
import OngletLots from '~/components/fiches/OngletLots.vue'
import OngletBudgetLots from '~/components/fiches/planning-lots/OngletBudgetLots.vue'
import OngletPlanningLots from '~/components/fiches/planning-lots/OngletPlanningLots.vue'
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
const emit = defineEmits<{ change: []; retour: []; ouvrir: [onglet: string] }>()
const { t } = useI18n()
const qualification = ref<InstanceType<typeof OngletQualification> | null>(null)
const valeur = ref<InstanceType<typeof OngletValeur> | null>(null)
const occupe = ref(false)
/** Réponses que le serveur déduit de la fiche (`qualificationDeduite`, jamais stockées) : affichées « déduit ». Le code de la catégorie se traduit ici. */
const deduites = computed<Record<string, string>>(() => {
  const { sponsor, nature } = props.fiche.qualificationDeduite ?? {}
  return { ...(sponsor === undefined ? {} : { sponsor }), ...(nature === undefined ? {} : { nature: t(`code.categorie.${nature}`) }) }
})
const peutEnregistrer = computed(() => valeur.value?.modifiable === true || qualification.value !== null)
const aModifier = computed(() => (qualification.value?.nbModifiees ?? 0) > 0 || valeur.value?.modifie === true)
const nbModifs = computed(() => (qualification.value?.nbModifiees ?? 0) + (valeur.value?.nbChangements ?? 0))
/** Saisie non enregistrée : le navigateur prévient avant un rechargement ou une fermeture (une saisie de notes se perdait sans un mot). */
const prevenirSiModifie = (e: BeforeUnloadEvent): void => { if (aModifier.value) { e.preventDefault(); e.returnValue = '' } }
onMounted(() => { window.addEventListener('beforeunload', prevenirSiModifie) })
onBeforeUnmount(() => { window.removeEventListener('beforeunload', prevenirSiModifie) })
const detailModifs = computed(() => [...(valeur.value?.modifie === true ? [t('valeur.integre.titre')] : []), ...(qualification.value?.modifieesNoms ?? [])].join(', '))
const confirmerAnnulation = ref(false)
const annulerTout = (): void => { valeur.value?.annuler(); qualification.value?.annuler(); confirmerAnnulation.value = false }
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
      <OngletValeur
        ref="valeur"
        integre
        :qualifiees="qualification?.nbValidees ?? Number(fiche.brut['completude'] ?? 0)"
        :qualifiees-avant="Number(fiche.brut['completude'] ?? 0)"
        v-bind="propsOngletValeur(fiche)"
        @change="emit('change')"
      />
      <CarteComplexite
        :id="fiche.id"
        @change="emit('change')"
      />
      <OngletQualification
        :id="fiche.id"
        ref="qualification"
        integre
        :qualification="(fiche.brut['qualification'] ?? {}) as never"
        :completude="Number(fiche.brut['completude'] ?? 0)"
        :deduites="deduites"
        :etats="(fiche.etats?.['qualification'] ?? undefined) as never"
        @change="emit('change')"
      />
      <div
        v-if="peutEnregistrer && (aModifier || occupe)"
        class="actions-onglet"
      >
        <p class="bilan-modifs">
          <strong v-if="nbModifs > 0">{{ t('qualification.modifications', { n: nbModifs }, nbModifs) }}</strong>
          <span
            v-if="nbModifs > 0"
            class="aide-modifs"
          > · {{ detailModifs }}</span>
        </p>
        <template v-if="confirmerAnnulation">
          <span
            class="aide-modifs"
            role="alert"
          >{{ t('qualification.annuler_confirmer', { n: nbModifs }, nbModifs) }}</span>
          <button
            type="button"
            class="bouton"
            data-testid="annuler-confirme"
            @click="annulerTout"
          >
            {{ t('qualification.annuler_oui') }}
          </button>
          <button
            type="button"
            class="bouton"
            @click="confirmerAnnulation = false"
          >
            {{ t('qualification.annuler_garder') }}
          </button>
        </template>
        <button
          v-else
          type="button"
          class="bouton"
          :disabled="!aModifier || occupe"
          @click="confirmerAnnulation = true"
        >
          {{ t('valeur.onglet.annuler') }}
        </button>
        <button
          type="button"
          class="bouton principal"
          data-testid="enregistrer-onglet"
          :disabled="!aModifier || occupe"
          @click="enregistrerTout"
        >
          {{ t('qualification.enregistrer') }}
        </button>
      </div>
    </div>
    <OngletPlanningLots
      v-else-if="onglet === 'planning'"
      :id="fiche.id"
      @ouvrir="(o) => emit('ouvrir', o)"
    />
    <OngletBudgetLots
      v-else-if="onglet === 'budget' && budget"
      :id="fiche.id"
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
@media (max-width: 56.25rem) { .regroupe { grid-template-columns: minmax(0, 1fr); } }
h2 { margin: 0 0 0.75rem; font-size: 1.05rem; }

.qualif-valeur { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .qualif-valeur { grid-template-columns: minmax(0, 1fr); } }
.actions-onglet { position: sticky; bottom: 0.5rem; z-index: 5; display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 0.6rem; padding: 0.75rem 1.1rem; border: 1px solid var(--bordure); border-radius: 0.75rem; background: var(--surface); box-shadow: var(--ombre-panneau); }
.bilan-modifs { margin: 0 auto 0 0; font-size: 0.9rem; }
.aide-modifs { color: var(--texte-secondaire); }
.deux-colonnes--architecture { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); }
.deux-colonnes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(22rem, 100%), 1fr)); gap: 1rem; align-items: start; }
.carte-onglet { border: 1px solid var(--bordure); border-radius: 0.75rem; padding: 1rem 1.25rem; background: var(--surface); min-width: 0; }
.note-onglet { margin: 0.75rem 0 0; color: var(--texte-secondaire); font-size: 0.9rem; }
.retour::before { content: '← '; }
.retour { font: inherit; background: none; border: 0; color: var(--couleur-accent); cursor: pointer; padding: 0; }
</style>
