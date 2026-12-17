<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, ref, useId } from 'vue'
import { useApiInstances } from '~/api/instances'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import IdLink from '~/components/socle/IdLink.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import ReferenceRecherche from '~/components/socle/ReferenceRecherche.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { corpsCloture, type ApercuClotureApi } from '~/utils/cloture-campagne'
import { dateVersIsoLocale } from '~/utils/dates'
import { periodeDeCampagne } from '~/utils/grille-campagne'

/**
 * « Ce que fait la clôture » (UX-E04-F19) : la liste des effets, la réunion (une séance existante, ou créée ici d'un geste par `planifierRevue`, date modifiable ;
 * facultative, Q2), « Revenir » et « Clôturer et acter » (`cloturerCampagne`, ou `cloturerExercice` pour l'annuelle). Le bouton suit `droits.cloturer` du serveur ;
 * le titre de la décision se compose dans la langue. Après la clôture, la page relit l'aperçu (`cloture`) : la décision, le snapshot et la séance sont des liens.
 */
const props = defineProps<{ apercu: ApercuClotureApi; exercice: string; nom: string; court: string; annee: number; motif: string }>()
const emit = defineEmits<{ cloture: []; revenir: [] }>()
const { t, d } = useI18n()
const api = useApiBudget()
const apiInstances = useApiInstances()
const envoi = useEnvoi()
const base = useId()
const annuelle = computed(() => props.apercu.synthese.nature === 'annuelle')
const cloturee = computed(() => props.apercu.cloture !== null)
const seance = ref(props.apercu.cloture?.seance ?? '')
const creee = ref('')
const date = ref(dateVersIsoLocale(new Date()))
const dateValide = computed(() => /^\d{4}-\d{2}-\d{2}$/.test(date.value) && !Number.isNaN(new Date(`${date.value}T12:00:00`).getTime()))
const titreSeance = computed(() => t('budget.cloture.reunion.titre_seance', { date: dateValide.value ? d(new Date(`${date.value}T12:00:00`), 'court') : '' }))
const etapes = computed(() => (annuelle.value
  ? ['snapshot_exercice', 'decision_exercice', 'projetees'].map((e) => t(`budget.cloture.effets_annuelle.${e}`, { annee: props.annee, suivante: props.annee + 1 }))
  : ['snapshot', 'projection', 'reste', 'decision', 'non_retenues'].map((e) => t(`budget.cloture.effets.${e}`, { nom: props.nom, periode: props.court }))))
const restent = computed(() => props.apercu.annuelle?.enCours ?? [])

const creerSeance = async (): Promise<void> => {
  const titre = titreSeance.value
  await envoi.executer(async () => {
    const r = await apiInstances.planifierRevue({ typeInstance: 'comite_dsi', date: date.value, dureeMin: 60, titre })
    const id = r?.id
    if (typeof id === 'string') {
      seance.value = id
      creee.value = t('budget.cloture.reunion.creee', { id, titre })
    }
  })
}
const cloturer = async (): Promise<void> => {
  const titre = annuelle.value ? t('budget.cloture.decision_annuelle', { annee: props.annee }) : t('budget.cloture.decision', { nom: props.nom })
  const { empreinte } = props.apercu
  const ok = await envoi.executer(() => (annuelle.value
    ? api.cloturerExercice(corpsCloture({ exercice: props.exercice }, empreinte, titre, seance.value, props.motif))
    : api.cloturerCampagne(corpsCloture({ campagne: props.apercu.synthese.campagne }, empreinte, titre, seance.value, props.motif))))
  if (ok) emit('cloture')
}
</script>

