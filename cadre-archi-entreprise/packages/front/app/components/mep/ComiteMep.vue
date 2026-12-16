<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useApiInstances } from '~/api/instances'
import { useApiMep } from '~/api/mep'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import DialogueDecision from '~/components/mep/DialogueDecision.vue'
import DialogueNcComite from '~/components/mep/DialogueNcComite.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { couleurEtatRelease, TYPES_DOCUMENT, type ReleaseApi, type VueSeanceApi } from '~/utils/mep'
import { texteErreurMep } from '~/utils/mep-erreur'

/**
 * Comité de mise en production (onglet de l'écran Instances) : une séance du comité à laquelle on inscrit les mises en production à valider ; chaque ligne
 * montre les documents de gouvernance fournis ou manquants (sans bloquer) et la décision du comité. Séances, ordre du jour, gestes permis et ce qui est
 * décidable sont servis par le serveur : le responsable de la production décide, l'architecte et lui inscrivent.
 */
const { t, te } = useI18n()
const { date } = useFormat()
const api = useApiMep()
const apiInstances = useApiInstances()
const seances = ref<{ id: string; date: string }[]>([])
const choisie = ref('')
const vue = ref<VueSeanceApi | undefined>(undefined)
const aInscrire = ref('')
const decidant = ref<ReleaseApi | null>(null)
const ouvrantNc = ref<ReleaseApi | null>(null)
const erreur = ref('')

const erreurLecture = ref('')

const chargerSeance = async (): Promise<void> => {
  if (choisie.value === '') return
  try {
    vue.value = await api.lireSeanceMep({ seance: choisie.value })
    erreurLecture.value = ''
  } catch (e) {
    vue.value = undefined
    erreurLecture.value = texteErreurMep(e, t, te)
  }
}
onMounted(async () => {
  try {
    // Les séances du comité viennent de l'agenda (type `comite_mep`) ; la séance ouverte est la prochaine, à défaut la dernière.
    const agendas = (await apiInstances.lireAgenda({ typeInstance: 'comite_mep' })).filter((a) => a.typeInstance === 'comite_mep')
    const toutes = agendas.flatMap((a) => a.seances.map((x) => ({ id: x.id, date: x.date }))).sort((x, y) => x.date.localeCompare(y.date))
    seances.value = toutes
    choisie.value = agendas.map((a) => a.prochaine).find((p) => p !== null) ?? toutes.at(-1)?.id ?? ''
  } catch (e) {
    erreurLecture.value = texteErreurMep(e, t, te)
  }
})
watch(choisie, () => void chargerSeance())

const colonnes = computed<Colonne[]>(() => [
  { cle: 'version', libelle: t('mep.comite.colonne.release'), entete: true },
  { cle: 'initiative', libelle: t('mep.comite.colonne.initiative') },
  { cle: 'prevue', libelle: t('mep.comite.colonne.prevue') },
  { cle: 'documents', libelle: t('mep.comite.colonne.documents') },
  { cle: 'decision', libelle: t('mep.comite.colonne.decision') },
])
const lignes = computed(() => (vue.value?.releases ?? []).map((r) => ({ ...r })))
const rel = (ligne: unknown): ReleaseApi => ligne as ReleaseApi
const inscrire = async (): Promise<void> => {
  erreur.value = ''
  try {
    await api.inscrireRelease({ release: aInscrire.value, seance: choisie.value })
    aInscrire.value = ''
    await chargerSeance()
  } catch (e) {
    erreur.value = texteErreurMep(e, t, te)
  }
}
const apresNc = async (): Promise<void> => {
  ouvrantNc.value = null
  await chargerSeance()
}
const apresDecision = async (): Promise<void> => {
  decidant.value = null
  await chargerSeance()
}
</script>

