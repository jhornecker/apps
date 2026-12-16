<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ImportSchemaEtat } from '~/composables/useImportSchema'
import { boitesLibres, boitesRapprochees } from '~/utils/import-schema'
import type { Niveau } from '~/utils/schemas'

/** Proposition de l'assistant depuis un fichier : ce qu'il a lu, ce que le code a rapproché du référentiel, ce qui reste libre, ce qui sera remplacé. */
const props = defineProps<{ import: ImportSchemaEtat; niveau: Niveau; face: 'actuel' | 'cible' }>()
const { t } = useI18n()
const i = props.import
const p = computed(() => i.proposition.value)
const rapprochees = computed(() => (p.value === null ? [] : boitesRapprochees(p.value.resultat)))
const titre = ref<HTMLHeadingElement | null>(null)
// La proposition remplace le panneau d'import : le focus va à son titre, pour lire ce qui a été lu puis choisir.
onMounted(() => titre.value?.focus())
const libres = computed(() => (p.value === null ? [] : boitesLibres(p.value.resultat)))
</script>

<template>
  <aside
    v-if="p"
    class="proposition"
    :aria-label="t('schemas.editeur.import.proposition')"
  >
    <h3
      ref="titre"
      tabindex="-1"
    >
      {{ t('schemas.editeur.import.proposition') }}
    </h3>
    <p class="aide">
      {{ t(p.diapositive === null ? 'schemas.editeur.import.lu_image' : 'schemas.editeur.import.lu_diapo', { fichier: p.fichier, n: p.diapositive }) }}
      {{ t('schemas.editeur.import.apercu') }}
    </p>
    <h4>{{ t('schemas.editeur.import.a_lu') }}</h4>
    <p>
      <span class="etiq">{{ t('schemas.editeur.ia.assistant') }}</span>
      {{ t('schemas.editeur.import.compte', { boites: p.resultat.contenu.elements.length, flux: p.resultat.contenu.relations.length }) }}
      {{ p.resultat.explication }}
    </p>
    <template v-if="rapprochees.length > 0">
      <h4>{{ t('schemas.editeur.import.rapprochees') }}</h4>
      <ul class="liste ok">
        <li
          v-for="r in rapprochees"
          :key="r.cle"
        >
          {{ t('schemas.editeur.import.rapprochee', { nom: r.nom, application: r.application }) }}
        </li>
      </ul>
    </template>
    <template v-if="libres.length > 0">
      <h4>{{ t('schemas.editeur.import.libres') }}</h4>
      <ul class="liste attention">
        <li
          v-for="b in libres"
          :key="b.cle"
        >
          {{ t('schemas.editeur.import.libre', { nom: b.nom }) }}
        </li>
      </ul>
    </template>
    <h4>{{ t('schemas.editeur.import.remplace') }}</h4>
    <i18n-t
      keypath="schemas.editeur.import.remplace_texte"
      tag="p"
    >
      <template #face>
        <strong>{{ t(`schemas.editeur.${face}`) }}</strong>
      </template>
      <template #niveau>
        {{ t(`schemas.editeur.import.niveau.${niveau}`) }}
      </template>
      <template #boites>
        {{ t('schemas.editeur.import.nb_boites', { n: p.avant.elements.length }, p.avant.elements.length) }}
      </template>
      <template #flux>
        {{ t('schemas.editeur.import.nb_flux', { n: p.avant.relations.length }, p.avant.relations.length) }}
      </template>
    </i18n-t>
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
        :disabled="i.enCours.value"
        @click="i.appliquer()"
      >
        {{ t('schemas.editeur.ia.appliquer') }}
      </button>
      <button
        type="button"
        class="bouton"
        :disabled="i.enCours.value"
        :aria-busy="i.enCours.value"
        @click="i.proposer()"
      >
        {{ t('schemas.editeur.ia.autre') }}
      </button>
      <button
        type="button"
        class="bouton"
        @click="i.refuser()"
      >
        {{ t('schemas.editeur.ia.refuser') }}
      </button>
    </p>
    <p class="aide">
      {{ t('schemas.editeur.import.apres') }}
    </p>
  </aside>
</template>

<style scoped>
.proposition { display: grid; align-content: start; gap: 0.5rem; padding: 1rem; border-inline-start: 1px solid var(--bordure); background: var(--surface); font-size: 0.875rem; overflow-y: auto; }
@media (max-width: 56.25rem) { .proposition { grid-template-columns: minmax(0, 1fr); } }
h3 { margin: 0; font-size: 1.1rem; }
h4 { margin: 0.5rem 0 0; font-size: 0.875rem; }
p { margin: 0; }
.aide { color: var(--texte-secondaire); font-size: 0.8125rem; }
.etiq { display: inline-block; padding: 0 0.4rem; border-radius: 999px; background: var(--surface-douce); color: var(--texte-secondaire); font-size: 0.75rem; }
.liste { margin: 0; padding-inline-start: 1.1rem; display: grid; gap: 0.2rem; }
@media (max-width: 56.25rem) { .liste { grid-template-columns: minmax(0, 1fr); } }
.liste.ok { color: color-mix(in srgb, var(--statut-conforme) 75%, var(--texte)); }
.liste.attention { color: color-mix(in srgb, var(--statut-attente) 70%, var(--texte)); }
.boutons { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-top: 0.5rem; }
.refus { color: var(--texte-ecart); font-weight: 600; }
</style>
