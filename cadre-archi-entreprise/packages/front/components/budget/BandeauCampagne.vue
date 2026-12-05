<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import CapaciteBandeau from '~/components/budget/CapaciteBandeau.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { SyntheseCampagneApi } from '~/utils/campagne'

/**
 * Bandeau de synthèse de la campagne (F08), commun à toutes les vues : une ligne (enveloppe, disponible, total ferme, avec « à placer », écart)
 * et, déplié, le détail par enveloppe, la réserve non affectée et la capacité interne. Tout vient du serveur (`synthese`) ; on formate, on ne calcule rien.
 */
const props = defineProps<{ synthese: SyntheseCampagneApi; deplie: boolean; libelle: (code: string) => string }>()
const emit = defineEmits<{ basculer: [] }>()
const { t } = useI18n()
const { formaterMontant } = useFormatBudget()
const corps = useId()
const euros = (v: number | null): string => (v === null ? t('budget.campagne.non_saisi') : formaterMontant(v))
const signe = (v: number | null): string => (v === null ? t('budget.campagne.non_saisi') : `${v > 0 ? '+' : ''}${formaterMontant(v)}`)

const detailEnveloppe = computed(() => [
  { libelle: t('budget.campagne.detail.frais_structure'), valeur: euros(props.synthese.fraisStructure) },
  { libelle: t('budget.campagne.detail.run_existant'), valeur: euros(props.synthese.runExistant) },
  { libelle: t('budget.campagne.detail.reliquats'), valeur: euros(props.synthese.reliquats) },
])
const detailEcart = computed(() => [{ libelle: t('budget.campagne.detail.ecart_ferme'), valeur: signe(props.synthese.ecartFerme) }])
const detailProvisoire = computed(() => [{ libelle: t('budget.campagne.detail.dont_provisoire'), valeur: euros(props.synthese.provisoire) }])

const COLONNES = computed<readonly Colonne[]>(() => [
  { cle: 'enveloppe', libelle: t('budget.campagne.colonne.enveloppe'), tri: false, entete: true },
  { cle: 'reference', libelle: t('budget.campagne.colonne.reference'), tri: false, aligne: 'droite' },
  { cle: 'total', libelle: t('budget.campagne.colonne.total'), tri: false, aligne: 'droite' },
  { cle: 'provisoire', libelle: t('budget.campagne.colonne.provisoire'), tri: false, aligne: 'droite' },
  { cle: 'report', libelle: t('budget.campagne.colonne.report'), tri: false, aligne: 'droite' },
  { cle: 'ecart', libelle: t('budget.campagne.colonne.ecart'), tri: false, aligne: 'droite' },
])
const lignes = computed(() => [
  ...props.synthese.portefeuilles.map((l) => ({
    cle: l.portefeuille ?? '_sans',
    enveloppe: l.portefeuille === null ? t('budget.campagne.sans_portefeuille') : props.libelle(l.portefeuille),
    reference: l.reference === null ? t('budget.campagne.non_saisi') : t(l.surReserve ? 'budget.campagne.sur_reserve' : 'budget.campagne.enveloppe_de', { montant: euros(l.reference) }),
    total: euros(l.total), provisoire: l.provisoire > 0 ? euros(l.provisoire) : '—', report: l.report > 0 ? euros(l.report) : '—', ecart: signe(l.ecart), depasse: (l.ecart ?? 0) < 0,
  })),
  { cle: '_reserve', enveloppe: t('budget.campagne.reserve'), reference: euros(props.synthese.reserve), total: '', provisoire: '', report: '', ecart: '', depasse: false },
  { cle: '_total', enveloppe: t('budget.campagne.total'), reference: '', total: euros(props.synthese.avecAPlacer), provisoire: euros(props.synthese.provisoire), report: euros(props.synthese.report), ecart: signe(props.synthese.ecart), depasse: false },
])
const classeLigne = (l: Readonly<Record<string, unknown>>): string | undefined => (l['cle'] === '_total' ? 'total' : l['cle'] === '_reserve' ? 'secondaire' : undefined)
</script>

