<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { EditeurSchemaEtat } from '~/composables/useEditeurSchema'
import RechercheApplication from '~/components/schemas/RechercheApplication.vue'
import { ecartVide, type Calque, type DonneesCalque } from '~/utils/editeur-schema'
import type { Reference } from '~/utils/references'
import { MODES_ECHANGE, type FluxNommeApi, type ModeEchangeApi, type Niveau } from '~/utils/schemas'

/** Panneau de droite de l'éditeur : propriétés de la boîte ou du flux choisi, nouveau flux, proposition de mise en page de l'assistant. */
const props = defineProps<{ editeur: EditeurSchemaEtat; niveau: Niveau; meta: string; consigne: string; calque: Calque; details: Readonly<Record<string, DonneesCalque>>; erreurIa: string }>()
const emit = defineEmits<{ 'update:consigne': [v: string]; autre: [] }>()
const { t } = useI18n()
const e = props.editeur

const boite = computed(() => (e.selection.value?.genre === 'boite' ? e.courant.value.elements.find((x) => x.cle === (e.selection.value as { cle: string }).cle) ?? null : null))
const flux = computed(() => (e.selection.value?.genre === 'flux' ? { r: e.courant.value.relations[(e.selection.value as { index: number }).index], index: (e.selection.value as { index: number }).index } : null))
const nouveau = computed(() => (e.selection.value?.genre === 'nouveau_flux' ? e.selection.value : null))
const nom = (cle: string): string => e.courant.value.elements.find((x) => x.cle === cle)?.nom || t('schemas.editeur.sans_nom')

