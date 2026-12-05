<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { lireErreurApi } from '~/utils/actions'
import { kVersEuros } from '~/utils/budget'
import { urlApercu, type ApercuArbitrageApi, type FicheArbitrageApi } from '~/utils/fiche-arbitrage'

/**
 * Onglet « Réduire » de la fiche commune (UX-E04-F06, F07) : le nouveau coût total se saisit en k€ ; le serveur calcule l'avant / après (la coupe est
 * imputée d'abord sur le report, RG-RED-02) et le refus éventuel (`previsualiserArbitrage`). « Acter » n'est actif que sur un aperçu sans refus et un motif
 * non vide, et envoie `acterReduction`. Le front n'affiche que les valeurs du serveur.
 */
const props = defineProps<{ fiche: FicheArbitrageApi; edition: boolean }>()
const emit = defineEmits<{ modifie: [] }>()
const { t } = useI18n()
const api = useApi()
const { formaterK, formaterMontantK, ecartBuild } = useFormatBudget()
const peut = computed(() => props.edition && props.fiche.droits.reduction)
const saisi = ref<number | null>(null)
const apercu = ref<ApercuArbitrageApi | null>(null)
/** Coût (euros) que l'aperçu affiché prévisualise : « Acter » n'est actif que si c'est celui de la saisie. */
const apercuPour = ref<number | null>(null)
const motif = ref('')
const apercuEnvoi = useEnvoi({ generique: 'erreur.generique' })
const acteEnvoi = useEnvoi()
const refus = computed(() => (apercu.value?.refus ? t(`erreur.detail.${apercu.value.refus}`) : ''))
/** Un seul message : l'échec de l'acte, sinon le refus du serveur, sinon l'échec de l'aperçu. */
const message = computed(() => acteEnvoi.erreur.value || refus.value || apercuEnvoi.erreur.value)
const apercuAJour = computed(() => apercu.value !== null && saisi.value !== null && apercuPour.value === saisi.value)
const peutActer = computed(() => peut.value && apercuAJour.value && apercu.value?.refus === null && motif.value.trim() !== '' && !acteEnvoi.envoi.value)

/** Lit l'aperçu de `cible` ; seule la réponse de la dernière saisie compte, une réponse périmée est jetée. */
const lireApercu = async (cible: number, mien: number): Promise<void> => {
  try {
    const lu = await api.lire<ApercuArbitrageApi>(urlApercu(props.fiche.initiative, props.fiche.exercice, { coutTotal: cible }))
    if (mien !== numero) return
    apercu.value = lu
    apercuPour.value = cible
  } catch (e) {
    if (mien === numero) apercuEnvoi.dire(e)
  }
}
/**
 * Saisie validée (Entrée ou sortie du champ) : l'aperçu précédent est retiré aussitôt, le serveur prévisualise la nouvelle valeur. Plusieurs saisies peuvent se
 * chevaucher (pas de `useEnvoi.executer`, qui ignorerait la seconde) : seule la réponse de la dernière compte.
 */
