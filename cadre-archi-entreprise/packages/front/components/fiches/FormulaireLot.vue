<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ReferenceRecherche from '~/components/socle/ReferenceRecherche.vue'
import { lireErreurApi } from '~/utils/actions'
import type { LienLotApi, LotInitApi } from '~/utils/lots'

/**
 * Création ou modification d'un lot : titre, livrables, dépendances (vers une initiative entière ou l'un de ses lots) et applications
 * touchées. Les cibles se choisissent par recherche (jamais un ID tapé de mémoire). Le serveur valide et fait foi ; un refus
 * s'affiche dans le formulaire, rien n'est perdu.
 */
const props = defineProps<{ initiative: string; lot?: LotInitApi | undefined; reste?: number | undefined; dureeInitiative?: number | null | undefined }>()
const emit = defineEmits<{ fait: []; annule: [] }>()
const { t, te } = useI18n()
const api = useApi()
const base = useId()

const titre = ref(props.lot?.titre ?? '')
const livrables = ref(props.lot?.livrables ?? '')
const duree = ref(props.lot?.dureeTrimestres === null || props.lot?.dureeTrimestres === undefined ? '' : String(props.lot.dureeTrimestres))
const liens = ref<LienLotApi[]>(props.lot === undefined ? [] : [...props.lot.liens])
const propre = computed(() => props.lot?.dureeTrimestres ?? 0)
const saisie = computed(() => (/^\d{1,2}$/.test(duree.value.trim()) ? Number(duree.value.trim()) : null))
/** Taille de l'initiative après enregistrement, si elle doit grandir pour contenir ce lot. */
const croissance = computed(() => {
  if (saisie.value === null || props.reste === undefined || props.dureeInitiative === null || props.dureeInitiative === undefined) return null
  const manque = saisie.value - propre.value - props.reste
  return manque > 0 ? props.dureeInitiative + manque : null
})
const prendreLeReste = (): void => { duree.value = String(propre.value + (props.reste ?? 0)) }
const erreur = ref('')
const envoi = ref(false)

// Nouvelle dépendance
const initiativeCible = ref('')
const lotsCible = ref<readonly { id: string; titre: string }[]>([])
const cible = ref('')
const nature = ref('fin_debut')
const criticite = ref('bloquante')
const justification = ref('')
watch(initiativeCible, async (id) => {
  cible.value = ''
  lotsCible.value = []
  if (id === '') return
  try {
    const lots = await api.lire<{ id: string; titre: string }[]>(`lots?initiative=${encodeURIComponent(id)}`)
    lotsCible.value = lots.filter((l) => l.id !== props.lot?.id)
  } catch {
    lotsCible.value = []
  }
})
const cibleRetenue = computed(() => (cible.value === '' ? initiativeCible.value : cible.value))
const ajouterDependance = (): void => {
  if (initiativeCible.value === '') return
  const c = cibleRetenue.value
  if (liens.value.some((l) => l.type === 'depend_de' && l.cible === c)) return
  liens.value = [...liens.value, { type: 'depend_de', cible: c, nature: nature.value, criticite: criticite.value, justification: justification.value.trim() === '' ? null : justification.value.trim(), livrableAttendu: null }]
  initiativeCible.value = ''
  justification.value = ''
}

// Nouvelle application touchée
const application = ref('')
const natureTouche = ref('modifie')
const ajouterApplication = (): void => {
  if (application.value === '' || liens.value.some((l) => l.type === 'touche' && l.cible === application.value)) return
  liens.value = [...liens.value, { type: 'touche', cible: application.value, nature: natureTouche.value }]
  application.value = ''
}
const retirer = (l: LienLotApi): void => {
  liens.value = liens.value.filter((x) => x !== l)
}