/** Un nouveau flux n'a pas de mode imposé : « non précisé » (valeur vide) tant que l'architecte ne choisit pas. */
const modeDe = (v: string): ModeEchangeApi | null => MODES_ECHANGE.find((m) => m === v) ?? null
const brouillon = ref({ libelle: '', technologie: '', mode: '' })
const refus = ref('')
const champLibelle = ref<HTMLInputElement | null>(null)
// Le flux tracé attend son libellé : le curseur y va tout de suite, sinon le tracé semble perdu.
watch(nouveau, (n) => {
  brouillon.value = { libelle: '', technologie: '', mode: '' }
  refus.value = ''
  if (n !== null) void nextTick(() => champLibelle.value?.focus())
})
const ajouter = (): void => {
  if (nouveau.value === null) return
  const code = e.ajouterFlux({ de: nouveau.value.de, vers: nouveau.value.vers, libelle: brouillon.value.libelle, technologie: brouillon.value.technologie }, modeDe(brouillon.value.mode))
  refus.value = code === null ? '' : t(`schemas.editeur.erreur.${code}`)
}
const lie = (r: Reference): void => {
  if (boite.value === null) return
  e.majBoite(boite.value.cle, { application: r.id, nom: r.titre })
}
const delier = (): void => { if (boite.value !== null) e.majBoite(boite.value.cle, { application: null }) }
const libre = (v: string): void => { if (boite.value !== null) e.majBoite(boite.value.cle, { nom: v, application: null }) }
const noms = (l: readonly { nom: string }[]): string => l.map((x) => x.nom).join(', ')
const ecritFlux = (r: FluxNommeApi): string => t('schemas.editeur.de_vers', { de: r.deNom, vers: r.versNom })
const typesChoix = computed(() => e.typesPermis.filter((x) => x !== 'systeme' || boite.value?.type === 'systeme'))
const peutLier = computed(() => boite.value !== null && boite.value.type !== 'personne')
const titreLie = computed(() => (boite.value?.application ? (props.details[boite.value.application]?.titre ?? boite.value.nom) : ''))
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
        <textarea
          :value="consigne"
          rows="2"
          maxlength="500"
          :placeholder="t('schemas.editeur.ia.consigne_exemple')"
          @input="emit('update:consigne', ($event.target as HTMLTextAreaElement).value)"
        />
      </label>
      <p
        v-if="erreurIa"
        role="alert"
        class="refus"
      >
        {{ erreurIa }}
      </p>
      <template v-if="e.proposition.value">
        <h4>{{ t('schemas.editeur.ia.fait') }}</h4>
        <p>
          <span class="etiq-assistant">{{ t(e.proposition.value.degrade ? 'schemas.editeur.ia.degrade' : 'schemas.editeur.ia.assistant') }}</span>
          {{ e.proposition.value.degrade ? t('schemas.editeur.ia.degrade_texte') : e.proposition.value.explication }}
        </p>
        <h4>{{ t('schemas.editeur.ia.intact') }}</h4>
        <p>{{ t('schemas.editeur.ia.intact_texte') }}</p>
      </template>
      <p class="boutons">
        <button
          type="button"
          class="bouton principal"
          :disabled="e.enCours.value"
          @click="e.appliquerProposition()"
        >
          {{ t('schemas.editeur.ia.appliquer') }}
        </button>
        <button
          type="button"
          class="bouton"
          :disabled="e.enCours.value"
          @click="emit('autre')"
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
        ref="champLibelle"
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
          <option value="">
            {{ t('schemas.editeur.mode_non_precise') }}
          </option>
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
      <h4>{{ t('schemas.editeur.libelle_complet') }}</h4>
      <p>{{ t('schemas.editeur.libelle_complet_aide') }}</p>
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
      <label :for="`nom-${boite.cle}`"><span>{{ t('schemas.editeur.nom') }}</span></label>
      <RechercheApplication
        :id="`nom-${boite.cle}`"
        :model-value="boite.nom"
        :libre="peutLier"
        :details="details"
        :etiquette="t('schemas.editeur.nom')"
        @texte="(v: string) => e.majBoite(boite!.cle, { nom: v.trim() })"
        @choisi="lie"
        @libre="libre"
      />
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
        <h4>{{ t('schemas.editeur.application') }}</h4>
        <p
          v-if="boite.application"
          class="carte-lien"
        >
          <span>{{ boite.application }} · {{ titreLie }}</span>
          <span class="puce">{{ t('schemas.editeur.lie_puce') }}</span>
        </p>
        <p
          v-else
          class="aide"
        >
          {{ t('schemas.editeur.libre') }}
        </p>
        <label>
          <span>{{ t('schemas.editeur.technologies') }}</span>
          <input
            :value="boite.technologies ?? ''"
            type="text"
            maxlength="80"
            @change="e.majBoite(boite.cle, { technologies: ($event.target as HTMLInputElement).value.trim() })"
          >
        </label>
        <p
          v-if="boite.application"
          class="aide"
        >
          {{ t('schemas.editeur.lie_aide') }}
          <a
            :href="`/fiches/${boite.application}`"
            target="_blank"
            rel="noopener"
          >{{ t('schemas.editeur.ouvrir_fiche') }}</a>
          <button
            type="button"
            class="delier"
            @click="delier"
          >
            {{ t('schemas.editeur.delier') }}
          </button>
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
          :value="flux.r.mode ?? ''"
          @change="e.majFlux(flux.index, { mode: modeDe(($event.target as HTMLSelectElement).value) })"
        >
          <option value="">
            {{ t('schemas.editeur.mode_non_precise') }}
          </option>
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
          <li v-if="e.ecart.value.boitesAjoutees.length > 0">
            <span class="puce ok">{{ t('schemas.editeur.ecart.plus', { n: e.ecart.value.boitesAjoutees.length }) }}</span>
            {{ t('schemas.editeur.ecart.ajoutes', { noms: noms(e.ecart.value.boitesAjoutees) }, e.ecart.value.boitesAjoutees.length) }}
          </li>
          <li v-if="e.ecart.value.boitesRetirees.length > 0">
            <span class="puce ko">{{ t('schemas.editeur.ecart.moins', { n: e.ecart.value.boitesRetirees.length }) }}</span>
            {{ t('schemas.editeur.ecart.retires', { noms: noms(e.ecart.value.boitesRetirees) }, e.ecart.value.boitesRetirees.length) }}
          </li>
          <li v-if="e.ecart.value.boitesModifiees.length > 0">
            <span class="puce">{{ t('schemas.editeur.ecart.modifie', { n: e.ecart.value.boitesModifiees.length }) }}</span>
            {{ t('schemas.editeur.ecart.modifiees', { noms: noms(e.ecart.value.boitesModifiees) }, e.ecart.value.boitesModifiees.length) }}
          </li>
          <li
            v-for="(r, i) in e.ecart.value.fluxAjoutes"
            :key="`fa${String(i)}`"
          >
            <span class="puce ok">{{ t('schemas.editeur.ecart.plus', { n: 1 }) }}</span>
            {{ t('schemas.editeur.ecart.flux_ajoute', { flux: ecritFlux(r) }) }}
          </li>
          <li
            v-for="(r, i) in e.ecart.value.fluxRetires"
            :key="`fr${String(i)}`"
          >
            <span class="puce ko">{{ t('schemas.editeur.ecart.moins', { n: 1 }) }}</span>
            {{ t('schemas.editeur.ecart.flux_retire', { flux: ecritFlux(r) }) }}
          </li>
          <li
            v-for="(m, i) in e.ecart.value.fluxModifies"
            :key="`fm${String(i)}`"
          >
            <span class="puce">{{ t('schemas.editeur.ecart.modifie', { n: 1 }) }}</span>
            {{ t('schemas.editeur.ecart.flux_modifie', { flux: ecritFlux(m.apres) }) }}
          </li>
          <li v-if="ecartVide(e.ecart.value)">
            {{ t('schemas.editeur.ecart.aucun') }}
          </li>
        </ul>
        <template v-if="calque !== 'aucun'">
          <h4>{{ t('schemas.editeur.ecart.calque', { calque: t(`schemas.editeur.calques.${calque}`) }) }}</h4>
          <p>{{ t(`schemas.editeur.ecart.calque_${calque}`) }}</p>
        </template>
        <h4>{{ t('schemas.editeur.ecart.autres') }}</h4>
        <p>{{ t('schemas.editeur.ecart.autres_texte') }}</p>
        <p class="aide">
          {{ t('schemas.editeur.ecart.calques_aide') }}
        </p>
      </template>
      <template v-else>
        <h3>
          {{ t('schemas.editeur.rien') }}
        </h3>
        <p class="aide">
          {{ t('schemas.editeur.rien_aide') }}
        </p>
        <h4>{{ t('schemas.editeur.fait_editeur') }}</h4>
        <ul class="liste-fait">
          <li
            v-for="i in [0, 1, 2]"
            :key="i"
          >
            {{ t(`schemas.editeur.fait_liste.${String(i)}`) }}
          </li>
        </ul>
        <h4>{{ t('schemas.editeur.version') }}</h4>
        <p>{{ meta }}</p>
      </template>
    </template>
  </aside>
