<script setup lang="ts">
import type { SaisieExercice } from '~/api/budget.types'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import FenetreEnveloppe from '~/components/budget/FenetreEnveloppe.vue'
import PopinEquipesPortefeuille from '~/components/budget/PopinEquipesPortefeuille.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import PastilleEcartEquipes from '~/components/parametrage/PastilleEcartEquipes.vue'
import { useEcartEquipes } from '~/composables/useEcartEquipes'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { trimestreDeReference } from '~/utils/equipes'
import { type LectureExerciceApi, type LigneEnveloppeApi } from '~/utils/budget'
import { teintePortefeuille } from '~/utils/roadmap'

/**
 * Enveloppes par portefeuille (maquette 30) : enveloppe saisissable (optionnelle), run nouveau et demandé calculés par le serveur, barre
 * de consommation du demandé dans la référence (l'enveloppe, ou la réserve sans enveloppe : barre grise « x % de la réserve »), total et
 * réserve non affectée. Le niveau de consommation (ok, attention, dépasse) et l'écart sont annoncés par l'API : on les affiche.
 */
const props = defineProps<{ lecture: LectureExerciceApi; modifiable: boolean; libelle: (code: string) => string }>()
const emit = defineEmits<{ saisir: SaisieExercice }>()
const { t } = useI18n()
const { formaterMontantK: formaterK } = useFormatBudget()
// Signal en lecture seule : capacité fixée − coût des équipes actives du trimestre de référence de l'exercice. Le Budget n'en reçoit rien.
const { lignes: ecarts, charger: chargerEcart } = useEcartEquipes()
const trimestreEcart = computed(() => trimestreDeReference(Number(props.lecture.exercice.id.slice(4))))
onMounted(() => chargerEcart(trimestreEcart.value))
watch(trimestreEcart, (q) => chargerEcart(q))
const codes = computed(() => props.lecture.synthese.portefeuilles.map((p) => p.portefeuille))
const enveloppeDe = (code: string): number | null => props.lecture.exercice.portefeuilles.find((x) => x.portefeuille === code)?.enveloppe ?? null
const surReserve = computed(() => props.lecture.synthese.portefeuilles.filter((p) => p.surReserve).map((p) => props.libelle(p.portefeuille)))

