<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ReferenceRecherche from '~/components/socle/ReferenceRecherche.vue'
import type { EditeurSchemaEtat } from '~/composables/useEditeurSchema'
import { MODES_ECHANGE } from '~/utils/editeur-schema'
import type { Reference } from '~/utils/references'
import type { Niveau } from '~/utils/schemas'

/** Panneau de droite de l'éditeur : propriétés de la boîte ou du flux choisi, nouveau flux, proposition de mise en page de l'assistant. */
const props = defineProps<{ editeur: EditeurSchemaEtat; niveau: Niveau; meta: string; consigne: string }>()
const emit = defineEmits<{ 'update:consigne': [v: string] }>()
const { t } = useI18n()
const e = props.editeur

const boite = computed(() => (e.selection.value?.genre === 'boite' ? e.courant.value.elements.find((x) => x.cle === (e.selection.value as { cle: string }).cle) ?? null : null))
const flux = computed(() => (e.selection.value?.genre === 'flux' ? { r: e.courant.value.relations[(e.selection.value as { index: number }).index], index: (e.selection.value as { index: number }).index } : null))
const nouveau = computed(() => (e.selection.value?.genre === 'nouveau_flux' ? e.selection.value : null))
const nom = (cle: string): string => e.courant.value.elements.find((x) => x.cle === cle)?.nom || t('schemas.editeur.sans_nom')

const brouillon = ref({ libelle: '', technologie: '', mode: 'synchrone' })
const refus = ref('')
watch(nouveau, () => { brouillon.value = { libelle: '', technologie: '', mode: 'synchrone' }; refus.value = '' })
const ajouter = (): void => {
  if (nouveau.value === null) return
  const code = e.ajouterFlux({ de: nouveau.value.de, vers: nouveau.value.vers, libelle: brouillon.value.libelle, technologie: brouillon.value.technologie }, brouillon.value.mode)
  refus.value = code === null ? '' : t(`schemas.editeur.erreur.${code}`)
}
const lie = (r: Reference): void => {
  if (boite.value === null) return
  e.majBoite(boite.value.cle, { application: r.id, ...(boite.value.nom.trim() === '' ? { nom: r.titre } : {}) })
}
const delier = (): void => { if (boite.value !== null) e.majBoite(boite.value.cle, { application: null }) }
const typesChoix = computed(() => e.typesPermis.filter((x) => x !== 'systeme' || boite.value?.type === 'systeme'))
const peutLier = computed(() => boite.value !== null && boite.value.type !== 'personne')
</script>

