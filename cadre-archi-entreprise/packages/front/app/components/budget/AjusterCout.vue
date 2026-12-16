<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonFiche from '~/components/budget/fiche/BoutonFiche.vue'
import ZoneTexteFiche from '~/components/budget/fiche/ZoneTexteFiche.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { lireErreurApi } from '~/utils/actions'
import { type ApercuArbitrageApi, type FicheArbitrageApi } from '~/utils/fiche-arbitrage'

/**
 * Ajustement du coût total (UX-E04-F06, F07, L6) ; depuis F20 (Q2), dans l'onglet Budget de la fiche complète (`AjustementInitiative`), la fiche latérale
 * gardant la revue du reste à faire. Le nouveau coût total, à la hausse ou à la baisse, se saisit en euros ; le serveur calcule
 * l'avant / après (l'écart est imputé au prorata du build de l'exercice et du report, RG-AJU-02) et le refus éventuel (`previsualiserArbitrage`).
 * « Acter l'ajustement » n'est actif que sur un aperçu à jour sans refus ; le motif est facultatif ; la commande est `acterAjustement`. Le front n'affiche que
 * les valeurs du serveur.
 */
const props = defineProps<{ fiche: FicheArbitrageApi; edition: boolean }>()
const emit = defineEmits<{ modifie: [] }>()
const { t } = useI18n()
const api = useApiBudget()
const { formaterK, formaterMontantK, formaterNombre, ecartBuild } = useFormatBudget()
/** Écart de durée effective, signé, en trimestres ; « — » sans écart (mise en forme, aucune règle). */
const ecartDuree = (avant: number, apres: number): string => (avant === apres ? '—' : t('budget.ajuster.ecart_duree', { n: apres - avant > 0 ? `+${apres - avant}` : `−${avant - apres}` }))
const peut = computed(() => props.edition && props.fiche.droits.ajustement)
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
const peutActer = computed(() => peut.value && apercuAJour.value && apercu.value?.refus === null && !acteEnvoi.envoi.value)

/** Lit l'aperçu de `cible` ; seule la réponse de la dernière saisie compte, une réponse périmée est jetée. */
const lireApercu = async (cible: number, mien: number): Promise<void> => {
  try {
    const lu = await api.previsualiserArbitrage({ id: props.fiche.initiative, exercice: props.fiche.exercice, coutTotal: cible })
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
const previsualiser = async (euros: number | string | null): Promise<void> => {
  const mien = ++numero
  apercu.value = null
  apercuPour.value = null
  apercuEnvoi.erreur.value = ''
  acteEnvoi.erreur.value = ''
  if (typeof euros !== 'number') {
    saisi.value = null
    return
  }
  const cible = Math.round(euros)
  saisi.value = cible
  await lireApercu(cible, mien)
}
const acter = async (): Promise<void> => {
  if (!peutActer.value || saisi.value === null) return
  const cible = saisi.value
  let conflit = false
  const ok = await acteEnvoi.executer(async () => {
    try {
      await api.acterAjustement({
        id: props.fiche.initiative, empreinte: props.fiche.budget.empreinte, exercice: props.fiche.exercice, coutTotal: cible,
        ...(motif.value.trim() === '' ? {} : { motif: motif.value.trim() }),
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
  cle, libelle: t(`budget.ajuster.colonne.${cle}`), ...(cle === 'ligne' ? { entete: true } : { aligne: 'droite' as const }),
})))
const lignes = computed(() => {
  const p = apercu.value
  if (p === null) return []
  const ligne = (cle: 'coutTotal' | 'build' | 'report', avant: number, apres: number) => ({
    cle, ligne: t(`budget.ajuster.ligne.${cle}`), avant: formaterK(avant), apres: formaterK(apres), delta: ecartBuild(avant, apres),
  })
  const duree = { cle: 'duree', ligne: t('budget.ajuster.ligne.duree'), avant: t('budget.ajuster.duree', { n: p.avant.dureeEffective }), apres: t('budget.ajuster.duree', { n: p.apres.dureeEffective }), delta: ecartDuree(p.avant.dureeEffective, p.apres.dureeEffective) }
  return [ligne('coutTotal', p.avant.coutTotalAlloue, p.apres.coutTotalAlloue), ligne('build', p.avant.buildExercice, p.apres.buildExercice), ligne('report', p.avant.report, p.apres.report), duree]
})
</script>

<template>
  <div
    class="ajuster"
    data-testid="ajuster-cout"
  >
    <p class="discret">
      {{ t('budget.ajuster.intro') }}
    </p>
    <p
      v-if="!edition"
      class="discret"
      data-testid="ajuster-lecture"
    >
      {{ t('budget.ajuster.lecture') }}
    </p>
    <p
      v-else-if="!fiche.droits.ajustement"
      class="discret"
      data-testid="ajuster-non-modifiable"
    >
      {{ t('budget.ajuster.non_modifiable') }}
    </p>
    <p>
      {{ t('budget.ajuster.situation', {
        demande: formaterMontantK(fiche.budget.montants.coutTotalDemande),
        alloue: formaterMontantK(fiche.budget.montants.coutTotalAlloue),
        anterieure: formaterMontantK(fiche.budget.montants.partAnterieure),
      }) }}
    </p>
    <div class="nouveau">
      <span aria-hidden="true">{{ t('budget.ajuster.nouveau') }}</span>
      <ChampSaisie
        :model-value="saisi"
        unite="€"
        :largeur="9"
        :etiquette="t('budget.ajuster.nouveau')"
        :modifiable="peut"
        :repli="formaterNombre(fiche.budget.montants.coutTotalAlloue, 0)"
        @valider="previsualiser"
      />
    </div>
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
      {{ t('budget.ajuster.aucun_apercu') }}
    </p>
    <template v-if="peut">
      <label class="motif">
        <span>{{ t('budget.ajuster.motif') }}</span>
        <ZoneTexteFiche
          v-model="motif"
          rows="2"
          maxlength="500"
          :placeholder="t('budget.ajuster.motif_placeholder')"
          data-testid="ajuster-motif"
        />
      </label>
      <BoutonFiche
        :disabled="!peutActer"
        data-testid="ajuster-acter"
        @click="acter"
      >
        {{ t('budget.ajuster.acter') }}
      </BoutonFiche>
    </template>
  </div>
</template>

<style scoped>
.ajuster { display: grid; gap: 0.8rem; min-width: 0; }
@media (max-width: 56.25rem) { .ajuster { grid-template-columns: minmax(0, 1fr); } }
.ajuster p { margin: 0; }
.discret { color: var(--texte-secondaire); }
.nouveau { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
.motif { display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { .motif { grid-template-columns: minmax(0, 1fr); } }
</style>