<template>
  <div class="comite">
    <p
      v-if="seances.length === 0 && erreurLecture === ''"
      class="aucune-seance"
      data-testid="comite-sans-seance"
    >
      {{ t('mep.comite.aucune_seance') }}
    </p>
    <label
      v-else
      class="choix"
    >{{ t('mep.comite.seance') }}
      <select v-model="choisie">
        <option
          v-for="s in seances"
          :key="s.id"
          :value="s.id"
        >{{ t('mep.comite.seance_option', { id: s.id, date: date(s.date) }) }}</option>
      </select>
    </label>
    <MessageErreur :message="erreurLecture" />
    <Carte
      v-if="vue"
      :titre="t('mep.comite.a_valider')"
    >
      <template
        v-if="vue.gestes.inscrire"
        #action
      >
        <select
          v-model="aInscrire"
          :aria-label="t('mep.comite.choisir')"
        >
          <option value="">
            {{ t(vue.inscriptibles.length === 0 ? 'mep.comite.aucune_inscriptible' : 'mep.comite.choisir') }}
          </option>
          <option
            v-for="r in vue.inscriptibles"
            :key="r.id"
            :value="r.id"
          >
            {{ t('mep.comite.option_release', { version: r.version, initiative: r.initiative }) }}
          </option>
        </select>
        <button
          type="button"
          class="bouton principal"
          :disabled="aInscrire === ''"
          data-testid="inscrire-mep"
          @click="inscrire"
        >
          {{ t('mep.comite.inscrire') }}
        </button>
      </template>
      <MessageErreur :message="erreur" />
      <p
        v-if="!vue.gestes.decider"
        class="aide"
        data-testid="verdict-reserve"
      >
        {{ t('mep.comite.verdict_reserve') }}
      </p>
      <p
        v-if="lignes.length === 0"
        class="aide"
      >
        {{ t('mep.comite.vide') }}
      </p>
      <Tableau
        v-else
        :colonnes="colonnes"
        :lignes="lignes"
        cle-ligne="id"
        lisible
      >
        <template #cell-version="{ ligne }">
          <b>{{ rel(ligne).version }}</b>
        </template>
        <template #cell-initiative="{ ligne }">
          <IdLink
            :id="rel(ligne).initiative"
            :titre="rel(ligne).titreInitiative"
          />
          <span
            v-if="rel(ligne).titreLot"
            class="aide bloc"
          >{{ rel(ligne).titreLot }}</span>
        </template>
        <template #cell-prevue="{ ligne }">
          {{ rel(ligne).prevue === null ? t('mep.onglet.aucune_date') : date(rel(ligne).prevue ?? '') }}
        </template>
        <template #cell-documents="{ ligne }">
          <Pill
            v-for="type in TYPES_DOCUMENT"
            :key="type"
            :couleur="rel(ligne).documents.find((d) => d.type === type)?.fourni ? 'conforme' : 'ecart'"
            :libelle="t(rel(ligne).documents.find((d) => d.type === type)?.fourni ? 'mep.comite.doc_ok' : 'mep.comite.doc_manquant', { type: t(`mep.documents.type.${type}`) })"
          />
        </template>
        <template #cell-decision="{ ligne }">
          <Pill
            :couleur="couleurEtatRelease(rel(ligne).etat)"
            :libelle="t(`mep.etat.${rel(ligne).etat}`)"
          />
          <span
            v-if="rel(ligne).nc"
            class="aide"
          > <IdLink :id="rel(ligne).nc ?? ''" /></span>
          <button
            v-if="vue.gestes.decider && rel(ligne).decidable"
            type="button"
            class="bouton"
            :aria-label="t('mep.comite.decider_release', { version: rel(ligne).version, initiative: rel(ligne).initiative })"
            @click="decidant = rel(ligne)"
          >
            {{ t('mep.comite.decider') }}
          </button>
          <button
            v-if="vue.gestes.decider"
            type="button"
            class="bouton"
            :aria-label="t('mep.comite.nc_ouvrir_release', { version: rel(ligne).version, initiative: rel(ligne).initiative })"
            @click="ouvrantNc = rel(ligne)"
          >
            {{ t('mep.comite.nc_ouvrir') }}
          </button>
        </template>
      </Tableau>
    </Carte>
    <DialogueDecision
      v-if="decidant"
      :seance="choisie"
      :release="decidant"
      @ferme="decidant = null"
      @decide="apresDecision"
    />
    <DialogueNcComite
      v-if="ouvrantNc"
      :release="ouvrantNc"
      @ferme="ouvrantNc = null"
      @ouverte="apresNc"
    />
  </div>
</template>

<style scoped>
select { min-width: 0; padding: 0.45rem 0.65rem; font: inherit; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.comite { display: grid; gap: 1rem; }
.choix { display: grid; gap: 0.25rem; max-inline-size: 24rem; font-size: 0.85rem; }
.aide { color: var(--texte-secondaire); font-size: 0.85rem; }
.bloc { display: block; }
</style>
