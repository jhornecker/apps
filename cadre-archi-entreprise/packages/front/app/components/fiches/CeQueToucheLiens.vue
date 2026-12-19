<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { FicheVue } from '~/utils/fiches/types'
import PastillesDepliables, { type PastilleDepliable } from './PastillesDepliables.vue'
import SectionLiens from './SectionLiens.vue'

/**
 * « Ce que touche … » commun (capacité, gap, enjeu, non-conformité, exercice, décision hors porte) : le même composant de pastilles que sur les fiches
 * initiative et application, à la place de l'arbre « Environnement ». Une pastille par liste de liens de la configuration de la fiche ; la liste
 * dépliée est `SectionLiens` (le « + » de recherche et de création, « Retirer » par ligne), donc les mêmes gestes et les mêmes droits que partout :
 * le serveur annonce ce qui est gérable. Une pastille à zéro reste ouvrable si on peut y ajouter. Le front ne calcule rien.
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const titreSection = (cle: string): string => (te(`fiche.section.${cle}`) ? t(`fiche.section.${cle}`) : t('fiche.section.inconnue', { type: cle }))
const pastilles = computed<readonly PastilleDepliable[]>(() =>
  props.fiche.sections.map((s) => ({ cle: s.cle, libelle: t('fiche.touche_lien.pastille', { titre: titreSection(s.cle), n: s.lignes.length }), vide: s.lignes.length === 0 && s.gerable === undefined })),
)
const OUVERTE_PAR_DEFAUT: Readonly<Record<string, string>> = { capacite: 'entrant_sert_application', enjeu: 'entrant_sert_initiative' }
const section = (cle: string) => props.fiche.sections.find((s) => s.cle === cle)
</script>

<template>
  <PastillesDepliables
    :titre="t(`fiche.touche_lien.titre.${fiche.type}`)"
    :pastilles="pastilles"
    :ouverte-par-defaut="OUVERTE_PAR_DEFAUT[fiche.type]"
  >
    <template #liste="{ cle }">
      <SectionLiens
        v-if="section(cle)"
        :section="section(cle)!"
        :id-objet="fiche.id"
        @change="emit('change')"
      />
    </template>
  </PastillesDepliables>
</template>