let numero = 0
const previsualiser = async (kEuros: number | string | null): Promise<void> => {
  const mien = ++numero
  apercu.value = null
  apercuPour.value = null
  apercuEnvoi.erreur.value = ''
  acteEnvoi.erreur.value = ''
  if (typeof kEuros !== 'number') {
    saisi.value = null
    return
  }
  const cible = kVersEuros(kEuros)
  saisi.value = cible
  await lireApercu(cible, mien)
}
const acter = async (): Promise<void> => {
  if (!peutActer.value || saisi.value === null) return
  const cible = saisi.value
  let conflit = false
  const ok = await acteEnvoi.executer(async () => {
    try {
      await api.ecrire('commandes/acterReduction', 'POST', {
        id: props.fiche.initiative, empreinte: props.fiche.budget.empreinte, exercice: props.fiche.exercice, coutTotal: cible, motif: motif.value.trim(),
      })
    } catch (e) {
      conflit = lireErreurApi(e).code === 'conflit_modification'
      throw e
    }
  })
  if (!ok) {
    // Quelqu'un a modifié l'initiative depuis la lecture : le message s'affiche, la fiche est relue et l'aperçu refait sur l'état courant (le motif est gardé).
    if (conflit) {
      emit('modifie')
      const mien = ++numero
      apercu.value = null
      apercuPour.value = null
      await lireApercu(cible, mien)
    }
    return
  }
  numero++
  saisi.value = null
  apercu.value = null
  apercuPour.value = null
  motif.value = ''
  emit('modifie')
}
const colonnes = computed<readonly Colonne[]>(() => (['ligne', 'avant', 'apres', 'delta'] as const).map((cle) => ({
  cle, libelle: t(`budget.reduire.colonne.${cle}`), ...(cle === 'ligne' ? { entete: true } : { aligne: 'droite' as const }),
})))
const lignes = computed(() => {
  const p = apercu.value
  if (p === null) return []
  const ligne = (cle: 'coutTotal' | 'report' | 'build', avant: number, apres: number) => ({
    cle, ligne: t(`budget.reduire.ligne.${cle}`), avant: formaterK(avant), apres: formaterK(apres), delta: ecartBuild(avant, apres),
  })
  return [
    ligne('coutTotal', p.avant.coutTotalAlloue, p.apres.coutTotalAlloue),
    ligne('report', p.avant.report, p.apres.report),
    ligne('build', p.avant.buildExercice, p.apres.buildExercice),
  ]
})
</script>

<template>
  <div
    class="reduire"
    data-testid="onglet-reduire"
  >
    <p class="discret">
      {{ t('budget.reduire.intro') }}
    </p>
    <p
      v-if="!edition"
      class="discret"
      data-testid="reduire-lecture"
    >
      {{ t('budget.reduire.lecture') }}
    </p>
    <p
      v-else-if="!fiche.droits.reduction"
      class="discret"
      data-testid="reduire-non-modifiable"
    >
      {{ t('budget.reduire.non_modifiable') }}
    </p>
    <p>
      {{ t('budget.reduire.situation', {
        demande: formaterMontantK(fiche.budget.montants.coutTotalDemande),
        alloue: formaterMontantK(fiche.budget.montants.coutTotalAlloue),
        anterieure: formaterMontantK(fiche.budget.montants.partAnterieure),
      }) }}
    </p>
    <label class="nouveau">
      <span>{{ t('budget.reduire.nouveau') }}</span>
      <ChampSaisie
        :model-value="saisi === null ? null : saisi / 1000"
        :etiquette="t('budget.reduire.nouveau')"
        :modifiable="peut"
        :repli="formaterK(fiche.budget.montants.coutTotalAlloue)"
        @valider="previsualiser"
      />
    </label>
    <MessageErreur :message="message" />
    <Tableau
      v-if="lignes.length > 0"
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="cle"
      dense
      lisible
    />
    <p
      v-else-if="peut && message === ''"
      class="discret"
    >
      {{ t('budget.reduire.aucun_apercu') }}
    </p>
    <template v-if="peut">
      <label class="motif">
        <span>{{ t('budget.reduire.motif') }}</span>
        <textarea
          v-model="motif"
          rows="2"
          maxlength="500"
          :placeholder="t('budget.reduire.motif_placeholder')"
          data-testid="reduire-motif"
        />
      </label>
      <button
        type="button"
        class="bouton"
        :disabled="!peutActer"
        data-testid="reduire-acter"
        @click="acter"
      >
        {{ t('budget.reduire.acter') }}
      </button>
    </template>
  </div>
</template>

<style scoped>
.reduire { display: grid; gap: 0.8rem; min-width: 0; }
.reduire p { margin: 0; }
.discret { color: var(--texte-secondaire); }
.nouveau { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
.motif { display: grid; gap: 0.3rem; }
.motif textarea { width: 100%; box-sizing: border-box; resize: vertical; font: inherit; padding: 0.5rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.bouton { justify-self: start; font: inherit; padding: 0.4rem 1rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.bouton:disabled { opacity: 0.5; cursor: default; }
</style>
