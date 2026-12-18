<script setup lang="ts">
import type { SaisieExercice } from '~/api/budget.types'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauCampagneCourante from '~/components/budget/campagne/BandeauCampagneCourante.vue'
import CapaciteInterne from '~/components/budget/CapaciteInterne.vue'
import EnveloppeGlobale from '~/components/budget/EnveloppeGlobale.vue'
import EnveloppeChargesFixes from '~/components/budget/EnveloppeChargesFixes.vue'
import EnveloppesPortefeuilles from '~/components/budget/EnveloppesPortefeuilles.vue'
import FonctionsTransverses from '~/components/budget/FonctionsTransverses.vue'
import LissageAccompagnement from '~/components/budget/LissageAccompagnement.vue'
import Cartouche, { type ChiffreCartouche } from '~/components/socle/Cartouche.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { useModeEdition } from '~/composables/useModeEdition'
import { type LectureExerciceApi } from '~/utils/budget'

/**
 * Onglet « Paramètres » de l'exercice (maquette 30) : le cartouche des cinq chiffres, puis l'enveloppe et les charges fixes, les
 * enveloppes par portefeuille, la capacité interne (extension Capacité), les fonctions transverses, le lissage et l'accompagnement.
 * Présentation seule : les chiffres viennent de `GET /budget/exercices/:id`, les saisies remontent par `saisir` (commande, champs).
 * Une saisie n'est proposée que si le serveur l'annonce (`modifiable`) **et** que la campagne est en mode édition (masque d'affichage) :
 * en lecture, les valeurs s'affichent sans champ et aucune commande n'est émise.
 */
const props = defineProps<{ lecture: LectureExerciceApi; modifiable: boolean; libelle: (code: string) => string; avecCapacite: boolean }>()
const { edition } = useModeEdition()
/** Droit annoncé par le serveur et mode édition : le mode ne fait que masquer, il n'ajoute aucun droit. */
const saisissable = computed(() => props.modifiable && edition.value)
const emit = defineEmits<{ saisir: SaisieExercice; change: [] }>()
const { t } = useI18n()
const { formaterMontant, formaterNombre } = useFormatBudget()

const chiffres = computed<readonly ChiffreCartouche[]>(() => {
  const { exercice: e, synthese: s, complements: c } = props.lecture
  const d = s.detail
  const liste: ChiffreCartouche[] = [
    {
      cle: 'enveloppe', libelle: t('budget.cartouche.enveloppe'),
      valeur: d.enveloppe === null ? t('socle.cellule.vide') : formaterMontant(d.enveloppe),
      precision: d.enveloppe === null ? t('budget.cartouche.enveloppe_inconnue') : t('budget.cartouche.enveloppe_precision', { annee: e.annee }),
    },
    {
      cle: 'charges', libelle: t('budget.cartouche.charges'), valeur: formaterMontant(c.chargesFixes),
      precision: t('budget.cartouche.charges_precision', { structure: formaterMontant(d.fraisStructure), run: formaterMontant(d.runExistant) }),
    },
    { cle: 'reliquats', libelle: t('budget.cartouche.reliquats'), valeur: formaterMontant(d.reliquatsEngages), precision: t('budget.cartouche.reliquats_precision', { annee: e.annee }) },
    {
      cle: 'disponible', libelle: t('budget.cartouche.disponible'), accent: true,
      valeur: d.disponible === null ? t('socle.cellule.vide') : formaterMontant(d.disponible),
      precision: t('budget.cartouche.disponible_precision'),
      ...(d.disponible !== null && d.disponible < 0 ? { couleur: 'ecart' as const } : {}),
    },
  ]
  if (props.avecCapacite && c.capacite !== undefined) {
    liste.push({
      cle: 'capacite', libelle: t('budget.cartouche.capacite'), valeur: formaterNombre(c.capacite.etp), unite: t('budget.cartouche.etp'),
      precision: t('budget.cartouche.capacite_precision', { jh: formaterNombre(c.capacite.jh, 0), jours: e.joursProductifsEtpAn }),
    })
  }
  return liste
})
</script>

<template>
  <div class="parametres">
    <BandeauCampagneCourante
      :nom="t('budget.arbitrer.nom_annuelle', { annee: lecture.exercice.annee })"
      mois=""
      :portee="t('budget.arbitrer.courante.enveloppes')"
      :etat="null"
    />
    <EnveloppeGlobale
      :lecture="lecture"
      :modifiable="saisissable"
      :campagne="t('budget.exercice_budgetaire.campagne_annuelle', { annee: lecture.exercice.annee })"
      @saisir="(...s) => emit('saisir', ...s)"
    />
    <EnveloppesPortefeuilles
      :lecture="lecture"
      :modifiable="saisissable"
      :libelle="libelle"
      @saisir="(...s) => emit('saisir', ...s)"
    />
    <details class="autres-parametres">
      <summary>{{ t('budget.exercice_budgetaire.globale.autres') }}</summary>
      <div class="parametres">
        <Cartouche
          :chiffres="chiffres"
          :etiquette="t('budget.cartouche.titre')"
        />
        <EnveloppeChargesFixes
          :lecture="lecture"
          :modifiable="saisissable"
          @saisir="(...s) => emit('saisir', ...s)"
        />
        <CapaciteInterne
          v-if="avecCapacite"
          :lecture="lecture"
          :modifiable="saisissable"
          :libelle="libelle"
          @saisir="(...s) => emit('saisir', ...s)"
        />
        <div class="deuxcol">
          <FonctionsTransverses
            :lecture="lecture"
            :modifiable="saisissable"
            :avec-etp="avecCapacite"
            @saisir="(...s) => emit('saisir', ...s)"
            @change="emit('change')"
          />
          <LissageAccompagnement
            :lecture="lecture"
            :modifiable="saisissable"
            :libelle="libelle"
            @saisir="(...s) => emit('saisir', ...s)"
          />
        </div>
      </div>
    </details>
  </div>
</template>

<style scoped>
.parametres { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.1rem; }
.deuxcol { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 30rem), 1fr)); gap: 1.1rem; align-items: start; }
.autres-parametres > summary { cursor: pointer; font-weight: 600; padding: 0.4rem 0; }
.autres-parametres[open] > summary { margin-bottom: 0.8rem; }
</style>