<template>
  <Carte
    :titre="t(annuelle ? 'budget.cloture.effets_annuelle.titre' : 'budget.cloture.effets.titre')"
    data-testid="cloture-acte"
  >
    <div class="corps">
      <ol class="effets">
        <li
          v-for="(e, i) in etapes"
          :key="i"
        >
          {{ e }}
        </li>
      </ol>
      <p
        v-if="annuelle && restent.length > 0"
        class="alerte"
        data-testid="cloture-restent"
      >
        {{ t('budget.cloture.annuelle.restent', { n: restent.length, liste: restent.map((c) => t(`budget.periode_campagne.${periodeDeCampagne(c) ?? 'annuelle'}`)).join(', ') }, restent.length) }}
      </p>
      <p
        v-if="annuelle && (apercu.annuelle?.jamaisOuvertes.length ?? 0) > 0"
        class="aide"
        data-testid="cloture-jamais"
      >
        {{ t('budget.cloture.annuelle.jamais', { liste: (apercu.annuelle?.jamaisOuvertes ?? []).map((p) => t(`budget.periode_campagne.${p}`)).join(', ') }) }}
      </p>
      <div
        v-if="!cloturee"
        class="reunion"
      >
        <label :for="`${base}-seance`">{{ t('budget.cloture.reunion.libelle') }}</label>
        <div class="champs">
          <ReferenceRecherche
            :id="`${base}-seance`"
            v-model="seance"
            :types="['instance']"
          />
          <template v-if="apercu.droits.creerSeance">
            <label
              class="masque"
              :for="`${base}-date`"
            >{{ t('budget.cloture.reunion.date') }}</label>
            <input
              :id="`${base}-date`"
              v-model="date"
              type="date"
              min="1900-01-01"
              max="9999-12-31"
              data-testid="cloture-date"
            >
            <button
              type="button"
              class="bouton"
              data-testid="creer-seance"
              :disabled="envoi.envoi.value || !dateValide"
              @click="creerSeance"
            >
              {{ t('budget.cloture.reunion.creer', { titre: titreSeance }) }}
            </button>
          </template>
        </div>
        <p
          v-if="creee !== ''"
          role="status"
          class="aide"
        >
          {{ creee }}
        </p>
        <p class="aide">
          {{ t('budget.cloture.reunion.aide') }}
        </p>
      </div>
      <MessageErreur :message="envoi.erreur.value" />
      <div class="boutons">
        <button
          type="button"
          class="bouton"
          data-testid="revenir"
          @click="emit('revenir')"
        >
          {{ t(annuelle ? 'budget.cloture.revenir_projection' : 'budget.cloture.revenir') }}
        </button>
        <button
          v-if="!cloturee"
          type="button"
          class="bouton principal"
          data-testid="cloturer"
          :disabled="!apercu.droits.cloturer || envoi.envoi.value"
          @click="cloturer"
        >
          {{ annuelle ? t('budget.cloture.cloturer_exercice', { annee }) : t('budget.cloture.cloturer') }}
        </button>
      </div>
      <p
        v-if="apercu.cloture"
        class="alerte ok"
        role="status"
        data-testid="cloture-faite"
      >
        <i18n-t
          :keypath="annuelle ? 'budget.cloture.faite_annuelle' : 'budget.cloture.faite'"
          tag="span"
        >
          <template #snapshot>
            <IdLink :id="apercu.cloture.snapshot" />
          </template>
          <template #decision>
            <IdLink :id="apercu.cloture.decision" />
          </template>
          <template #suivante>
            {{ annee + 1 }}
          </template>
        </i18n-t>
        <i18n-t
          v-if="apercu.cloture.seance"
          keypath="budget.cloture.faite_seance"
          tag="span"
          class="seance"
        >
          <template #seance>
            <IdLink :id="apercu.cloture.seance" />
          </template>
        </i18n-t>
      </p>
    </div>
  </Carte>
</template>

<style scoped>
.corps { display: grid; gap: 0.6rem; }
@media (max-width: 56.25rem) { .corps { grid-template-columns: minmax(0, 1fr); } }
.effets { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.35rem; font-size: 0.875rem; }
@media (max-width: 56.25rem) { .effets { grid-template-columns: minmax(0, 1fr); } }
.reunion { display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { .reunion { grid-template-columns: minmax(0, 1fr); } }
.reunion > label { font-weight: 600; font-size: 0.875rem; }
.champs { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.4rem; align-items: center; }
.champs > :first-child { min-width: 0; }
.champs > button { grid-column: 1 / -1; }
.champs :deep(.saisie input) { min-width: 0; width: 100%; box-sizing: border-box; }
.champs input[type='date'] { font: inherit; padding: 0.3rem 0.4rem; border: 1px solid var(--bordure-forte); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.aide { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.boutons { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 0.5rem; }
.bouton { white-space: normal; text-align: left; }
.alerte { margin: 0; padding: 0.5rem 0.7rem; border-radius: var(--rayon-petit); border-left: 3px solid var(--statut-attente); background: var(--surface-douce); font-size: 0.875rem; }
.alerte.ok { border-left-color: var(--statut-conforme); }
.seance { margin-left: 0.3em; }
.masque { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
