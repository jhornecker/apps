<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ImportSchemaEtat } from '~/composables/useImportSchema'
import { CONSIGNE_MAX, IMAGE_MAX_MO, PPTX_MAX_MO, tailleLisible } from '~/utils/import-schema'
import type { Niveau } from '~/utils/schemas'

/** Panneau « Refaire depuis un fichier » : dépôt d'une image ou d'un pptx, diapositive, consigne. Le fichier n'est pas conservé. */
const props = defineProps<{ import: ImportSchemaEtat; niveau: Niveau; face: 'actuel' | 'cible' }>()
const { t } = useI18n()
const i = props.import
const entree = ref<HTMLInputElement | null>(null)
const bouton = ref<HTMLButtonElement | null>(null)
/** Compteur d'entrées et sorties : survoler un enfant déclenche `dragleave` sur la zone, sans compteur elle clignoterait. */
const profondeur = ref(0)
const survol = computed(() => profondeur.value > 0)
// Le panneau s'ouvre sur l'action à faire : choisir un fichier.
onMounted(() => bouton.value?.focus())
const taille = computed(() => (i.fichier.value === null ? null : tailleLisible(i.fichier.value.octets)))
const diapos = computed(() => Array.from({ length: i.fichier.value?.diapositives ?? 1 }, (_, n) => n + 1))
const deposer = (ev: DragEvent): void => {
  profondeur.value = 0
  const f = ev.dataTransfer?.files[0]
  if (f !== undefined) void i.choisir(f)
}
const choisi = (ev: Event): void => {
  const cible = ev.target as HTMLInputElement
  const f = cible.files?.[0]
  if (f !== undefined) void i.choisir(f)
  cible.value = ''
}
</script>

<template>
  <aside
    class="panneau-import"
    :aria-label="t('schemas.editeur.import.titre')"
  >
    <h3>{{ t('schemas.editeur.import.titre') }}</h3>
    <p class="aide">
      {{ t('schemas.editeur.import.aide') }}
    </p>
    <h4 id="import-fichier">
      {{ t('schemas.editeur.import.fichier') }}
    </h4>
    <div
      :class="['depot', { survol }]"
      role="group"
      aria-labelledby="import-fichier"
      @dragenter.prevent="profondeur++"
      @dragover.prevent
      @dragleave="profondeur = Math.max(0, profondeur - 1)"
      @drop.prevent="deposer"
    >
      <p>{{ t('schemas.editeur.import.depot_image', { mo: IMAGE_MAX_MO }) }}</p>
      <p>{{ t('schemas.editeur.import.depot_pptx', { mo: PPTX_MAX_MO }) }}</p>
      <button
        ref="bouton"
        type="button"
        class="lien"
        @click="entree?.click()"
      >
        {{ t('schemas.editeur.import.choisir') }}
      </button>
      <input
        ref="entree"
        class="cache"
        type="file"
        accept=".png,.jpg,.jpeg,.pptx"
        tabindex="-1"
        :aria-label="t('schemas.editeur.import.choisir')"
        @change="choisi"
      >
    </div>
    <div
      v-if="i.fichier.value && taille"
      class="carte"
    >
      <span :class="['genre', `genre--${i.fichier.value.genre}`]">{{ t(`schemas.editeur.import.genre.${i.fichier.value.genre}`) }}</span>
      <span class="nom">
        <strong>{{ i.fichier.value.nom }}</strong>
        <span class="aide">{{ t(`schemas.editeur.import.taille_${taille.unite}`, { valeur: taille.valeur }) }}</span>
        <span
          v-if="i.fichier.value.diapositives !== null"
          class="aide"
        >{{ t('schemas.editeur.import.diapositives_nombre', { n: i.fichier.value.diapositives }, i.fichier.value.diapositives) }}</span>
      </span>
      <button
        type="button"
        class="retirer"
        :aria-label="t('schemas.editeur.import.retirer')"
        @click="i.retirer()"
      >
        {{ t('schemas.editeur.sym.croix') }}
      </button>
    </div>
    <template v-if="i.fichier.value?.genre === 'pptx'">
      <label for="import-diapo"><span>{{ t('schemas.editeur.import.diapositive') }}</span></label>
      <select
        v-if="i.fichier.value.diapositives !== null"
        id="import-diapo"
        v-model.number="i.diapositive.value"
        class="court"
      >
        <option
          v-for="n in diapos"
          :key="n"
          :value="n"
        >
          {{ n }}
        </option>
      </select>
      <input
        v-else
        id="import-diapo"
        v-model.number="i.diapositive.value"
        class="court"
        type="number"
        min="1"
        max="1000"
      >
    </template>
    <label for="import-consigne"><span>{{ t('schemas.editeur.import.consigne') }}</span></label>
    <textarea
      id="import-consigne"
      v-model="i.consigne.value"
      rows="2"
      :maxlength="CONSIGNE_MAX"
      :placeholder="t('schemas.editeur.import.consigne_exemple')"
    />
    <p
      v-if="i.erreur.value"
      role="alert"
      class="refus"
    >
      {{ i.erreur.value }}
    </p>
    <p class="boutons">
      <button
        type="button"
        class="bouton principal"
        :disabled="i.fichier.value === null || i.enCours.value"
        :aria-busy="i.enCours.value"
        @click="i.proposer()"
      >
        {{ i.enCours.value ? t('schemas.editeur.import.en_cours') : t('schemas.editeur.import.lire') }}
      </button>
      <button
        type="button"
        class="bouton"
        @click="i.fermer()"
      >
        {{ t('schemas.editeur.import.fermer') }}
      </button>
    </p>
    <i18n-t
      keypath="schemas.editeur.import.non_conserve"
      tag="p"
      class="aide"
    >
      <template #face>
        <strong>{{ t(`schemas.editeur.${face}`) }}</strong>
      </template>
      <template #niveau>
        {{ t(`schemas.editeur.import.niveau.${niveau}`) }}
      </template>
    </i18n-t>
  </aside>
