<script setup lang="ts">
import type { ChampsFonctionTransverse, SaisieExercice } from '~/api/budget.types'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PastilleValeur from '~/components/budget/PastilleValeur.vue'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import Carte from '~/components/socle/Carte.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import FormulaireCommande from '~/components/socle/FormulaireCommande.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { actionFonctionTransverse, type LectureExerciceApi } from '~/utils/budget'
import type { CouleurStatut } from '~/utils/statuts'

/**
 * Fonctions transverses (maquette 30) : % du build et pool en ETP saisissables, charge des demandes calculée par le serveur, pastille
 * « dépasse » quand la charge excède le pool. Une fonction se désactive, jamais ne se supprime (l'état oui/non est une pastille éditable).
 * « + » crée une fonction (formulaire de commande commun). Sans l'extension Capacité, ni pool ni charge en ETP ne sortent de l'API :
 * leurs colonnes disparaissent.
 */
const props = defineProps<{ lecture: LectureExerciceApi; modifiable: boolean; avecEtp: boolean }>()
const emit = defineEmits<{ saisir: SaisieExercice; change: [] }>()
const { t, te } = useI18n()
const { formaterMontantK, formaterNombre } = useFormatBudget()
const creation = ref(false)
const vide = (): string => t('socle.cellule.vide')
const nom = (code: string, libelle: string | null): string => libelle ?? (te(`budget.transverse.${code}`) ? t(`budget.transverse.${code}`) : code)
const parFonction = (code: string): { chargeEtp?: number; depasse?: boolean } | undefined => props.lecture.complements.transverses.parFonction[code]
const saisir = (code: string, champs: Omit<ChampsFonctionTransverse, 'code'>): void => emit('saisir', 'definirFonctionTransverse', { code, ...champs })
const fait = (): void => {
  creation.value = false
  emit('change')
}

const OUI_NON = ['oui', 'non'] as const
const COULEURS: Readonly<Record<string, CouleurStatut>> = { oui: 'conforme', non: 'brouillon' }
const libelleOuiNon = (c: string): string => t(`budget.param.${c}`)

const lignes = computed(() => [
  ...props.lecture.exercice.transverses.map((f) => ({ cle: f.code, total: false, code: f.code, libelle: f.libelle, pourcentage: f.pourcentage, capaciteEtp: f.capaciteEtp, active: f.active })),
  { cle: 'total', total: true },
])
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'fonction', libelle: t('budget.param.fonction'), tri: false, filtre: false },
  { cle: 'pourcentage', libelle: t('budget.param.pourcentage_build'), tri: false, filtre: false, aligne: 'droite' },
  ...(props.avecEtp
    ? ([
        { cle: 'pool', libelle: t('budget.param.pool_etp'), tri: false, filtre: false, aligne: 'droite' },
        { cle: 'charge', libelle: t('budget.param.charge_demandes'), tri: false, filtre: false, aligne: 'droite' },
      ] as const)
    : []),
  { cle: 'active', libelle: t('budget.param.active'), tri: false, filtre: false },
])
const classeLigne = (l: Readonly<Record<string, unknown>>): string | undefined => (l['total'] === true ? 'total' : undefined)
const code = (l: Readonly<Record<string, unknown>>): string => l['code'] as string
const libelleDe = (l: Readonly<Record<string, unknown>>): string => nom(code(l), l['libelle'] as string | null)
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
      {{ t('budget.param.transverses_aide', { build: formaterMontantK(lecture.complements.demande), jours: lecture.exercice.joursProductifsEtpAn }) }}
    </p>
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="cle"
      :classe-ligne="classeLigne"
      dense
    >
      <template #cell-fonction="{ ligne }">
        <template v-if="ligne['total'] === true">
          {{ t('budget.param.total') }}
        </template>
        <span
          v-else
          :data-fonction="code(ligne)"
        >{{ libelleDe(ligne) }}</span>
      </template>
      <template #cell-pourcentage="{ ligne }">
        <template v-if="ligne['total'] === true">
          {{ lecture.complements.transverses.pourcentage }} {{ t('budget.unite.pourcent') }}
        </template>
        <ChampSaisie
          v-else
          :model-value="(ligne['pourcentage'] as number)"
          :modifiable="modifiable"
          :etiquette="`${t('budget.param.pourcentage_build')} · ${libelleDe(ligne)}`"
          :largeur="4"
          @valider="(v) => v !== null && saisir(code(ligne), { pourcentage: Number(v) })"
        />
      </template>
      <template #cell-pool="{ ligne }">
        <template v-if="ligne['total'] === true">
          {{ lecture.complements.transverses.poolEtp === undefined ? vide() : formaterNombre(lecture.complements.transverses.poolEtp) }}
        </template>
        <ChampSaisie
          v-else
          :model-value="(ligne['capaciteEtp'] as number | null)"
          :modifiable="modifiable"
          :etiquette="`${t('budget.param.pool_etp')} · ${libelleDe(ligne)}`"
          :repli="vide()"
          :largeur="4"
          effacable
          @valider="saisir(code(ligne), { capaciteEtp: $event === null ? null : Number($event) })"
        />
      </template>
      <template #cell-charge="{ ligne }">
        <template v-if="ligne['total'] === true">
          {{ lecture.complements.transverses.chargeEtp === undefined ? vide() : `${formaterNombre(lecture.complements.transverses.chargeEtp)} ${t('budget.unite.etp')}` }}
        </template>
        <template v-else>
          {{ parFonction(code(ligne))?.chargeEtp === undefined ? vide() : `${formaterNombre(parFonction(code(ligne))?.chargeEtp ?? 0)} ${t('budget.unite.etp')}` }}
        </template>
      </template>
      <template #cell-active="{ ligne }">
        <template v-if="ligne['total'] !== true">
          <PastilleValeur
            :valeur="ligne['active'] ? 'oui' : 'non'"
            :options="OUI_NON"
            :libelles="libelleOuiNon"
            :vide="vide()"
            :couleurs="COULEURS"
            :etiquette="`${t('budget.param.active')} · ${libelleDe(ligne)} : ${libelleOuiNon(ligne['active'] ? 'oui' : 'non')}`"
            :menu="t('budget.param.active')"
            :modifiable="modifiable"
            @choisi="(v) => saisir(code(ligne), { active: v === 'oui' })"
          />
          <Pill
            v-if="avecEtp && parFonction(code(ligne))?.depasse === true"
            :libelle="t('budget.param.depasse')"
            couleur="ecart"
            class="depasse"
          />
        </template>
      </template>
    </Tableau>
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
.aide { color: var(--texte-secondaire); font-size: 0.8rem; }
.intro { margin: 0 0 0.75rem; }
.depasse { margin-left: 0.35rem; }
</style>
