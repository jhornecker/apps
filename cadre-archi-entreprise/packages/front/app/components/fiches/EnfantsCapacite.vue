<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import FormulaireCommande from '~/components/socle/FormulaireCommande.vue'
import IdLink from '~/components/socle/IdLink.vue'
import ListeGeree from '~/components/socle/ListeGeree.vue'
import MenuStatut from '~/components/socle/MenuStatut.vue'
import type { Colonne } from '~/components/socle/Tableau.vue'
import BoutonSupprimerCapacite from '~/components/capacites/BoutonSupprimerCapacite.vue'
import { creationVisible, type ActionConfig } from '~/utils/actions'
import { peutGererCapacites, type ResumeCapacite } from '~/utils/capacites'
import { actionAjoutEnfant, niveauCapacite, niveauEnfant, type ParentCapacite } from '~/utils/capacites-ajout'

/**
 * Contenu d'une capacité (ses enfants directs) dans la liste commune `ListeGeree`. Le « + » n'existe que si l'utilisateur peut
 * créer une capacité et si le niveau a un niveau enfant ; il ouvre la création prérempli (niveau enfant, parent = cette fiche).
 * `change` demande à l'écran de relire la fiche : la nouvelle capacité apparaît sans rechargement complet.
 */
const props = defineProps<{ parent: ParentCapacite; enfants: readonly ResumeCapacite[] }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { etat: session } = useSession()
const formulaire = ref<ActionConfig | undefined>(undefined)
/** « Supprimer » par ligne : l'architecte seulement. */
const gestion = computed(() => peutGererCapacites(session.value.roles))

const enfant = computed(() => niveauEnfant(props.parent.niveau))
const creation = computed(() => (enfant.value === null ? undefined : creationVisible('capacite', session.value.roles)))
const ajout = computed(() => (enfant.value === null || creation.value === undefined ? undefined : { libelle: t(`capacites.ajouter.${enfant.value}`) }))
const colonnes = computed<Colonne[]>(() => [
  { cle: 'id', libelle: t('fiche.champ.id') },
  { cle: 'titre', libelle: t('fiche.champ.titre') },
  { cle: 'niveau', libelle: t('fiche.champ.niveau'), texte: (l) => t(`code.niveau_capacite.${String(l['niveau'])}`) },
  { cle: 'statut', libelle: t('fiche.champ.statut'), texte: (l) => t(`statut.capacite.${String(l['statut'])}`) },
])
const ouvrir = (): void => { formulaire.value = actionAjoutEnfant(props.parent) }
const termine = (): void => {
  formulaire.value = undefined
  emit('change')
}
</script>

<template>
  <ListeGeree
    :titre="t('fiche.hierarchie.enfants')"
    :colonnes="colonnes"
    :lignes="enfants"
    cle-ligne="id"
    :ajout="ajout"
    :vide="{ titre: t(`capacites.enfants_vide.${parent.niveau}`) }"
    data-test="enfants"
    @ajouter="ouvrir"
  >
    <template #avant>
      <FormulaireCommande
        v-if="formulaire"
        :action="formulaire"
        @fait="termine"
        @ferme="formulaire = undefined"
      />
    </template>
    <template #cell-id="{ valeur }">
      <IdLink :id="String(valeur)" />
    </template>
    <template #cell-niveau="{ valeur }">
      {{ t(`code.niveau_capacite.${String(valeur)}`) }}
    </template>
    <template
      v-if="gestion"
      #gestes="{ ligne }"
    >
      <BoutonSupprimerCapacite
        :cible="{ id: String(ligne['id']), titre: String(ligne['titre']), niveau: niveauCapacite(ligne['niveau']) ?? 'capacite_metier' }"
        @supprimee="emit('change')"
      />
    </template>
    <template #cell-statut="{ ligne }">
      <MenuStatut
        :id="String(ligne['id'])"
        type="capacite"
        :statut="String(ligne['statut'])"
      />
    </template>
  </ListeGeree>
</template>
