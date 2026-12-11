<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Pill from '~/components/socle/Pill.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import DialogueRelease from './DialogueRelease.vue'
import { couleurEtat, etatRelease, type ReleaseApi, type VueInitiativeMepApi } from '~/utils/mep'

/**
 * Onglet « Mises en production » de la fiche d'une initiative : une ligne par release (version, rattachement à un lot ou à l'initiative, état devant
 * le comité de mise en production, dates prévue et réelle). SIMULÉ en maquette : aucun serveur réel (voir `utils/mep.ts`).
 */
const props = defineProps<{ id: string }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApi()
const vue = ref<VueInitiativeMepApi | undefined>(undefined)
const erreur = ref('')
const edition = ref<ReleaseApi | 'nouvelle' | null>(null)

const charger = async (): Promise<void> => {
  try {
    vue.value = await api.lire<VueInitiativeMepApi>(`simule/mep/initiatives/${encodeURIComponent(props.id)}`)
    erreur.value = ''
  } catch (e) {
    erreur.value = lireErreur(e)
  }
}
const lireErreur = (e: unknown): string => String((e as { data?: { erreur?: { code?: string } } }).data?.erreur?.code ?? 'generique')
onMounted(charger)

const ncsBloquantes = computed(() => (vue.value?.ncs ?? []).filter((n) => n.bloquante && !n.levee))
const colonnes = computed<Colonne[]>(() => [
  { cle: 'version', libelle: t('mep.onglet.colonne.release'), entete: true },
  { cle: 'rattache', libelle: t('mep.onglet.colonne.rattache') },
  { cle: 'comite', libelle: t('mep.onglet.colonne.comite') },
  { cle: 'prevue', libelle: t('mep.onglet.colonne.prevue') },
  { cle: 'reelle', libelle: t('mep.onglet.colonne.reelle') },
  { cle: 'actions', libelle: t('mep.onglet.colonne.actions') },
])
const lignes = computed(() => (vue.value?.releases ?? []).map((r) => ({ ...r })))
const ncDe = (r: ReleaseApi) => (vue.value?.ncs ?? []).find((n) => n.id === r.nc)
const ouvertes = computed(() => (vue.value?.ncs ?? []).filter((n) => !n.levee))
const requalifier = async (id: string, bloquante: boolean): Promise<void> => {
  await api.ecrire(`simule/mep/ncs/${encodeURIComponent(id)}/qualifier`, 'POST', { bloquante })
  await charger()
}
const lever = async (id: string): Promise<void> => {
  await api.ecrire(`simule/mep/ncs/${encodeURIComponent(id)}/lever`, 'POST', {})
  await charger()
}
const apres = async (): Promise<void> => {
  edition.value = null
  await charger()
}
</script>