const enregistrer = async (): Promise<void> => {
  if (envoi.value) return
  erreur.value = ''
  if (titre.value.trim() === '') {
    erreur.value = t('edition.erreur.requis')
    return
  }
  const borne = duree.value.trim()
  if (borne !== '' && !/^\d{1,2}$/.test(borne)) {
    erreur.value = t('erreur.validation', { champ: 'dureeTrimestres' })
    return
  }
  envoi.value = true
  try {
    const commun = { titre: titre.value.trim(), livrables: livrables.value.trim() === '' ? null : livrables.value.trim(), dureeTrimestres: borne === '' ? null : Number(borne), liens: liens.value }
    if (props.lot === undefined) await api.ecrire('commandes/ajouterLot', 'POST', { initiative: props.initiative, ...commun })
    else await api.ecrire('commandes/modifierLot', 'POST', { lot: props.lot.id, ...commun })
    emit('fait')
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
  } finally {
    envoi.value = false
  }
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

    <fieldset>
      <legend>{{ t('lots.formulaire.dependances') }}</legend>
      <ul
        v-if="liens.some((l) => l.type === 'depend_de')"
        class="liens"
      >
        <template
          v-for="l in liens"
          :key="`${l.type}-${l.cible}`"
        >
          <li v-if="l.type === 'depend_de'">
            <span>{{ l.cible }} · {{ te(`lots.nature.${l.nature}`) ? t(`lots.nature.${l.nature}`) : l.nature }} · {{ te(`lots.criticite.${l.criticite}`) ? t(`lots.criticite.${l.criticite}`) : l.criticite }}</span>
            <button
              type="button"
              :aria-label="t('lots.formulaire.dependance_retirer', { cible: l.cible })"
              @click="retirer(l)"
            >
              <span aria-hidden="true">{{ t('lots.formulaire.croix') }}</span>
            </button>
          </li>
        </template>
      </ul>
      <label :for="`${base}-ini`">{{ t('lots.formulaire.dependance_initiative') }}</label>
      <ReferenceRecherche
        :id="`${base}-ini`"
        v-model="initiativeCible"
        :types="['initiative']"
      />
      <template v-if="initiativeCible !== ''">
        <label :for="`${base}-cible`">{{ t('lots.formulaire.dependance_cible') }}</label>
        <select
          :id="`${base}-cible`"
          v-model="cible"
        >
          <option value="">
            {{ t('lots.formulaire.dependance_entiere') }}
          </option>
          <option
            v-for="o in lotsCible"
            :key="o.id"
            :value="o.id"
          >
            {{ o.id }} · {{ o.titre }}
          </option>
        </select>
        <label :for="`${base}-nature`">{{ t('lots.formulaire.dependance_nature') }}</label>
        <select
          :id="`${base}-nature`"
          v-model="nature"
        >
          <option
            v-for="n in ['fin_debut', 'debut_debut', 'livrable']"
            :key="n"
            :value="n"
          >
            {{ t(`lots.nature.${n}`) }}
          </option>
        </select>
        <label :for="`${base}-crit`">{{ t('lots.formulaire.dependance_criticite') }}</label>
        <select
          :id="`${base}-crit`"
          v-model="criticite"
        >
          <option
            v-for="c in ['bloquante', 'souhaitable']"
            :key="c"
            :value="c"
          >
            {{ t(`lots.criticite.${c}`) }}
          </option>
        </select>
        <label :for="`${base}-just`">{{ t('lots.formulaire.dependance_justification') }}</label>
        <input
          :id="`${base}-just`"
          v-model="justification"
          type="text"
          maxlength="1000"
        >
        <button
          type="button"
          class="secondaire"
          @click="ajouterDependance"
        >
          {{ t('lots.formulaire.dependance_valider') }}
        </button>
      </template>
    </fieldset>

    <fieldset>
      <legend>{{ t('lots.formulaire.applications') }}</legend>
      <ul
        v-if="liens.some((l) => l.type === 'touche')"
        class="liens"
      >
        <template
          v-for="l in liens"
          :key="`${l.type}-${l.cible}`"
        >
          <li v-if="l.type === 'touche'">
            <span>{{ l.cible }} · {{ te(`lots.nature.${l.nature}`) ? t(`lots.nature.${l.nature}`) : l.nature }}</span>
            <button
              type="button"
              :aria-label="t('lots.formulaire.application_retirer', { cible: l.cible })"
              @click="retirer(l)"
            >
              <span aria-hidden="true">{{ t('lots.formulaire.croix') }}</span>
            </button>
          </li>
        </template>
      </ul>
      <label :for="`${base}-app`">{{ t('lots.formulaire.application_ajouter') }}</label>
      <ReferenceRecherche
        :id="`${base}-app`"
        v-model="application"
        :types="['application']"
      />
      <template v-if="application !== ''">
        <label :for="`${base}-natapp`">{{ t('lots.formulaire.application_nature') }}</label>
        <select
          :id="`${base}-natapp`"
          v-model="natureTouche"
        >
          <option
            v-for="n in ['cree', 'modifie', 'decommissionne']"
            :key="n"
            :value="n"
          >
            {{ t(`lots.nature.${n}`) }}
          </option>
        </select>
        <button
          type="button"
          class="secondaire"
          @click="ajouterApplication"
        >
          {{ t('lots.formulaire.dependance_valider') }}
        </button>
      </template>
    </fieldset>

    <p
      v-if="erreur"
      class="erreur"
      role="alert"
    >
      {{ erreur }}
    </p>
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
.formulaire { display: grid; gap: 0.5rem; padding: 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); }
h3 { margin: 0; }
input, textarea, select { font: inherit; padding: 0.4rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); width: 100%; }
fieldset { display: grid; gap: 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); padding: 0.75rem; }
.liens { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.25rem; }
.liens li { display: flex; justify-content: space-between; gap: 0.5rem; align-items: center; }
.actions { display: flex; gap: 0.5rem; }
button { font: inherit; padding: 0.4rem 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire, .liens button { background: var(--surface); color: var(--couleur-accent); }
button:disabled { opacity: 0.6; cursor: default; }
.avertissement { margin: 0; color: color-mix(in srgb, var(--statut-attente) 70%, var(--texte)); }
.reste { justify-self: start; }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
</style>
