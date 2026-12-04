<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import ReferenceRecherche from '~/components/socle/ReferenceRecherche.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { useFormatSnapshot } from '~/composables/useFormatSnapshot'
import { anneeDeExercice, type ArbitrageBudgetaireApi, type ResumeSnapshotApi } from '~/utils/budget'
import { messageErreur } from '~/utils/erreurs'

/**
 * Acter un snapshot en décision (maquette 32) : le type est imposé (arbitrage budgétaire), la séance se retrouve par recherche libre
 * (`ReferenceRecherche`, jamais un ID tapé de mémoire), le titre est prérempli. La décision rejoint le registre avec le différentiel
 * depuis le snapshot de référence ; ce différentiel est calculé par le serveur à l'acte et affiché ici une fois la décision créée
 * (`POST acterSnapshot` rend la décision avec son `arbitrageBudgetaire`).
 */
const props = defineProps<{ snapshot: ResumeSnapshotApi }>()
const emit = defineEmits<{ fait: [decision: DecisionActee]; ferme: [] }>()
type DecisionActee = { id: string; titre: string; arbitrageBudgetaire?: ArbitrageBudgetaireApi | null }

const { t, te } = useI18n()
const api = useApi()
const { nom } = useFormatSnapshot()
const { formaterMontantK } = useFormatBudget()
const base = useId()
const seance = ref('')
const titre = ref(t('budget.acter.titre_defaut', { nom: nom(props.snapshot) }))
const message = ref('')
const envoi = ref(false)
const cree = ref<DecisionActee | undefined>(undefined)
const complet = computed(() => seance.value !== '' && titre.value.trim() !== '')
const synthese = computed(() => cree.value?.arbitrageBudgetaire?.comparaison.synthese)
const annee = computed(() => anneeDeExercice(cree.value?.arbitrageBudgetaire?.exercice ?? '') ?? 0)

const acter = async (): Promise<void> => {
  if (envoi.value || !complet.value) return
  envoi.value = true
  message.value = ''
  try {
    cree.value = await api.ecrire<DecisionActee>('commandes/acterSnapshot', 'POST', { id: props.snapshot.id, seance: seance.value, titre: titre.value.trim() })
    emit('fait', cree.value)
  } catch (e) {
    message.value = messageErreur(e, t, te)
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <Dialogue
    :titre="t('budget.acter.titre', { nom: nom(snapshot) })"
    @ferme="emit('ferme')"
  >
    <template v-if="cree === undefined">
      <div class="lignes">
        <span>{{ t('budget.acter.type') }}</span>
        <Pill
          :libelle="t('choix.type_decision.arbitrage_budgetaire')"
          couleur="accent"
          data-testid="type-decision"
        />
        <label :for="`${base}-seance`">{{ t('budget.acter.instance') }}</label>
        <ReferenceRecherche
          :id="`${base}-seance`"
          v-model="seance"
          :types="['instance']"
        />
        <label :for="`${base}-titre`">{{ t('budget.acter.titre_champ') }}</label>
        <input
          :id="`${base}-titre`"
          v-model="titre"
          type="text"
          maxlength="300"
          class="champ"
        >
      </div>
      <p class="note">
        {{ t('budget.acter.note') }}
      </p>
    </template>
    <template v-else>
      <p
        class="succes"
        role="status"
        data-testid="decision-creee"
      >
        {{ t('budget.acter.cree') }} <IdLink
          :id="cree.id"
          :titre="cree.titre"
        />
      </p>
      <dl
        v-if="synthese"
        class="calc"
      >
        <dt>{{ t('budget.arbitrage.enveloppes_modifiees') }}</dt>
        <dd>{{ synthese.enveloppesModifiees }}</dd>
        <dt>{{ t('budget.arbitrage.initiatives_modifiees') }}</dt>
        <dd>{{ synthese.initiativesModifiees }}</dd>
        <dt class="eg">
          {{ t('budget.arbitrage.build', { annee }) }}
        </dt>
        <dd class="eg">
          {{ t('budget.arbitrage.build_valeur', { avant: formaterMontantK(synthese.buildExerciceAvant), apres: formaterMontantK(synthese.buildExerciceApres) }) }}
        </dd>
      </dl>
    </template>
    <p
      v-if="message !== ''"
      class="erreur"
      role="alert"
    >
      {{ message }}
    </p>
    <template #pied>
      <button
        type="button"
        class="btn"
        @click="emit('ferme')"
      >
        {{ cree === undefined ? t('action.annuler') : t('socle.recherche.fermer') }}
      </button>
      <button
        v-if="cree === undefined"
        type="button"
        class="btn primaire"
        :disabled="envoi || !complet"
        data-testid="confirmer-acte"
        @click="acter"
      >
        {{ envoi ? t('action.envoi') : t('budget.acter.confirmer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.lignes { display: grid; grid-template-columns: minmax(6rem, 1fr) 3fr; gap: 0.6rem 1rem; align-items: center; }
.champ { font: inherit; padding: 0.4rem 0.6rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); min-width: 0; }
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.82rem; }
.succes { margin: 0; font-weight: 600; }
.calc { display: grid; grid-template-columns: 1fr auto; gap: 0.35rem 1rem; margin: 0; padding: 0.8rem 1rem; border-radius: var(--rayon); background: var(--surface-douce); font-variant-numeric: tabular-nums; }
.calc dt, .calc dd { margin: 0; }
.calc dd { text-align: right; }
.calc .eg { border-top: 1px solid var(--bordure); padding-top: 0.4rem; font-weight: 700; }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-weight: 600; }
.btn { font: inherit; font-weight: 600; font-size: 0.85rem; padding: 0.4rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; white-space: nowrap; }
.btn.primaire { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); }
.btn:disabled { opacity: 0.55; cursor: not-allowed; }
.btn:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
</style>
