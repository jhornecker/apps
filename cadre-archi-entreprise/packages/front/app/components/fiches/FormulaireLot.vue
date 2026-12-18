<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useApiRoadmap } from '~/api/roadmap'
import { decaler, indexTrimestre, partiesTrimestre, trimestreCourant, trimestresProposes } from '~/utils/trimestres'
import { useI18n } from 'vue-i18n'
import ChampsDatesLot from './ChampsDatesLot.vue'
import DependancesFormulaireLot from './DependancesFormulaireLot.vue'
import { TEXTE_NON_RECONNU, valeurDeChamp, type ChoixEquipeApi, type EquipeLueApi } from '~/utils/equipes'
import { compteDuLot, croissanceTaille, type LienLotApi, type LotInitApi } from '~/utils/lots'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Création ou modification d'un lot : titre, livrables, dépendances (vers une initiative entière ou l'un de ses lots) et applications
 * touchées. Les cibles se choisissent par recherche (jamais un ID tapé de mémoire). Le serveur valide et fait foi ; un refus
 * s'affiche dans le formulaire, rien n'est perdu.
 */
const props = defineProps<{ initiative: string; lot?: LotInitApi | undefined; reste?: number | undefined; dureeInitiative?: number | null | undefined; choix?: readonly ChoixEquipeApi[] | undefined; equipeInitiative?: EquipeLueApi | null | undefined; estimationJours?: boolean | undefined; sansLotActif?: boolean | undefined; demarrageInitiative?: string | null | undefined }>()
const emit = defineEmits<{ fait: []; annule: [] }>()
const { t } = useI18n()
const api = useApiRoadmap()
const base = useId()

const titre = ref(props.lot?.titre ?? '')
const livrables = ref(props.lot?.livrables ?? '')
const duree = ref(props.lot?.dureeTrimestres === null || props.lot?.dureeTrimestres === undefined ? '' : String(props.lot.dureeTrimestres))
const demarrage = ref(props.lot?.demarrage ?? '')
const equipe = ref(valeurDeChamp(props.lot?.equipePropre))
const equipeDepart = valeurDeChamp(props.lot?.equipePropre)
const jours = ref(props.lot?.chargeJh === null || props.lot?.chargeJh === undefined ? '' : String(props.lot.chargeJh))
const trimestres = computed(() => {
  const d = props.demarrageInitiative
  // Quatre trimestres avant le chantier restent proposés : un lot peut démarrer plus tôt (le chantier est alors avancé, on le dit avant l'envoi).
  const depart = d ? decaler(d, -4) : undefined
  return trimestresProposes(depart ? { annee: Number(depart.slice(0, 4)), trimestre: Number(depart.slice(6)) } : trimestreCourant(), d ? 16 : 12, [...(d ? [d] : []), ...(demarrage.value === '' ? [] : [demarrage.value])])
})
/** Lot daté avant le chantier : le serveur avance le démarrage de l'initiative à l'enregistrement ; on le dit avant l'envoi. */
const avantChantier = computed(() => demarrage.value !== '' && props.demarrageInitiative !== undefined && props.demarrageInitiative !== null && props.demarrageInitiative !== '' && indexTrimestre(demarrage.value) < indexTrimestre(props.demarrageInitiative))
const trimestreLibelle = computed(() => (demarrage.value === '' ? '' : t('lots.formulaire.trimestre', { n: partiesTrimestre(demarrage.value).trimestre, annee: partiesTrimestre(demarrage.value).annee })))
const liens = ref<LienLotApi[]>(props.lot === undefined ? [] : [...props.lot.liens])
const saisie = computed(() => (/^\d{1,2}$/.test(duree.value.trim()) ? Number(duree.value.trim()) : null))
/** Taille de l'initiative après enregistrement, seulement si elle change (un lot sans taille compte un trimestre, un lot abandonné rien). */
const croissance = computed(() => {
  if (saisie.value === null || props.lot?.statut === 'abandonne') return null
  return croissanceTaille(compteDuLot(props.lot), saisie.value, props.reste, props.dureeInitiative, props.sansLotActif === true)
})
const prendreLeReste = (): void => { duree.value = String(compteDuLot(props.lot) + (props.reste ?? 0)) }
const { envoi, erreur, executer } = useEnvoi()

const dependances = ref<{ retenirEnAttente: () => void } | null>(null)
const enregistrer = async (): Promise<void> => {
  if (envoi.value) return
  erreur.value = ''
  dependances.value?.retenirEnAttente()
  if (titre.value.trim() === '') {
    erreur.value = t('edition.erreur.requis')
    return
  }
  const borne = duree.value.trim()
  if (borne !== '' && (!/^\d{1,2}$/.test(borne) || Number(borne) < 1)) {
    erreur.value = t('lots.formulaire.erreur_duree')
    return
  }
  const joursSaisis = jours.value.trim()
  if (joursSaisis !== '' && !/^\d{1,7}$/.test(joursSaisis)) {
    erreur.value = t('erreur.validation', { champ: t('lots.formulaire.jours') })
    return
  }
  await executer(async () => {
    // L'équipe ne part que si elle a changé (un ancien texte non reconnu reste tel quel) ; les jours estimés que si le serveur les offre.
    const equipeEnvoyee = equipe.value === equipeDepart || equipe.value === TEXTE_NON_RECONNU ? {} : { equipe: equipe.value === '' ? null : equipe.value }
    const commun = { titre: titre.value.trim(), livrables: livrables.value.trim() === '' ? null : livrables.value.trim(), dureeTrimestres: borne === '' ? null : Number(borne), liens: liens.value, demarrage: demarrage.value === '' ? null : demarrage.value, ...equipeEnvoyee, ...(props.estimationJours === true ? { chargeJh: joursSaisis === '' ? null : Number(joursSaisis) } : {}) }
    if (props.lot === undefined) await api.ajouterLot({ initiative: props.initiative, ...commun })
    else await api.modifierLot({ lot: props.lot.id, ...commun })
    emit('fait')
  })
}
</script>

