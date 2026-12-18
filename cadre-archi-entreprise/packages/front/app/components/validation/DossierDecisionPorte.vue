<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import LienDossierPresente from '~/components/validation/LienDossierPresente.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import Pill from '~/components/socle/Pill.vue'
import type { RevueApi } from '~/api/revues.types'
import { useDossierDecision } from '~/composables/useDossierDecision'

/**
 * Colonne « Dossier de décision » de la porte B (parcours porte B du 15 déc., PNG fiche-porte-b-1/2/3) : trois états seulement, un bouton puis un lien.
 * Pas de dossier → « Ouvrir un dossier de décision » ; en cours → lien vers la décision et avancement ; finalisé → « Télécharger le dossier de choix » et « Aller sur le dossier de décision ».
 * « Télécharger le dossier de choix » suit le geste `telechargerDossier` (le dossier présenté de la décision, jamais regénéré). L'avancement est celui du dossier servi par le serveur (le même sur la porte, le dossier et la séance) ; « finalisé » = dossier complet.
 * Le travail (initialisation, scénarios, synthèse) se fait dans le dossier lui-même, pas ici.
 */
const props = defineProps<{ revue: RevueApi; occupe: boolean }>()
const emit = defineEmits<{ ouvrir: [] }>()
const { t } = useI18n()
const { formaterMontantK } = useFormatBudget()
/** Rappel au moment de la décision : ce qui est déjà validé et ce qui avait été macro chiffré (lu sur le volet et la demande proposée du serveur). */
const rappel = computed(() => {
  const macro = props.revue.demandeProposee?.total.montant ?? null
  if (macro === null) return ''
  return t('recueil.rappel', { deja: formaterMontantK(props.revue.voletBudget?.avant.montant ?? 0), macro: formaterMontantK(macro) })
})

const decision = computed(() => props.revue.decision)
const { avancement, charger } = useDossierDecision()
onMounted(() => { if (decision.value !== null) void charger(decision.value.id) })
watch(() => decision.value?.id, (id) => { if (id !== undefined) void charger(id) })
const pourcent = computed(() => avancement.value?.pourcent ?? 0)
const finalise = computed(() => decision.value !== null && avancement.value?.complet === true)
const etat = computed<'aucun' | 'en_cours' | 'finalise'>(() => (decision.value === null ? 'aucun' : finalise.value ? 'finalise' : 'en_cours'))
</script>

<template>
  <section
    class="dossier"
    :aria-label="t('revue.dossier_decision.titre')"
    data-testid="dossier-decision-porte"
  >
    <h3>
      {{ t('revue.dossier_decision.titre') }}
      <Pill
        :libelle="t(`revue.dossier_decision.etat.${etat}`)"
        :couleur="etat === 'finalise' ? 'conforme' : etat === 'en_cours' ? 'attente' : 'brouillon'"
      />
    </h3>
    <p
      v-if="rappel"
      class="note"
      data-testid="rappel-dossier"
    >
      {{ rappel }}
    </p>
    <template v-if="etat === 'aucun'">
      <button
        type="button"
        class="plein"
        :disabled="occupe || !revue.gestes.issuesProposables.some((i) => i.geste.permis)"
        @click="emit('ouvrir')"
      >
        {{ t('revue.dossier_decision.ouvrir') }}
      </button>
      <p class="note">
        {{ t('revue.dossier_decision.ouvrir_aide') }}
      </p>
    </template>
    <template v-else-if="decision">
      <p class="avance">
        <NuxtLink
          class="bouton"
          :to="`/fiches/${decision.id}`"
        >
          {{ decision.id }}
        </NuxtLink>
        <strong>{{ pourcent }} %</strong>
        <progress
          :class="{ fini: finalise }"
          :value="pourcent"
          max="100"
          :aria-label="t('revue.dossier_decision.avancement', { n: pourcent })"
        />
      </p>
      <p
        v-if="!finalise"
        class="note"
      >
        {{ t('revue.dossier_decision.en_cours_aide') }}
      </p>
      <p class="actions">
        <LienDossierPresente
          v-if="finalise || revue.gestes.telechargerDossier.permis"
          :geste="revue.gestes.telechargerDossier"
          :libelle="t('revue.dossier_decision.telecharger')"
          :occupe="occupe"
          principal
        />
        <NuxtLink
          class="bouton"
          :to="`/fiches/${decision.id}`"
        >
          {{ t('revue.dossier_decision.aller') }}
        </NuxtLink>
      </p>
    </template>
  </section>
</template>

<style scoped>
.dossier { border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.75rem 1rem; background: color-mix(in srgb, var(--texte-secondaire) 3%, var(--surface)); }
h3 { margin: 0 0 0.5rem; font-size: 1rem; display: flex; align-items: center; gap: 0.5rem; }
.note { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0.4rem 0 0; }
.avance { display: flex; align-items: center; gap: 0.6rem; margin: 0; }
progress { width: 12rem; height: 0.55rem; accent-color: var(--couleur-accent); }
progress.fini { accent-color: var(--statut-conforme); }
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0.6rem 0 0; }
.bouton, button { font: inherit; padding: 0.3rem 0.8rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; text-decoration: none; }
button.plein { background: var(--couleur-accent); color: var(--surface); }
button:disabled { opacity: 0.55; cursor: default; }
</style>