const lignes = computed(() => [
  ...props.lecture.synthese.portefeuilles.map((p) => ({
    cle: p.portefeuille,
    nature: 'portefeuille',
    portefeuille: p.portefeuille,
    surReserve: p.surReserve,
    teinte: teintePortefeuille(codes.value, p.portefeuille),
    enveloppe: enveloppeDe(p.portefeuille),
    runNouveau: p.runNouveau,
    demande: props.lecture.complements.portefeuilles[p.portefeuille]?.demande ?? 0,
    conso: props.lecture.complements.portefeuilles[p.portefeuille]?.consommation ?? null,
  })),
  { cle: 'total', nature: 'total' },
  ...(props.lecture.synthese.reserve === null ? [] : [{ cle: 'reserve', nature: 'reserve' }, { cle: 'disponible', nature: 'disponible' }]),
])
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'portefeuille', libelle: t('budget.param.portefeuille'), tri: false, filtre: false },
  { cle: 'enveloppe', libelle: t('budget.param.enveloppe'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'run', libelle: t('budget.param.run_nouveau'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'demande', libelle: t('budget.param.demande'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'consommation', libelle: t('budget.param.consommation'), tri: false, filtre: false },
  { cle: 'staffingk', libelle: t('budget.exercice_budgetaire.colonne.staffing_k'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'etp', libelle: t('budget.exercice_budgetaire.colonne.etp'), tri: false, filtre: false, aligne: 'droite' },
  { cle: 'staffing', libelle: t('budget.exercice_budgetaire.colonne.voyant'), tri: false, filtre: false },
  { cle: 'equipes', libelle: t('budget.exercice_budgetaire.colonne.equipes'), tri: false, filtre: false, aligne: 'droite' },
])
const classeLigne = (l: Readonly<Record<string, unknown>>): string | undefined => (l['nature'] === 'total' || l['nature'] === 'disponible' ? 'total' : l['nature'] === 'reserve' ? 'secondaire' : undefined)
const saisir = (portefeuille: string, v: number | string | null): void =>
  emit('saisir', 'definirParametresPortefeuilleExercice', { portefeuille, enveloppe: v === null ? null : Math.round(Number(v)) })
// Fenêtre de l'enveloppe (stylo ou « + ») et popin des équipes, toutes deux propres à un portefeuille ; la popin se rouvre depuis la fenêtre sans A/R.
const enveloppeOuverte = ref<string | null>(null)
const equipesOuvertes = ref<string | null>(null)
const valider = (euros: number | null): void => {
  if (enveloppeOuverte.value !== null) saisir(enveloppeOuverte.value, euros)
}
/** UX-E04-F21 : option activée, la fenêtre d'un portefeuille saisit ses lignes ; chaque geste est envoyé (le total est celui du serveur). */
const ventile = computed(() => props.lecture.exercice.ventilation === true)
const lignesDe = (code: string): readonly LigneEnveloppeApi[] => props.lecture.exercice.portefeuilles.find((x) => x.portefeuille === code)?.enveloppeLignes ?? []
const changerLignes = (liste: readonly LigneEnveloppeApi[]): void => {
  if (enveloppeOuverte.value !== null) emit('saisir', 'definirParametresPortefeuilleExercice', { portefeuille: enveloppeOuverte.value, enveloppeLignes: liste })
}
const equipesChangees = (): void => void chargerEcart(trimestreEcart.value)
const voirEquipes = (): void => {
  equipesOuvertes.value = enveloppeOuverte.value
  enveloppeOuverte.value = null
}
const est = (l: Readonly<Record<string, unknown>>, nature: string): boolean => l['nature'] === nature
/** A10 : les enveloppes des portefeuilles dépassent le disponible. Alerte du serveur (RG-EXE-09), dite ici, à côté de la réserve négative ; jamais un blocage. */
const alerteEnveloppes = computed(() => props.lecture.synthese.alertes.find((a) => a.code === 'enveloppes_depassent_disponible'))
</script>

<template>
  <Carte :titre="t('budget.param.portefeuilles_titre')">
    <template #action>
      <small class="aide">{{ t('budget.param.portefeuilles_aide') }}</small>
    </template>
    <p
      v-if="alerteEnveloppes !== undefined"
      role="status"
      class="alerte-enveloppes"
      data-testid="alerte-enveloppes"
    >
      {{ t('budget.alerte.enveloppes_depassent_disponible', { somme: formaterK(lecture.synthese.sommeEnveloppes), disponible: formaterK(lecture.synthese.detail.disponible ?? 0) }) }}
    </p>
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="cle"
      :classe-ligne="classeLigne"
      dense
    >
      <template #cell-portefeuille="{ ligne }">
        <template v-if="est(ligne, 'portefeuille')">
          <span
            class="bulle"
            :class="`portefeuille--${ligne['teinte']}`"
            aria-hidden="true"
          />{{ libelle(ligne['portefeuille'] as string) }}
        </template>
        <template v-else-if="est(ligne, 'total')">
          {{ t('budget.param.total_enveloppes') }}
        </template>
        <template v-else-if="est(ligne, 'reserve')">
          {{ t('budget.param.reserve') }}
        </template>
        <template v-else>
          {{ t('budget.param.disponible_exercice') }}
        </template>
      </template>
      <template #cell-enveloppe="{ ligne }">
        <span
          v-if="est(ligne, 'portefeuille')"
          class="montant"
        >
          {{ ligne['enveloppe'] === null ? t('socle.cellule.vide') : formaterK((enveloppeDe(ligne['portefeuille'] as string) ?? 0)) }}
          <template v-if="modifiable">
            <BoutonPlus
              v-if="ligne['enveloppe'] === null"
              petit
              :libelle="t('budget.exercice_budgetaire.fixer', { portefeuille: libelle(ligne['portefeuille'] as string) })"
              @click="enveloppeOuverte = ligne['portefeuille'] as string"
            />
            <button
              v-else
              type="button"
              class="crayon"
              :aria-label="t('budget.exercice_budgetaire.modifier', { portefeuille: libelle(ligne['portefeuille'] as string) })"
              :title="t('budget.exercice_budgetaire.modifier', { portefeuille: libelle(ligne['portefeuille'] as string) })"
              @click="enveloppeOuverte = ligne['portefeuille'] as string"
            >
              <span aria-hidden="true">{{ t('budget.exercice_budgetaire.glyphe_modifier') }}</span>
            </button>
          </template>
        </span>
        <template v-else-if="est(ligne, 'total')">
          {{ formaterK(lecture.synthese.sommeEnveloppes) }}
        </template>
        <span
          v-else-if="est(ligne, 'reserve')"
          data-testid="reserve"
        >{{ formaterK(lecture.synthese.reserve ?? 0) }}</span>
        <span
          v-else
          data-testid="disponible-exercice"
        >{{ formaterK(lecture.synthese.sommeEnveloppes + (lecture.synthese.reserve ?? 0)) }}</span>
      </template>
      <template #cell-staffingk="{ ligne }">
        <template v-if="est(ligne, 'portefeuille')">
          {{ ecarts.get(ligne['portefeuille'] as string)?.coutAnnuel == null ? t('socle.cellule.vide') : formaterK(ecarts.get(ligne['portefeuille'] as string)!.coutAnnuel!) }}
        </template>
      </template>
      <template #cell-etp="{ ligne }">
        <template v-if="est(ligne, 'portefeuille')">
          {{ ecarts.get(ligne['portefeuille'] as string)?.statut === 'aucune_equipe' || ecarts.get(ligne['portefeuille'] as string) === undefined ? t('socle.cellule.vide') : ecarts.get(ligne['portefeuille'] as string)!.etpStaffes }}
        </template>
      </template>
      <template #cell-staffing="{ ligne }">
        <template v-if="est(ligne, 'portefeuille')">
          <PastilleEcartEquipes
            annuel
            :ligne="ecarts.get(ligne['portefeuille'] as string)"
            :trimestre="trimestreEcart"
          />
        </template>
      </template>
      <template #cell-equipes="{ ligne }">
        <template v-if="est(ligne, 'portefeuille')">
          <button
            type="button"
            class="bouton-equipes"
            @click="equipesOuvertes = ligne['portefeuille'] as string"
          >
            {{ t('budget.exercice_budgetaire.equipes') }}
          </button>
        </template>
      </template>
      <template #cell-run="{ ligne }">
        <template v-if="est(ligne, 'portefeuille')">
          {{ formaterK(ligne['runNouveau'] as number) }}
        </template>
        <template v-else-if="est(ligne, 'total')">
          {{ formaterK(lecture.complements.runNouveau) }}
        </template>
      </template>
      <template #cell-demande="{ ligne }">
        <template v-if="est(ligne, 'portefeuille')">
          {{ formaterK(ligne['demande'] as number) }}
        </template>
        <template v-else-if="est(ligne, 'total')">
          {{ formaterK(lecture.complements.demande) }}
        </template>
      </template>
      <template #cell-consommation="{ ligne }">
        <template v-if="est(ligne, 'portefeuille')">
          <template v-if="ligne['conso']">
            <div
              class="barre"
              role="meter"
              :aria-valuenow="(ligne['conso'] as { pourcent: number }).pourcent"
              aria-valuemin="0"
              aria-valuemax="100"
              :aria-label="`${t('budget.param.consommation')} · ${libelle(ligne['portefeuille'] as string)}`"
            >
              <i
                :class="ligne['surReserve'] && (ligne['conso'] as { niveau: string }).niveau !== 'depasse' ? 'niveau-reserve' : `niveau-${(ligne['conso'] as { niveau: string }).niveau}`"
                :style="{ width: `${Math.min(100, (ligne['conso'] as { pourcent: number }).pourcent)}%` }"
              />
            </div>
            <span
              class="aide"
              :class="{ rouge: (ligne['conso'] as { niveau: string }).niveau === 'depasse' }"
            >{{ (ligne['conso'] as { niveau: string }).niveau === 'depasse' ? t('budget.param.au_dela', { montant: formaterK((ligne['conso'] as { ecart: number }).ecart) }) : t(ligne['surReserve'] ? 'budget.param.part_reserve' : 'budget.param.part', { part: (ligne['conso'] as { pourcent: number }).pourcent }) }}</span>
          </template>
          <span
            v-else
            class="aide"
          >{{ t('budget.param.sans_reference') }}</span>
        </template>
        <template v-else-if="est(ligne, 'reserve')">
          {{ t('budget.param.reserve_detail', { disponible: formaterK(lecture.synthese.detail.disponible ?? 0), somme: formaterK(lecture.synthese.sommeEnveloppes) }) }}
          <template v-if="surReserve.length > 0">
            · {{ t('budget.param.reserve_portefeuilles', { liste: surReserve.join(', ') }, surReserve.length) }}
          </template>
        </template>
      </template>
    </Tableau>
    <FenetreEnveloppe
      v-if="enveloppeOuverte !== null"
      :libelle="libelle(enveloppeOuverte)"
      :enveloppe="enveloppeDe(enveloppeOuverte)"
      :ligne="ecarts.get(enveloppeOuverte)"
      :trimestre="trimestreEcart"
      :ventilation="ventile ? { lignes: lignesDe(enveloppeOuverte), total: enveloppeDe(enveloppeOuverte), modifiable } : undefined"
      @lignes="changerLignes"
      @valider="valider"
      @equipes="voirEquipes"
      @ferme="enveloppeOuverte = null"
    />
    <PopinEquipesPortefeuille
      v-if="equipesOuvertes !== null"
      :portefeuille="equipesOuvertes"
      :libelle="libelle(equipesOuvertes)"
      :trimestre="trimestreEcart"
      @change="equipesChangees"
      @ferme="equipesOuvertes = null"
    />
  </Carte>
</template>

<style scoped>
.alerte-enveloppes { margin: 0 0 0.75rem; padding: 0.6rem 0.8rem; border-radius: var(--rayon); border: 1px solid color-mix(in srgb, var(--statut-attente) 50%, var(--bordure)); background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); font-size: 0.86rem; }
.montant { display: inline-flex; align-items: center; gap: 0.4rem; }
.crayon { font: inherit; border: 0; background: none; color: var(--couleur-accent); cursor: pointer; padding: 0 0.25rem; }
.bouton-equipes { font: inherit; font-weight: 600; white-space: nowrap; color: var(--couleur-accent); background: var(--surface); border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); padding: 0.25rem 0.8rem; cursor: pointer; }
.bouton-equipes:hover { background: var(--surface-douce); }
:deep(td:has(.ecart-equipes)) { white-space: nowrap; }
.aide { color: var(--texte-secondaire); font-size: 0.8rem; }
.rouge { color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
.bulle { display: inline-block; width: 0.6rem; height: 0.6rem; margin-right: 0.4rem; border-radius: 50%; vertical-align: middle; background: var(--c, var(--portefeuille-0)); }
.portefeuille--1 { --c: var(--portefeuille-1); }
.portefeuille--2 { --c: var(--portefeuille-2); }
.portefeuille--3 { --c: var(--portefeuille-3); }
.portefeuille--4 { --c: var(--portefeuille-4); }
.portefeuille--5 { --c: var(--portefeuille-5); }
.portefeuille--6 { --c: var(--portefeuille-6); }
.barre { display: flex; height: 0.7rem; border-radius: 99px; overflow: hidden; background: var(--surface-douce); }
.barre i { display: block; height: 100%; }
.niveau-ok { background: var(--statut-conforme); }
.niveau-attention { background: var(--statut-attente); }
.niveau-depasse { background: var(--statut-ecart); }
.niveau-reserve { background: var(--statut-brouillon); }
</style>
