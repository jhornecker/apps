<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import Carte from '~/components/socle/Carte.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import FormulaireCommande from '~/components/socle/FormulaireCommande.vue'
import Pill from '~/components/socle/Pill.vue'
import { actionFonctionTransverse, formaterK, formaterNombre, type LectureExerciceApi } from '~/utils/budget'

/**
 * Fonctions transverses (maquette 30) : % du build et pool en ETP saisissables, charge des demandes calculée par le serveur, pastille
 * « dépasse » quand la charge excède le pool. Une fonction se désactive, jamais ne se supprime. « + » crée une fonction (formulaire de
 * commande commun). Sans l'extension Capacité, ni pool ni charge en ETP ne sortent de l'API : leurs colonnes disparaissent.
 */
const props = defineProps<{ lecture: LectureExerciceApi; modifiable: boolean; avecEtp: boolean }>()
const emit = defineEmits<{ saisir: [commande: string, champs: Record<string, unknown>]; change: [] }>()
const { t, te } = useI18n()
const creation = ref(false)
const nom = (code: string, libelle: string | null): string => libelle ?? (te(`budget.transverse.${code}`) ? t(`budget.transverse.${code}`) : code)
const charge = (code: string): number | undefined => props.lecture.complements.transverses.parFonction[code]?.chargeEtp
const saisir = (code: string, champs: Record<string, unknown>): void => emit('saisir', 'definirFonctionTransverse', { code, ...champs })
const fait = (): void => {
  creation.value = false
  emit('change')
}
</script>

<template>
  <Carte :titre="t('budget.param.transverses_titre')">
    <template
      v-if="modifiable"
      #action
    >
      <BoutonPlus
        :libelle="t('budget.param.ajouter_fonction')"
        @click="creation = true"
      />
    </template>
    <p class="aide intro">
      {{ t('budget.param.transverses_aide', { build: `${formaterK(lecture.complements.demande)} ${t('budget.unite.k_euros')}`, jours: lecture.exercice.joursProductifsEtpAn }) }}
    </p>
    <div class="defile">
      <table class="tableau-lisible">
        <thead>
          <tr>
            <th scope="col">
              {{ t('budget.param.fonction') }}
            </th>
            <th
              scope="col"
              class="n"
            >
              {{ t('budget.param.pourcentage_build') }}
            </th>
            <th
              v-if="avecEtp"
              scope="col"
              class="n"
            >
              {{ t('budget.param.pool_etp') }}
            </th>
            <th
              v-if="avecEtp"
              scope="col"
              class="n"
            >
              {{ t('budget.param.charge_demandes') }}
            </th>
            <th scope="col">
              {{ t('budget.param.active') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="f in lecture.exercice.transverses"
            :key="f.code"
            :data-fonction="f.code"
          >
            <th scope="row">
              {{ nom(f.code, f.libelle) }}
            </th>
            <td class="n">
              <ChampSaisie
                :model-value="f.pourcentage"
                :modifiable="modifiable"
                :etiquette="`${t('budget.param.pourcentage_build')} · ${nom(f.code, f.libelle)}`"
                :largeur="4"
                @valider="(v) => v !== null && saisir(f.code, { pourcentage: v })"
              />
            </td>
            <td
              v-if="avecEtp"
              class="n"
            >
              <ChampSaisie
                :model-value="f.capaciteEtp"
                :modifiable="modifiable"
                :etiquette="`${t('budget.param.pool_etp')} · ${nom(f.code, f.libelle)}`"
                repli="—"
                :largeur="4"
                effacable
                @valider="saisir(f.code, { capaciteEtp: $event })"
              />
            </td>
            <td
              v-if="avecEtp"
              class="n"
            >
              {{ charge(f.code) === undefined ? t('socle.cellule.vide') : `${formaterNombre(charge(f.code) ?? 0)} ${t('budget.unite.etp')}` }}
            </td>
            <td>
              <button
                v-if="modifiable"
                type="button"
                class="pastille-bouton"
                :aria-label="`${t('budget.param.active')} · ${nom(f.code, f.libelle)}`"
                :aria-pressed="f.active"
                @click="saisir(f.code, { active: !f.active })"
              >
                <Pill
                  :libelle="f.active ? t('budget.param.oui') : t('budget.param.non')"
                  :couleur="f.active ? 'conforme' : 'brouillon'"
                />
              </button>
              <Pill
                v-else
                :libelle="f.active ? t('budget.param.oui') : t('budget.param.non')"
                :couleur="f.active ? 'conforme' : 'brouillon'"
              />
              <Pill
                v-if="avecEtp && lecture.complements.transverses.parFonction[f.code]?.depasse === true"
                :libelle="t('budget.param.depasse')"
                couleur="ecart"
              />
            </td>
          </tr>
          <tr class="tot">
            <th scope="row">
              {{ t('budget.param.total') }}
            </th>
            <td class="n">
              {{ lecture.complements.transverses.pourcentage }} {{ t('budget.unite.pourcent') }}
            </td>
            <td
              v-if="avecEtp"
              class="n"
            >
              {{ lecture.complements.transverses.poolEtp === undefined ? t('socle.cellule.vide') : formaterNombre(lecture.complements.transverses.poolEtp) }}
            </td>
            <td
              v-if="avecEtp"
              class="n"
            >
              {{ lecture.complements.transverses.chargeEtp === undefined ? t('socle.cellule.vide') : `${formaterNombre(lecture.complements.transverses.chargeEtp)} ${t('budget.unite.etp')}` }}
            </td>
            <td />
          </tr>
        </tbody>
      </table>
    </div>
    <FormulaireCommande
      v-if="creation"
      :action="actionFonctionTransverse(lecture.empreinte)"
      :id-objet="lecture.exercice.id"
      @fait="fait"
      @ferme="creation = false"
    />
  </Carte>
</template>

<style scoped>
.defile { overflow-x: auto; }
.n { text-align: right; font-variant-numeric: tabular-nums; }
.aide { color: var(--texte-secondaire); font-size: 0.8rem; }
.intro { margin: 0 0 0.75rem; }
.pastille-bouton { padding: 0; border: 0; background: none; cursor: pointer; font: inherit; border-radius: 999px; }
.pastille-bouton:hover { outline: 2px solid var(--bordure); outline-offset: 2px; }
td :deep(.pill) { margin-right: 0.35rem; }
tr.tot > * { font-weight: 700; }
</style>