<template>
  <form
    class="formulaire"
    @submit.prevent="enregistrer"
    @keydown.esc="emit('annule')"
  >
    <h3>{{ lot === undefined ? t('lots.formulaire.titre_ajout') : t('lots.formulaire.titre_modif', { id: lot.id }) }}</h3>
    <label :for="`${base}-titre`">{{ t('lots.formulaire.titre') }} *</label>
    <input
      :id="`${base}-titre`"
      v-model="titre"
      type="text"
      maxlength="200"
      required
    >
    <label :for="`${base}-livrables`">{{ t('lots.formulaire.livrables') }}</label>
    <textarea
      :id="`${base}-livrables`"
      v-model="livrables"
      rows="5"
      maxlength="2000"
    />

    <label :for="`${base}-duree`">{{ t('lots.formulaire.duree') }}</label>
    <input
      :id="`${base}-duree`"
      v-model="duree"
      type="text"
      inputmode="numeric"
      maxlength="2"
    >
    <p
      v-if="croissance !== null"
      class="avertissement"
      role="status"
    >
      {{ t('lots.formulaire.croissance', { de: dureeInitiative, vers: croissance }) }}
    </p>
    <button
      v-if="reste !== undefined && reste > 0"
      type="button"
      class="secondaire reste"
      @click="prendreLeReste"
    >
      {{ t('lots.formulaire.prendre_reste', { n: reste }) }}
    </button>

    <ChampsDatesLot
      v-model:demarrage="demarrage"
      v-model:equipe="equipe"
      :trimestres="trimestres"
      :choix="choix ?? []"
      :equipe-initiative="equipeInitiative ?? null"
      :actuelle="lot?.equipePropre ?? null"
    />
    <p
      v-if="avantChantier"
      class="alerte-avant"
      role="status"
      data-testid="lot-avant-chantier"
    >
      {{ t('lots.formulaire.avant_chantier', { trimestre: trimestreLibelle }) }}
    </p>
    <div
      v-if="estimationJours"
      class="jours"
    >
      <label :for="`${base}-jours`">{{ t('lots.formulaire.jours') }}</label>
      <input
        :id="`${base}-jours`"
        v-model="jours"
        type="text"
        inputmode="numeric"
        :aria-describedby="`${base}-jours-aide`"
      >
      <span
        :id="`${base}-jours-aide`"
        class="aide-champ"
      >{{ t('lots.formulaire.jours_aide') }}</span>
    </div>

    <DependancesFormulaireLot
      ref="dependances"
      v-model="liens"
      :lot="lot?.id"
    />

    <MessageErreur
      :message="erreur"
    />
    <div class="actions">
      <button
        type="submit"
        :disabled="envoi"
      >
        {{ t('lots.formulaire.enregistrer') }}
      </button>
      <button
        type="button"
        class="secondaire"
        @click="emit('annule')"
      >
        {{ t('lots.formulaire.annuler') }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.alerte-avant { margin: 0; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 16%, var(--surface)); color: var(--texte); font-size: 0.875rem; }
.formulaire { display: grid; gap: 0.5rem; padding: 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); }
@media (max-width: 56.25rem) { .formulaire { grid-template-columns: minmax(0, 1fr); } }
h3 { margin: 0; }
input, textarea, select { font: inherit; padding: 0.4rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); width: 100%; }
fieldset { display: grid; gap: 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); padding: 0.75rem; }
@media (max-width: 56.25rem) { fieldset { grid-template-columns: minmax(0, 1fr); } }
.liens { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.25rem; }
@media (max-width: 56.25rem) { .liens { grid-template-columns: minmax(0, 1fr); } }
.liens li { display: flex; justify-content: space-between; gap: 0.5rem; align-items: center; }
.actions { display: flex; gap: 0.5rem; }
button { font: inherit; padding: 0.4rem 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire, .liens button { background: var(--surface); color: var(--couleur-accent); }
button:disabled { opacity: 0.6; cursor: default; }
.avertissement { margin: 0; color: color-mix(in srgb, var(--statut-attente) 70%, var(--texte)); }
.reste { justify-self: start; }
.jours { display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { .jours { grid-template-columns: minmax(0, 1fr); } }
.jours label, .aide-champ { color: var(--texte-secondaire); font-size: 0.8125rem; }
.erreur { margin: 0; }
</style>
