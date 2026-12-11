<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import DialogueDecision from '~/components/mep/DialogueDecision.vue'
import { couleurDecision, TYPES_DOCUMENT, type ReleaseApi, type VueSeanceApi } from '~/utils/mep'

/**
 * Comité de mise en production : une séance (instance) à laquelle on inscrit les mises en production à valider ; chaque ligne montre les documents de
 * gouvernance fournis ou manquants (sans bloquer) et la décision du comité. SIMULÉ en maquette : le serveur sera écrit après validation (voir `utils/mep.ts`).
 */
const { t } = useI18n()
const { date } = useFormat()
const api = useApi()
definirEcran({ titre: t('mep.comite.titre') })
const seances = ref<{ id: string; date: string; nombre: number }[]>([])
const choisie = ref('')
const vue = ref<VueSeanceApi | undefined>(undefined)
const aInscrire = ref('')
const decidant = ref<ReleaseApi | null>(null)
const erreur = ref('')

const chargerSeance = async (): Promise<void> => {
  if (choisie.value === '') return
  vue.value = await api.lire<VueSeanceApi>(`simule/mep/seances/${encodeURIComponent(choisie.value)}`)
}
onMounted(async () => {
  seances.value = (await api.lire<{ seances: typeof seances.value }>('simule/mep/seances')).seances
  choisie.value = seances.value.find((s) => s.nombre > 0 && s.id.endsWith('03'))?.id ?? seances.value[0]?.id ?? ''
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
const inscrire = async (): Promise<void> => {
  erreur.value = ''
  try {
    await api.ecrire(`simule/mep/releases/${encodeURIComponent(aInscrire.value)}`, 'POST', { seance: choisie.value })
    aInscrire.value = ''
    await chargerSeance()
  } catch (e) {
    erreur.value = t(`mep.erreur.${(e as { data?: { erreur?: { code?: string } } }).data?.erreur?.code ?? 'url_invalide'}`)
  }
}
const apresDecision = async (): Promise<void> => {
  decidant.value = null
  await chargerSeance()
}
</script>

<template>
  <div class="comite">
    <label class="choix">{{ t('mep.comite.seance') }}
      <select v-model="choisie">
        <option
          v-for="s in seances"
          :key="s.id"
          :value="s.id"
        >{{ t('mep.comite.seance_option', { id: s.id, date: date(s.date) }) }}</option>
      </select>
    </label>
    <Carte
      v-if="vue"
      :titre="t('mep.comite.a_valider')"
    >
      <template #action>
        <select
          v-model="aInscrire"
          :aria-label="t('mep.comite.choisir')"
        >
          <option value="">
            {{ t('mep.comite.choisir') }}
          </option>
          <option
            v-for="r in vue.inscriptibles"
            :key="r.id"
            :value="r.id"
          >
            {{ r.version }} · {{ r.initiative }}
          </option>
        </select>
        <button
          type="button"
          class="geste geste--principal"
          :disabled="aInscrire === ''"
          data-testid="inscrire-mep"
          @click="inscrire"
        >
          {{ t('mep.comite.inscrire') }}
        </button>
      </template>
      <p
        v-if="erreur"
        class="alerte"
        role="alert"
      >
        {{ erreur }}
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
          <b>{{ (ligne as unknown as ReleaseApi).version }}</b>
        </template>
        <template #cell-initiative="{ ligne }">
          <IdLink
            :id="(ligne as unknown as ReleaseApi).initiative"
            :titre="(ligne as unknown as ReleaseApi).titreInitiative"
          />
          <span
            v-if="(ligne as unknown as ReleaseApi).titreLot"
            class="aide bloc"
          >{{ (ligne as unknown as ReleaseApi).titreLot }}</span>
        </template>
        <template #cell-prevue="{ ligne }">
          {{ (ligne as unknown as ReleaseApi).prevue === null ? '—' : date((ligne as unknown as ReleaseApi).prevue ?? '') }}
        </template>
        <template #cell-documents="{ ligne }">
          <Pill
            v-for="type in TYPES_DOCUMENT"
            :key="type"
            :couleur="(ligne as unknown as ReleaseApi).documents.find((d) => d.type === type)?.fourni ? 'conforme' : 'ecart'"
            :libelle="t((ligne as unknown as ReleaseApi).documents.find((d) => d.type === type)?.fourni ? 'mep.comite.doc_ok' : 'mep.comite.doc_manquant', { type: t(`mep.documents.type.${type}`) })"
          />
        </template>
        <template #cell-decision="{ ligne }">
          <Pill
            v-if="(ligne as unknown as ReleaseApi).decision"
            :couleur="couleurDecision((ligne as unknown as ReleaseApi).decision)"
            :libelle="t(`mep.etat.${(ligne as unknown as ReleaseApi).decision}`)"
          />
          <span
            v-if="(ligne as unknown as ReleaseApi).nc"
            class="aide"
          > <code>{{ (ligne as unknown as ReleaseApi).nc }}</code></span>
          <button
            type="button"
            class="geste"
            @click="decidant = ligne as unknown as ReleaseApi"
          >
            {{ t('mep.comite.decider') }}
          </button>
        </template>
      </Tableau>
      <p class="aide">
        {{ t('mep.comite.simule') }}
      </p>
    </Carte>
    <DialogueDecision
      v-if="decidant"
      :seance="choisie"
      :release="decidant"
      @ferme="decidant = null"
      @decide="apresDecision"
    />
  </div>
</template>

<style scoped>
.comite { display: grid; gap: 1rem; }
.choix { display: grid; gap: 0.25rem; max-inline-size: 24rem; font-size: 0.85rem; }
.aide { color: var(--texte-secondaire); font-size: 0.85rem; }
.bloc { display: block; }
.alerte { color: var(--texte-ecart); }
</style>
