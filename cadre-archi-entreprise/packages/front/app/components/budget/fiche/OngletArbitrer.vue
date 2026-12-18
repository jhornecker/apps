<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonFiche from '~/components/budget/fiche/BoutonFiche.vue'
import FicheCasesCampagne from '~/components/budget/fiche/FicheCasesCampagne.vue'
import ZoneTexteFiche from '~/components/budget/fiche/ZoneTexteFiche.vue'
import PastilleValeur from '~/components/budget/PastilleValeur.vue'
import ChampSaisie from '~/components/socle/ChampSaisie.vue'
import IdLink from '~/components/socle/IdLink.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { COULEURS_PRIORITE, useGrilleGestes } from '~/composables/useGrilleGestes'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { lireErreurApi } from '~/utils/actions'
import { ligneDeFiche, type FicheArbitrageApi } from '~/utils/fiche-arbitrage'

/**
 * Onglet « Arbitrer » de la fiche commune (UX-E04-F07, F20) : cases Retenue et Projetée, priorité, démarrage, build de l'exercice et annotation, chacun écrit
 * dès le choix par la commande existante (V7-4) ; « dont années précédentes » (si non nul, Q3), « dont années suivantes (report) » et l'atterrissage de
 * l'exercice sont ceux du serveur. Un contrôle n'est actif que si `edition` (page en Édition ou stylo de la fiche) ET le droit annoncé.
 */
const props = defineProps<{ fiche: FicheArbitrageApi; edition: boolean; campagne: string | null }>()
const emit = defineEmits<{ modifie: [] }>()
const { t } = useI18n()
const api = useApiBudget()
const { formaterK, ecartK } = useFormatBudget()
const ligne = computed(() => ligneDeFiche(props.fiche))
const a = computed(() => props.fiche.arbitrage)
const droits = computed(() => props.fiche.droits)
const gestes = useGrilleGestes(() => emit('modifie'), computed(() => props.edition), () => props.fiche.exercice)
const { refusBuild, valeurPriorite, optionsPriorite, libelleOption, editablePriorite, choisirPriorite, choisirDemarrage, choisirBuild, libelleTrimestre, videDemarrage } = gestes
const annee = computed(() => Number(props.fiche.exercice.slice(-4)))
const k = (euros: number): string => formaterK(euros)

const annotation = ref(a.value.annotation ?? '')
watch(() => a.value.annotation, (v) => { annotation.value = v ?? '' })
const { erreur: erreurNote, executer } = useEnvoi()
const enregistrerNote = async (): Promise<void> => {
  const texte = annotation.value.trim()
  let conflit = false
  const ok = await executer(async () => {
    try {
      await api.definirAnnotationArbitrage({ id: props.fiche.initiative, empreinte: props.fiche.budget.empreinte, exercice: props.fiche.exercice, annotation: texte === '' ? null : texte })
    } catch (e) {
      conflit = lireErreurApi(e).code === 'conflit_modification'
      throw e
    }
  })
  // Conflit d'empreinte : le message reste affiché et la fiche est relue ; si la note a changé entre-temps, le champ reprend la note à jour.
  if (ok || conflit) emit('modifie')
}
const noteModifiee = computed(() => annotation.value.trim() !== (a.value.annotation ?? ''))
</script>

