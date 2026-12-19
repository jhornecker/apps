<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import ChoixDependance from '~/components/dependances/ChoixDependance.vue'
import ReferenceRecherche from '~/components/socle/ReferenceRecherche.vue'
import type { LienLotApi } from '~/utils/lots'

/** Dépendances (vers une initiative entière ou l'un de ses lots) et applications touchées d'un lot, éditées dans le formulaire ; le serveur valide à l'enregistrement. */
const liens = defineModel<LienLotApi[]>({ required: true })
defineProps<{ lot?: string | undefined }>()
const { t, te } = useI18n()
const base = useId()

// Nouvelle dépendance
const initiativeCible = ref('')
const cible = ref('')
const nature = ref('fin_debut')
const criticite = ref('bloquante')
const justification = ref('')
const cibleRetenue = computed(() => (cible.value === '' ? initiativeCible.value : cible.value))
const ajouterDependance = (): void => {
  if (initiativeCible.value === '') return
  const c = cibleRetenue.value
  if (liens.value.some((l) => l.type === 'depend_de' && l.cible === c)) return
  liens.value = [...liens.value, { type: 'depend_de', cible: c, nature: nature.value, criticite: criticite.value, justification: justification.value.trim() === '' ? null : justification.value.trim(), livrableAttendu: null }]
  initiativeCible.value = ''
  justification.value = ''
}

// Nouvelle application touchée (déclarée plus bas) : `retenirEnAttente` l'ajoute aussi.
const application = ref('')
const natureTouche = ref('modifie')
const ajouterApplication = (): void => {
  if (application.value === '' || liens.value.some((l) => l.type === 'touche' && l.cible === application.value)) return
  liens.value = [...liens.value, { type: 'touche', cible: application.value, nature: natureTouche.value }]
  application.value = ''
}
/**
 * Retient ce qui est choisi mais pas encore ajouté (initiative ou application sélectionnée sans clic sur « Ajouter ») : appelé par le formulaire
 * juste avant l'enregistrement, pour qu'une dépendance choisie ne soit jamais perdue en silence (5e passe Haiku, C4).
 */
const retenirEnAttente = (): void => {
  ajouterDependance()
  ajouterApplication()
}
defineExpose({ retenirEnAttente })
const retirer = (l: LienLotApi): void => {
  liens.value = liens.value.filter((x) => x !== l)
}
</script>

<template>
  <div class="liens-lot">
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
      <ChoixDependance
        v-model:initiative="initiativeCible"
        v-model:lot="cible"
        :libelle="t('lots.formulaire.dependance_initiative')"
        :exclure="lot"
      />
      <template v-if="initiativeCible !== ''">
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
  </div>
</template>

<style scoped>
.liens-lot { display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .liens-lot { grid-template-columns: minmax(0, 1fr); } }
input, select { font: inherit; padding: 0.4rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); width: 100%; }
fieldset { display: grid; gap: 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); padding: 0.75rem; }
@media (max-width: 56.25rem) { fieldset { grid-template-columns: minmax(0, 1fr); } }
.liens { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.25rem; }
@media (max-width: 56.25rem) { .liens { grid-template-columns: minmax(0, 1fr); } }
.liens li { display: flex; justify-content: space-between; gap: 0.5rem; align-items: center; }
button { font: inherit; padding: 0.4rem 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire, .liens button { background: var(--surface); color: var(--couleur-accent); }
</style>
