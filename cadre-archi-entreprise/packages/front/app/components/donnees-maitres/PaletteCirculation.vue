<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import RechercheApplication from '~/components/schemas/RechercheApplication.vue'
import type { DonneesCalque } from '~/utils/editeur-schema'
import type { Reference } from '~/utils/references'

/**
 * Palette de l'éditeur de circulation : boîtes libres, boîtes tirées du référentiel des applications (même recherche que l'éditeur C1/C2),
 * alerte sur les boîtes d'application non rattachées, case « maître » de la boîte choisie, légendes. Elle ne décide de rien : elle émet.
 */
defineProps<{
  peutEcrire: boolean; details: Readonly<Record<string, DonneesCalque>>; nonRattachees: number
  choisie: { cle: string; nom: string } | null; maitres: readonly string[]
}>()
const emit = defineEmits<{ ajouter: [type: 'application' | 'externe']; reference: [r: Reference]; maitre: [cle: string] }>()
const { t } = useI18n()
const recherche = ref('')
const choisi = (r: Reference): void => {
  emit('reference', r)
  recherche.value = ''
}
const role = (r: 'cree' | 'modifie' | 'lit'): string => t(`donnees_maitres.role.${r}`)
</script>

<template>
  <div class="palette">
    <h4>{{ t('schemas.editeur.ajouter_boite') }}</h4>
    <button
      v-for="x in (['application', 'externe'] as const)"
      :key="x"
      type="button"
      class="entree"
      :disabled="!peutEcrire"
      @click="emit('ajouter', x)"
    >
      {{ t(`schemas.type.${x}`) }}
    </button>
    <p class="aide">
      {{ t('donnees_maitres.fiche.graphe_aide') }}
    </p>
    <h4>{{ t('schemas.editeur.depuis_referentiel') }}</h4>
    <RechercheApplication
      v-if="peutEcrire"
      id="circulation-ref"
      v-model="recherche"
      :placeholder="t('schemas.editeur.recherche_placeholder')"
      :etiquette="t('schemas.editeur.recherche_nom')"
      :details="details"
      @choisi="choisi"
    />
    <p class="aide">
      {{ t('donnees_maitres.fiche.referentiel_aide') }}
    </p>
    <p
      v-if="nonRattachees > 0"
      class="alerte"
      role="note"
    >
      {{ t('donnees_maitres.fiche.non_rattachees', { n: nonRattachees }, nonRattachees) }}
      <span class="aide">{{ t('donnees_maitres.fiche.non_rattachees_aide') }}</span>
    </p>
    <label
      v-if="choisie"
      class="case-maitre"
    >
      <input
        type="checkbox"
        :checked="maitres.includes(choisie.cle)"
        :disabled="!peutEcrire"
        @change="emit('maitre', choisie.cle)"
      >
      {{ t('donnees_maitres.fiche.case_maitre', { nom: choisie.nom }) }}
    </label>
    <h4>{{ t('donnees_maitres.role.titre') }}</h4>
    <ul>
      <li
        v-for="r in (['cree', 'modifie', 'lit'] as const)"
        :key="r"
      >
        <i :class="['carre', r]" />{{ role(r) }}
      </li>
    </ul>
    <h4>{{ t('donnees_maitres.legende_maitre') }}</h4>
    <ul>
      <li><i class="carre unique" />{{ t('donnees_maitres.maitre.court_unique') }}</li>
      <li><i class="carre plusieurs" />{{ t('donnees_maitres.maitre.court_plusieurs') }}</li>
    </ul>
  </div>
</template>

<style scoped>
.palette { min-width: 0; display: grid; align-content: start; gap: 0.5rem; padding: 0.75rem; border-inline-end: 1px solid var(--bordure); font-size: 0.875rem; }
@media (max-width: 56.25rem) { .palette { grid-template-columns: minmax(0, 1fr); } }
.palette h4 { margin: 0.25rem 0 0; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); }
.palette ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.35rem; }
@media (max-width: 56.25rem) { .palette ul { grid-template-columns: minmax(0, 1fr); } }
.entree { font: inherit; padding: 0.4rem 0.6rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; text-align: start; }
.entree:hover { border-color: var(--couleur-accent); }
.case-maitre { display: flex; gap: 0.4rem; align-items: flex-start; padding: 0.4rem 0.5rem; border: 1px solid var(--statut-conforme); border-radius: var(--rayon-petit); background: var(--surface-douce); cursor: pointer; }
.alerte { margin: 0; display: grid; gap: 0.25rem; padding: 0.4rem 0.5rem; border: 1px solid var(--statut-attente); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); color: var(--texte); }
@media (max-width: 56.25rem) { .alerte { grid-template-columns: minmax(0, 1fr); } }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.8125rem; }
.carre { display: inline-block; width: 0.7rem; height: 0.7rem; border-radius: 2px; margin-right: 0.45rem; vertical-align: -1px; }
.carre.cree { background: var(--statut-nuance); }
.carre.modifie { background: var(--statut-attente); }
.carre.lit { background: var(--couleur-accent); }
.carre.unique { background: var(--statut-conforme); }
.carre.plusieurs { background: var(--statut-attente); }
@media (max-width: 1100px) { .palette { border-inline-end: 0; } }
</style>