<template>
  <div
    class="arbitrer"
    data-testid="onglet-arbitrer"
  >
    <MessageErreur :message="refusBuild === null ? gestes.erreur.value : ''" />
    <FicheCasesCampagne
      :fiche="fiche"
      :campagne="campagne"
      :edition="edition"
      @modifie="emit('modifie')"
    />
    <dl class="champs">
      <dt>{{ t('budget.fiche.priorite') }}</dt>
      <dd>
        <PastilleValeur
          :valeur="valeurPriorite(ligne)"
          :options="optionsPriorite(ligne)"
          :libelles="libelleOption"
          :vide="t('budget.grille.non_retenue')"
          :couleurs="edition ? COULEURS_PRIORITE : undefined"
          :etiquette="t('budget.grille.changer_priorite', { id: fiche.initiative })"
          :menu="t('budget.grille.menu_priorite')"
          :modifiable="editablePriorite(ligne)"
          @choisi="(v) => choisirPriorite(ligne, v)"
        />
      </dd>
      <dt>{{ t('budget.fiche.demarrage') }}</dt>
      <dd>
        <PastilleValeur
          :valeur="a.demarrage"
          :options="fiche.options.demarrages"
          :libelles="libelleTrimestre"
          :vide="videDemarrage(ligne)"
          :etiquette="t('budget.grille.changer_demarrage', { id: fiche.initiative })"
          :menu="t('budget.grille.menu_demarrage')"
          :modifiable="edition && droits.planification"
          :effacable="a.demarrage !== null"
          @choisi="(v) => choisirDemarrage(ligne, v)"
        />
      </dd>
      <dt>{{ t('budget.fiche.build', { annee }) }}</dt>
      <dd>
        <ChampSaisie
          :model-value="a.buildExercice"
          unite="€"
          :largeur="9"
          :etiquette="t('budget.grille.changer_build', { id: fiche.initiative })"
          :modifiable="edition && droits.etalement"
          :erreur="refusBuild?.message ?? ''"
          effacable
          @valider="(v) => choisirBuild(ligne, v)"
        />
        <small class="discret">
          {{ t('budget.fiche.nominal_plafond', { nominal: t('budget.etaler.nominal', { montant: k(a.buildNominalExercice) }), plafond: t('budget.fiche.plafond', { montant: k(a.plafondBuildExercice) }) }) }}
        </small>
      </dd>
      <template v-if="fiche.budget.montants.partAnterieure > 0">
        <dt>{{ t('budget.fiche.dont_anterieures') }}</dt>
        <dd data-testid="fiche-anterieure">
          {{ k(fiche.budget.montants.partAnterieure) }}
        </dd>
      </template>
      <dt>{{ t('budget.fiche.dont_suivantes') }}</dt>
      <dd data-testid="fiche-report">
        {{ k(a.report) }}
      </dd>
    </dl>
    <p
      v-if="fiche.campagne.atterrissage.total !== null"
      class="atterrissage"
      data-testid="fiche-atterrissage"
    >
      <span>{{ t('budget.fiche.atterrissage') }}</span>
      <b :class="(fiche.campagne.atterrissage.ecart ?? 0) > 0 ? 'depasse' : 'dedans'">{{ t('budget.fiche.atterrissage_valeur', { total: k(fiche.campagne.atterrissage.total), ecart: ecartK(fiche.campagne.atterrissage.ecart) }) }}</b>
    </p>
    <section>
      <h4>{{ t('budget.fiche.alertes') }}</h4>
      <p
        v-if="a.alertes.length === 0"
        class="discret"
      >
        {{ t('budget.fiche.aucune_alerte') }}
      </p>
      <ul
        v-else
        class="alertes"
      >
        <li
          v-for="al in a.alertes"
          :key="al"
        >
          {{ t(`budget.grille.alerte.${al}`) }}
          <template v-if="al === 'dependance_non_tenue'">
            <IdLink
              v-for="d in a.dependancesNonTenues"
              :id="d"
              :key="d"
            />
          </template>
        </li>
      </ul>
    </section>
    <section>
      <label for="annotation-arbitrage"><h4>{{ t('budget.fiche.annotation') }}</h4></label>
      <ZoneTexteFiche
        v-if="edition && droits.annotation"
        id="annotation-arbitrage"
        v-model="annotation"
        rows="3"
        maxlength="500"
        :placeholder="t('budget.fiche.annotation_placeholder')"
        data-testid="annotation"
      />
      <p
        v-else
        class="texte-note"
        data-testid="annotation-lecture"
      >
        {{ a.annotation ?? '—' }}
      </p>
      <template v-if="edition && droits.annotation">
        <small class="discret">{{ t('budget.fiche.annotation_compteur', { n: annotation.length }) }}</small>
        <MessageErreur :message="erreurNote" />
        <BoutonFiche
          :disabled="!noteModifiee"
          :title="noteModifiee ? undefined : t('budget.fiche.annotation_inchangee')"
          data-testid="annotation-enregistrer"
          @click="enregistrerNote"
        >
          {{ t('budget.fiche.annotation_enregistrer') }}
        </BoutonFiche>
        <small
          v-if="!noteModifiee"
          class="discret"
          data-testid="annotation-raison"
        >{{ t('budget.fiche.annotation_inchangee') }}</small>
      </template>
    </section>
    <p
      v-if="!edition"
      class="discret"
      data-testid="fiche-lecture"
    >
      {{ t('budget.fiche.lecture') }}
    </p>
  </div>
</template>

<style scoped>
.arbitrer { display: grid; gap: 1rem; min-width: 0; }
@media (max-width: 56.25rem) { .arbitrer { grid-template-columns: minmax(0, 1fr); } }
.champs { display: grid; grid-template-columns: minmax(7rem, 1fr) auto; gap: 0.6rem 1rem; margin: 0; align-items: center; }
.champs dt { color: var(--texte-secondaire); }
.champs dd { margin: 0; display: grid; gap: 0.2rem; justify-items: start; }
h4 { margin: 0 0 0.3rem; }
.discret { margin: 0; color: var(--texte-secondaire); font-size: 0.8rem; }
.alertes { margin: 0; padding-left: 1.1rem; display: grid; gap: 0.25rem; }
@media (max-width: 56.25rem) { .alertes { grid-template-columns: minmax(0, 1fr); } }
.atterrissage { margin: 0; display: flex; justify-content: space-between; gap: 1rem; padding: 0.6rem 0.9rem; border-radius: var(--rayon); background: var(--surface-douce); }
.depasse { color: var(--grille-depasse); } .dedans { color: var(--grille-dedans); }
.texte-note { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
