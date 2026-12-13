<script setup lang="ts">
import { computed, ref, useSlots } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import RechercheObjet from '~/components/socle/RechercheObjet.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { TypeObjet } from '~/composables/useI18nStatut'
import FormulaireCommande from '~/components/socle/FormulaireCommande.vue'
import type { ActionConfig } from '~/utils/actions'
import type { Reference } from '~/utils/references'

/**
 * Liste gérée : le motif commun à toutes les listes d'objets de l'application — une carte, un tableau, un « + » en tête de bloc
 * (affiché seulement si `ajout` est donné, c'est-à-dire si l'utilisateur peut ajouter), des gestes par ligne (slot `gestes`).
 * Le « + » ouvre l'écran de recherche commun (`RechercheObjet`) quand `ajout.recherche` est donné, puis annonce `choisi` ;
 * sans recherche (saisie libre : une action de revue), il annonce `ajouter`. Les cellules se personnalisent par `cell-<cle>`.
 * Le composant n'écrit rien : l'appelant porte les commandes.
 */
export type RechercheListe = {
  titre: string
  aide?: string | undefined
  types: readonly TypeObjet[]
  statuts?: readonly string[] | undefined
  pour?: 'ordre_du_jour' | undefined
  /** Ajouter plusieurs objets sans refermer l'écran de recherche. */
  multiple?: boolean
  /** Créer l'objet à ajouter quand il n'existe pas : un formulaire de création, puis l'objet créé est ajouté comme s'il avait été choisi. */
  creations?: readonly { libelle: string; action: ActionConfig }[]
}
const props = defineProps<{
  titre: string
  colonnes: readonly Colonne[]
  lignes: readonly Record<string, unknown>[]
  cleLigne: string
  /** Absent : liste en lecture seule (pas de « + »). */
  ajout?: { libelle: string; recherche?: RechercheListe } | undefined
  /** État vide (sinon le tableau seul). */
  vide?: { titre: string; texte?: string } | undefined
  /** Objets déjà dans la liste (non proposés une seconde fois). */
  dejaPris?: readonly string[]
}>()
const emit = defineEmits<{ choisi: [objet: Reference]; ajouter: [] }>()
const { t } = useI18n()
const slots = useSlots()
const recherche = ref(false)
const creation = ref<ActionConfig | undefined>(undefined)
/** L'objet créé : il est ajouté comme s'il avait été choisi dans la recherche. */
const cree = (resultat: unknown): void => {
  creation.value = undefined
  recherche.value = false
  const o = resultat as { id?: unknown; type?: unknown; titre?: unknown; statut?: unknown } | null
  if (typeof o?.id === 'string') emit('choisi', { id: o.id, type: o.type as never, titre: typeof o.titre === 'string' ? o.titre : '', statut: typeof o.statut === 'string' ? o.statut : '' })
}
const cellules = computed(() => Object.keys(slots).filter((n) => n.startsWith('cell-')))
const toutesColonnes = computed<readonly Colonne[]>(() => [...props.colonnes, ...(slots['gestes'] ? [{ cle: 'gestes', libelle: t('action.actions'), tri: false, filtre: false }] : [])])
const plus = (): void => {
  if (props.ajout?.recherche) recherche.value = true
  else emit('ajouter')
}
</script>

<template>
  <Carte :titre="titre">
    <template
      v-if="ajout"
      #action
    >
      <BoutonPlus
        :libelle="ajout.libelle"
        @click="plus"
      />
    </template>
    <slot name="avant" />
    <EtatVide
      v-if="lignes.length === 0 && vide"
      :titre="vide.titre"
      :texte="vide.texte ?? ''"
    />
    <Tableau
      v-else-if="lignes.length > 0"
      :colonnes="toutesColonnes"
      :lignes="lignes"
      :cle-ligne="cleLigne"
    >
      <template
        v-for="nom in cellules"
        :key="nom"
        #[nom]="portee"
      >
        <slot
          :name="nom"
          v-bind="portee"
        />
      </template>
      <template
        v-if="slots['gestes']"
        #cell-gestes="portee"
      >
        <span class="gestes">
          <slot
            name="gestes"
            v-bind="portee"
          />
        </span>
      </template>
    </Tableau>
    <slot />
    <RechercheObjet
      v-if="recherche && ajout?.recherche"
      :titre="ajout.recherche.titre"
      :aide="ajout.recherche.aide"
      :types="ajout.recherche.types"
      :statuts="ajout.recherche.statuts"
      :pour="ajout.recherche.pour"
      :multiple="ajout.recherche.multiple"
      :creations="ajout.recherche.creations"
      :deja-pris="dejaPris ?? []"
      @choisi="(o) => emit('choisi', o)"
      @creer="(i) => (creation = ajout?.recherche?.creations?.[i]?.action)"
      @ferme="recherche = false"
    />
    <FormulaireCommande
      v-if="creation"
      :action="creation"
      @fait="cree"
      @ferme="creation = undefined"
    />
  </Carte>
</template>

<style scoped>
.gestes { display: inline-flex; gap: 0.5rem; justify-content: flex-end; white-space: nowrap; }
</style>