</template>

<style scoped>
.panneau-import { display: grid; align-content: start; gap: 0.5rem; padding: 1rem; border-inline-start: 1px solid var(--bordure); background: var(--surface); font-size: 0.875rem; overflow-y: auto; }
@media (max-width: 56.25rem) { .panneau-import { grid-template-columns: minmax(0, 1fr); } }
h3 { margin: 0; font-size: 1.1rem; }
h4 { margin: 0.5rem 0 0; font-size: 0.875rem; }
p { margin: 0; }
.aide { color: var(--texte-secondaire); font-size: 0.8125rem; }
label { font-weight: 700; margin-top: 0.5rem; }
.depot { display: grid; gap: 0.15rem; justify-items: center; text-align: center; padding: 0.9rem 0.6rem; border: 2px dashed var(--couleur-accent); border-radius: var(--rayon); background: var(--surface); }
.depot.survol { background: var(--surface-douce); }
.lien { font: inherit; background: none; border: 0; padding: 0; cursor: pointer; color: var(--couleur-accent); text-decoration: underline; }
.cache { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.carte { display: flex; align-items: center; gap: 0.6rem; padding: 0.5rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
.genre { flex: none; display: inline-grid; place-items: center; min-width: 2.4rem; height: 2.4rem; border-radius: var(--rayon-petit); font-size: 0.6875rem; font-weight: 800; color: var(--couleur-sur-accent); background: var(--statut-ecart); }
.genre--png, .genre--jpeg { background: var(--couleur-accent); }
.nom { display: grid; gap: 0.1rem; min-width: 0; flex: 1; overflow-wrap: anywhere; }
@media (max-width: 56.25rem) { .nom { grid-template-columns: minmax(0, 1fr); } }
.retirer { font: inherit; border: 0; background: none; cursor: pointer; color: var(--texte-secondaire); font-size: 1.1rem; }
.court { width: 5rem; }
select, input[type='number'], textarea { font: inherit; padding: 0.4rem 0.55rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
textarea { resize: vertical; }
.boutons { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.5rem; }
.refus { color: var(--texte-ecart); font-weight: 600; }
</style>