<template>
  <section
    class="bandeau"
    :aria-label="t('budget.campagne.bandeau.etiquette')"
    data-testid="bandeau-campagne"
  >
    <div class="ligne">
      <dl class="indicateurs">
        <div class="indicateur">
          <dt>{{ t('budget.campagne.indicateur.enveloppe') }}</dt>
          <dd>
            <Infobulle
              :titre="t('budget.campagne.detail.titre_enveloppe')"
              :lignes="detailEnveloppe"
            >
              <strong data-testid="ind-enveloppe">{{ euros(synthese.enveloppe) }}</strong>
            </Infobulle>
          </dd>
        </div>
        <div class="indicateur">
          <dt>{{ t('budget.campagne.indicateur.disponible') }}</dt>
          <dd><strong data-testid="ind-disponible">{{ euros(synthese.disponible) }}</strong></dd>
        </div>
        <div class="indicateur">
          <dt>{{ t('budget.campagne.indicateur.ferme') }}</dt>
          <dd><strong data-testid="ind-ferme">{{ euros(synthese.ferme) }}</strong></dd>
        </div>
        <div class="indicateur">
          <dt>{{ t('budget.campagne.indicateur.avec_a_placer') }}</dt>
          <dd>
            <Infobulle :lignes="detailProvisoire">
              <em data-testid="ind-avec-a-placer">{{ euros(synthese.avecAPlacer) }}</em>
            </Infobulle>
          </dd>
        </div>
        <div class="indicateur">
          <dt>{{ t('budget.campagne.indicateur.ecart') }}</dt>
          <dd>
            <Infobulle :lignes="detailEcart">
              <strong
                :class="{ depasse: (synthese.ecart ?? 0) < 0 }"
                data-testid="ind-ecart"
              >{{ signe(synthese.ecart) }}</strong>
            </Infobulle>
          </dd>
        </div>
      </dl>
      <button
        type="button"
        class="chevron"
        :aria-expanded="deplie"
        :aria-controls="corps"
        :aria-label="t(deplie ? 'budget.campagne.bandeau.replier' : 'budget.campagne.bandeau.deplier')"
        data-testid="bandeau-chevron"
        @click="emit('basculer')"
      >
        <span aria-hidden="true">{{ deplie ? '▾' : '▸' }}</span>
      </button>
    </div>
    <div
      :id="corps"
      class="detail"
      :hidden="!deplie"
    >
      <template v-if="deplie">
        <MessageErreur
          v-if="synthese.alertes.includes('enveloppes_superieures_au_disponible')"
          :message="t('budget.campagne.alerte.enveloppes_superieures_au_disponible', { somme: euros(synthese.sommeEnveloppes), disponible: euros(synthese.disponible) })"
        />
        <Tableau
          :colonnes="COLONNES"
          :lignes="lignes"
          cle-ligne="cle"
          :class-ligne="classeLigne"
          dense
          lisible
          class="par-enveloppe"
        />
        <CapaciteBandeau
          v-if="synthese.capacite !== null"
          :capacite="synthese.capacite"
          :portefeuilles="synthese.portefeuilles"
          :libelle="libelle"
        />
      </template>
    </div>
  </section>
</template>

<style scoped>
.bandeau { background: var(--bandeau-fond); border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.6rem 1rem; display: grid; gap: 0.75rem; }
.ligne { display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.indicateurs { display: flex; flex-wrap: wrap; gap: 0.4rem 2rem; margin: 0; }
.indicateur { display: grid; gap: 0.1rem; }
dt { color: var(--texte-secondaire); font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; }
dd { margin: 0; font-size: 1.05rem; font-variant-numeric: tabular-nums; }
em { font-style: italic; }
.depasse { color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
.chevron { font: inherit; border: 1px solid var(--bordure-controle); background: var(--surface); color: var(--texte); border-radius: var(--rayon-petit); padding: 0.2rem 0.6rem; cursor: pointer; }
.chevron:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.detail { display: grid; gap: 0.75rem; }
.detail[hidden] { display: none; }
</style>