<template>
  <div class="mep">
    <MessageErreur :message="erreur === '' ? '' : t(`mep.erreur.${erreur}`)" />
    <ul
      v-if="ouvertes.length > 0"
      class="ncs"
      data-testid="ncs-ouvertes"
    >
      <li
        v-for="n in ouvertes"
        :key="n.id"
        :class="n.bloquante ? 'bandeau' : 'bandeau bandeau--douce'"
        :role="n.bloquante ? 'alert' : 'status'"
      >
        <b>{{ t(n.bloquante ? 'mep.onglet.nc_ouverte_bloquante' : 'mep.onglet.nc_ouverte_non_bloquante') }}</b>
        {{ t('mep.onglet.point') }} <code>{{ n.id }}</code> {{ n.intitule }}
        <span
          v-if="n.description"
          class="aide bloc"
        >{{ n.description }}</span>
        <button
          type="button"
          class="lien"
          :data-testid="`requalifier-${n.id}`"
          @click="requalifier(n.id, !n.bloquante)"
        >
          {{ t(n.bloquante ? 'mep.onglet.requalifier_non_bloquante' : 'mep.onglet.requalifier_bloquante') }}
        </button>
        <button
          type="button"
          class="lien"
          @click="lever(n.id)"
        >
          {{ t('mep.onglet.lever', { nc: n.id }) }}
        </button>
      </li>
    </ul>
    <Carte :titre="t('mep.onglet.titre')">
      <template #action>
        <span class="aide">{{ t('mep.onglet.aide') }}</span>
        <button
          type="button"
          class="geste geste--principal"
          data-testid="ajouter-release"
          @click="edition = 'nouvelle'"
        >
          {{ t('mep.onglet.ajouter') }}
        </button>
      </template>
      <p
        v-if="vue && lignes.length === 0"
        class="aide"
      >
        {{ t('mep.onglet.vide') }}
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
        <template #cell-rattache="{ ligne }">
          <template v-if="(ligne as unknown as ReleaseApi).lot !== null">
            <code>{{ (ligne as unknown as ReleaseApi).lot }}</code> {{ (ligne as unknown as ReleaseApi).titreLot }}
          </template>
          <Pill
            v-else
            couleur="nuance"
            :libelle="t('mep.onglet.initiative_entiere')"
          />
        </template>
        <template #cell-comite="{ ligne }">
          <Pill
            :couleur="couleurEtat(ligne as unknown as ReleaseApi)"
            :libelle="t(`mep.etat.${etatRelease(ligne as unknown as ReleaseApi)}`)"
          />
          <span
            v-if="(ligne as unknown as ReleaseApi).dateSeance"
            class="aide bloc"
          >
            {{ t('mep.onglet.seance_du', { date: date((ligne as unknown as ReleaseApi).dateSeance ?? '') }) }}
            <code>{{ (ligne as unknown as ReleaseApi).seance }}</code>
            <template v-if="ncDe(ligne as unknown as ReleaseApi)">
              {{ t('mep.onglet.point') }} <code>{{ ncDe(ligne as unknown as ReleaseApi)?.id }}</code> {{ t(ncDe(ligne as unknown as ReleaseApi)?.bloquante ? 'mep.onglet.nc_bloquante' : 'mep.onglet.nc_non_bloquante') }}
            </template>
          </span>
          <span
            v-else-if="ncsBloquantes.length > 0"
            class="aide bloc alerte"
          >{{ t('mep.onglet.bloquee', { nc: ncsBloquantes[0]?.id ?? '' }) }}</span>
          <button
            v-if="(ligne as unknown as ReleaseApi).seance === null && ncsBloquantes.length === 0"
            type="button"
            class="lien bloc"
            @click="edition = ligne as unknown as ReleaseApi"
          >
            {{ t('mep.onglet.inscrire') }}
          </button>
        </template>
        <template #cell-prevue="{ ligne }">
          {{ (ligne as unknown as ReleaseApi).prevue === null ? '—' : date((ligne as unknown as ReleaseApi).prevue ?? '') }}
        </template>
        <template #cell-reelle="{ ligne }">
          <Pill
            v-if="(ligne as unknown as ReleaseApi).reelle"
            couleur="conforme"
            :libelle="t('mep.onglet.deployee', { date: date((ligne as unknown as ReleaseApi).reelle ?? '') })"
          />
          <template v-else>
            {{ t('mep.onglet.aucune_date') }}
          </template>
        </template>
        <template #cell-actions="{ ligne }">
          <button
            type="button"
            class="geste"
            :aria-label="t('mep.onglet.modifier', { version: (ligne as unknown as ReleaseApi).version })"
            @click="edition = ligne as unknown as ReleaseApi"
          >
            {{ t('mep.onglet.crayon') }}
          </button>
        </template>
      </Tableau>
      <p class="aide simule">
        {{ t('mep.onglet.simule') }}
      </p>
    </Carte>
    <DialogueRelease
      v-if="edition !== null && vue"
      :initiative="id"
      :release="edition === 'nouvelle' ? null : edition"
      :lots="vue.lots"
      :seances="vue.seances"
      :bloquee="ncsBloquantes.some((n) => edition === 'nouvelle' || n.release !== (edition as ReleaseApi).id)"
      @ferme="edition = null"
      @enregistre="apres"
    />
  </div>
</template>

<style scoped>
.mep { display: grid; gap: 1rem; }
.ncs { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
.bandeau--douce { border-color: var(--statut-attente); }
.bandeau { margin: 0; padding: 0.75rem 1rem; border: 1px solid var(--statut-ecart); border-radius: 10px; }
.aide { color: var(--texte-secondaire); font-size: 0.85rem; margin-inline-end: 0.75rem; }
.bloc { display: block; }
.alerte { color: var(--texte-ecart); }
.lien { background: none; border: 0; padding: 0; color: var(--couleur-accent); cursor: pointer; font: inherit; }
.simule { margin-block-start: 0.75rem; }
</style>