<template>
  <aside
    class="panneau"
    :aria-label="t('schemas.editeur.panneau')"
  >
    <template v-if="e.proposition.value">
      <h3>{{ t('schemas.editeur.ia.titre') }}</h3>
      <p class="aide">
        {{ t('schemas.editeur.ia.aide') }}
      </p>
      <label>
        <span>{{ t('schemas.editeur.ia.consigne') }}</span>
        <input
          :value="consigne"
          type="text"
          maxlength="200"
          :placeholder="t('schemas.editeur.ia.consigne_exemple')"
          @input="emit('update:consigne', ($event.target as HTMLInputElement).value)"
        >
      </label>
      <p
        v-if="e.proposition.value.refusee"
        role="alert"
        class="refus"
      >
        {{ t('schemas.editeur.ia.refusee') }}
      </p>
      <template v-else>
        <h4>{{ t('schemas.editeur.ia.fait') }}</h4>
        <p>{{ t(`schemas.editeur.ia.fait_${String(e.proposition.value.variante)}`) }}</p>
        <h4>{{ t('schemas.editeur.ia.intact') }}</h4>
        <p>{{ t('schemas.editeur.ia.intact_texte') }}</p>
      </template>
      <p class="boutons">
        <button
          type="button"
          class="bouton principal"
          :disabled="!!e.proposition.value.refusee"
          @click="e.appliquerProposition()"
        >
          {{ t('schemas.editeur.ia.appliquer') }}
        </button>
        <button
          type="button"
          class="bouton"
          @click="e.proposerMiseEnPage(e.proposition.value?.variante === 0 ? 1 : 0)"
        >
          {{ t('schemas.editeur.ia.autre') }}
        </button>
        <button
          type="button"
          class="bouton"
          @click="e.refuserProposition()"
        >
          {{ t('schemas.editeur.ia.refuser') }}
        </button>
      </p>
      <p class="aide">
        {{ t('schemas.editeur.ia.sans_assistant') }}
      </p>
    </template>

    <template v-else-if="nouveau">
      <h3>{{ t('schemas.editeur.nouveau_flux') }}</h3>
      <p class="aide">
        {{ t('schemas.editeur.de_vers', { de: nom(nouveau.de), vers: nom(nouveau.vers) }) }}
      </p>
      <label><span>{{ t('schemas.editeur.libelle') }}</span><input
        v-model="brouillon.libelle"
        type="text"
        maxlength="80"
      ></label>
      <label><span>{{ t('schemas.editeur.technologie') }}</span><input
        v-model="brouillon.technologie"
        type="text"
        maxlength="60"
      ></label>
      <label>
        <span>{{ t('schemas.editeur.mode') }}</span>
        <select v-model="brouillon.mode">
          <option
            v-for="m in MODES_ECHANGE"
            :key="m"
            :value="m"
          >{{ t(`schemas.editeur.modes.${m}`) }}</option>
        </select>
      </label>
      <p class="aide">
        {{ t('schemas.editeur.mode_aide') }}
      </p>
      <p
        v-if="refus"
        role="alert"
        class="refus"
      >
        {{ refus }}
      </p>
      <p class="boutons">
        <button
          type="button"
          class="bouton principal"
          @click="ajouter"
        >
          {{ t('schemas.editeur.ajouter_flux') }}
        </button>
        <button
          type="button"
          class="bouton"
          @click="e.selection.value = null"
        >
          {{ t('action.annuler') }}
        </button>
      </p>
    </template>

    <template v-else-if="boite">
      <h3>{{ boite.nom || t('schemas.editeur.sans_nom') }}</h3>
      <p class="aide">
        {{ t('schemas.editeur.boite_type', { type: t(`schemas.type.${boite.type}`) }) }}
      </p>
      <label><span>{{ t('schemas.editeur.nom') }}</span><input
        :value="boite.nom"
        type="text"
        maxlength="80"
        @change="e.majBoite(boite.cle, { nom: ($event.target as HTMLInputElement).value.trim() })"
      ></label>
      <label><span>{{ t('schemas.editeur.description') }}</span><input
        :value="boite.description"
        type="text"
        maxlength="240"
        @change="e.majBoite(boite.cle, { description: ($event.target as HTMLInputElement).value.trim() })"
      ></label>
      <label>
        <span>{{ t('schemas.editeur.type') }}</span>
        <select
          :value="boite.type"
          @change="e.majBoite(boite.cle, { type: ($event.target as HTMLSelectElement).value, ...(($event.target as HTMLSelectElement).value === 'personne' ? { application: null } : {}) })"
        >
          <option
            v-for="x in typesChoix"
            :key="x"
            :value="x"
          >{{ t(`schemas.type.${x}`) }}</option>
        </select>
      </label>
      <template v-if="peutLier">
        <label :for="`ref-${boite.cle}`">{{ t('schemas.editeur.application') }}</label>
        <ReferenceRecherche
          :id="`ref-${boite.cle}`"
          :model-value="boite.application ?? ''"
          :types="['application']"
          @selectionne="lie"
          @update:model-value="(v: string) => { if (v === '') delier() }"
        />
        <p class="aide">
          {{ boite.application ? t('schemas.editeur.lie', { id: boite.application }) : t('schemas.editeur.libre') }}
        </p>
      </template>
      <p class="boutons">
        <button
          type="button"
          class="bouton"
          @click="e.supprimerSelection()"
        >
          {{ t('schemas.editeur.supprimer_boite') }}
        </button>
      </p>
    </template>

    <template v-else-if="flux?.r">
      <h3>{{ t('schemas.editeur.flux') }}</h3>
      <p class="aide">
        {{ t('schemas.editeur.de_vers', { de: nom(flux.r.de), vers: nom(flux.r.vers) }) }}
      </p>
      <label><span>{{ t('schemas.editeur.libelle') }}</span><input
        :value="flux.r.libelle"
        type="text"
        maxlength="80"
        @change="e.majFlux(flux.index, { libelle: ($event.target as HTMLInputElement).value.trim() })"
      ></label>
      <label><span>{{ t('schemas.editeur.technologie') }}</span><input
        :value="flux.r.technologie"
        type="text"
        maxlength="60"
        @change="e.majFlux(flux.index, { technologie: ($event.target as HTMLInputElement).value.trim() })"
      ></label>
      <label>
        <span>{{ t('schemas.editeur.mode') }}</span>
        <select
          :value="flux.r.mode"
          @change="e.majFlux(flux.index, { mode: ($event.target as HTMLSelectElement).value })"
        >
          <option
            v-for="m in MODES_ECHANGE"
            :key="m"
            :value="m"
          >{{ t(`schemas.editeur.modes.${m}`) }}</option>
        </select>
      </label>
      <p class="boutons">
        <button
          type="button"
          class="bouton"
          @click="e.supprimerSelection()"
        >
          {{ t('schemas.editeur.supprimer_flux') }}
        </button>
      </p>
    </template>

    <template v-else>
      <template v-if="e.face.value === 'cible' && e.ecart.value">
        <h3>{{ t('schemas.editeur.ecart.titre') }}</h3>
        <p class="aide">
          {{ t('schemas.editeur.ecart.aide') }}
        </p>
        <ul class="ecart">
          <li>{{ t('schemas.editeur.ecart.ajoutes', { n: e.ecart.value.ajoutes.length }) }}</li>
          <li>{{ t('schemas.editeur.ecart.retires', { n: e.ecart.value.retires.length }) }}</li>
          <li>{{ t('schemas.editeur.ecart.flux', { n: e.ecart.value.flux }) }}</li>
        </ul>
        <p class="aide">
          {{ t('schemas.editeur.ecart.simule') }}
        </p>
      </template>
      <template v-else>
        <h3>{{ t('schemas.editeur.rien') }}</h3>
        <p class="aide">
          {{ t('schemas.editeur.rien_aide') }}
        </p>
        <h4>{{ t('schemas.editeur.version') }}</h4>
        <p>{{ meta }}</p>
      </template>
    </template>
  </aside>
</template>

<style scoped>
.panneau { display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 0.5rem; padding: 1rem; border-inline-start: 1px solid var(--bordure); background: var(--surface); font-size: 0.875rem; overflow-y: auto; }
h3 { margin: 0; font-size: 1rem; }
h4 { margin: 0.5rem 0 0; font-size: 0.875rem; }
p { margin: 0; }
.aide { color: var(--texte-secondaire); font-size: 0.8125rem; }
label { display: grid; gap: 0.25rem; font-weight: 600; }
input, select { font: inherit; padding: 0.4rem 0.55rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.boutons { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.5rem; }
.refus { color: var(--statut-ecart); font-weight: 600; }
.ecart { margin: 0; padding-inline-start: 1.1rem; }
</style>
