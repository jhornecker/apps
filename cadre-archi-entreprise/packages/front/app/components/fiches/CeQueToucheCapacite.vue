<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import IdLink from '~/components/socle/IdLink.vue'
import Pill from '~/components/socle/Pill.vue'
import type { ChampVue, FicheVue, SectionVue } from '~/utils/fiches/types'
import PastillesDepliables, { type PastilleDepliable } from './PastillesDepliables.vue'

/**
 * « Ce que touche la capacité » : le même composant de pastilles que sur les fiches initiative et application, à la place de l'arbre « Environnement ».
 * Applications qui la servent, enjeux qui la visent, gaps et sous-capacités, en lecture seule (le lien se pose depuis l'autre fiche ; la création d'une
 * sous-capacité reste dans « Contient »). Une pastille à zéro est grisée. Le front ne calcule rien : il range les listes de la fiche.
 */
const props = defineProps<{ fiche: FicheVue }>()
const { t, te } = useI18n()
const formater = useFormatChamp()
const champDe = (champs: readonly ChampVue[], cle: string): string => { const c = champs.find((x) => x.cle === cle); return c === undefined ? '' : formater(c) }

const SECTIONS = { applications: 'entrant_sert_application', enjeux: 'entrant_vise_enjeu', gaps: 'entrant_porte_sur_gap' } as const
const section = (cle: string): SectionVue | undefined => props.fiche.sections.find((s) => s.cle === cle)
const enfants = computed(() => props.fiche.hierarchie?.enfants ?? [])
const nb = (cle: string): number => (cle === 'enfants' ? enfants.value.length : (section(cle)?.lignes.length ?? 0))
const pastille = (cle: string, libelle: string): PastilleDepliable => ({ cle, libelle: t(`fiche.touche_cap.${libelle}`, { n: nb(cle) }, nb(cle)), vide: nb(cle) === 0 })
const pastilles = computed<readonly PastilleDepliable[]>(() => [
  pastille(SECTIONS.applications, 'applications'),
  pastille(SECTIONS.enjeux, 'enjeux'),
  pastille(SECTIONS.gaps, 'gaps'),
  pastille('enfants', 'enfants'),
])
const enteteColonne = (c: string): string => (te(`fiche.touche.colonne.${c}`) ? t(`fiche.touche.colonne.${c}`) : te(`fiche.champ.${c}`) ? t(`fiche.champ.${c}`) : c)
</script>

<template>
  <PastillesDepliables
    :titre="t('fiche.touche.titre_capacite')"
    :pastilles="pastilles"
  >
    <template #liste="{ cle }">
      <ul
        v-if="cle === 'enfants'"
        class="simple"
      >
        <li
          v-for="e in enfants"
          :key="e.id"
        >
          <IdLink :id="e.id" /> {{ e.titre }}
        </li>
      </ul>
      <table
        v-else-if="section(cle) !== undefined && section(cle)!.lignes.length > 0"
        class="tableau"
      >
        <thead>
          <tr>
            <th scope="col">
              {{ t(`fiche.touche_cap.colonne.${cle}`) }}
            </th>
            <th scope="col">
              {{ t('fiche.touche.colonne.statut') }}
            </th>
            <th
              v-for="c in section(cle)!.colonnes"
              :key="c.cle"
              scope="col"
            >
              {{ enteteColonne(c.cle) }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="l in section(cle)!.lignes"
            :key="l.id"
          >
            <td><IdLink :id="l.id" /> {{ l.titre }}</td>
            <td>
              <Pill
                v-if="l.type !== undefined && l.statut !== null"
                :type="l.type"
                :code="l.statut"
              />
            </td>
            <td
              v-for="c in section(cle)!.colonnes"
              :key="c.cle"
            >
              {{ champDe(l.champs, c.cle) }}
            </td>
          </tr>
        </tbody>
      </table>
      <p
        v-else
        class="vide"
      >
        {{ t('fiche.touche.vide') }}
      </p>
    </template>
  </PastillesDepliables>
</template>

<style scoped>
.tableau { width: 100%; border-collapse: collapse; }
th { text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.03em; color: var(--texte-secondaire); padding: 0.3rem 0.5rem; border-bottom: 1px solid var(--bordure); }
td { padding: 0.45rem 0.5rem; border-bottom: 1px solid var(--bordure); }
.simple { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.3rem; }
.vide { margin: 0.5rem 0 0; color: var(--texte-secondaire); }
</style>