</template>

<style scoped>
.panneau { display: grid; align-content: start; gap: 0.5rem; padding: 1rem; border-inline-start: 1px solid var(--bordure); background: var(--surface); font-size: 0.875rem; overflow-y: auto; }
@media (max-width: 56.25rem) { .panneau { grid-template-columns: minmax(0, 1fr); } }
h3 { margin: 0; font-size: 1rem; }
h4 { margin: 0.5rem 0 0; font-size: 0.875rem; }
p { margin: 0; }
.aide { color: var(--texte-secondaire); font-size: 0.8125rem; }
label { display: grid; gap: 0.25rem; font-weight: 600; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
input, select { font: inherit; padding: 0.4rem 0.55rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.boutons { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.5rem; }
.refus { color: var(--texte-ecart); font-weight: 600; }
.liste-fait { margin: 0; padding-inline-start: 1rem; display: grid; gap: 0.25rem; }
@media (max-width: 56.25rem) { .liste-fait { grid-template-columns: minmax(0, 1fr); } }
.ecart { margin: 0; padding: 0; list-style: none; display: grid; gap: 0.35rem; }
@media (max-width: 56.25rem) { .ecart { grid-template-columns: minmax(0, 1fr); } }
textarea { font: inherit; padding: 0.4rem 0.55rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); resize: vertical; }
.puce { display: inline-block; padding: 0 0.4rem; border-radius: 999px; background: var(--surface-douce); color: var(--texte-secondaire); font-size: 0.75rem; }
.puce.ok { background: color-mix(in srgb, var(--statut-conforme) 20%, var(--surface)); color: var(--texte); }
.puce.ko { background: color-mix(in srgb, var(--statut-ecart) 20%, var(--surface)); color: var(--texte); }
.etiq-assistant { display: inline-block; padding: 0 0.4rem; border-radius: 999px; background: var(--surface-douce); color: var(--texte-secondaire); font-size: 0.75rem; }
.carte-lien { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; margin: 0; padding: 0.4rem 0.55rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); }
.delier { font: inherit; font-size: 0.8125rem; background: none; border: 0; padding: 0; cursor: pointer; color: var(--couleur-accent); text-decoration: underline; }
</style>
