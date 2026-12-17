<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useApiMep } from '~/api/mep'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import DialogueRelease from './DialogueRelease.vue'
import PreparationPassages from './PreparationPassages.vue'
import { couleurEtatRelease, type NcApi, type ReleaseApi, type VueInitiativeMepApi } from '~/utils/mep'
import { lienFiche } from '~/utils/ids'
import { texteErreurMep } from '~/utils/mep-erreur'

/**
 * Onglet « Mises en production » de la fiche d'une initiative : une ligne par release (version, rattachement à un lot ou à l'initiative, état devant
 * le comité de mise en production, dates prévue et réelle). L'état, le blocage de l'inscription et les gestes permis sont servis par le serveur
 * (`GET /objets/:id/mises-en-production`) : l'onglet ne calcule rien.
 */
const props = defineProps<{ id: string }>()
const { t, te } = useI18n()
const { date } = useFormat()
const api = useApiMep()
const vue = ref<VueInitiativeMepApi | undefined>(undefined)
const erreur = ref('')
const edition = ref<ReleaseApi | 'nouvelle' | null>(null)

const charger = async (): Promise<void> => {
  try {
    vue.value = await api.lireMisesEnProduction({ id: props.id })
    erreur.value = ''
  } catch (e) {
    erreur.value = texteErreurMep(e, t, te)
  }
}
onMounted(charger)

const colonnes = computed<Colonne[]>(() => [
  { cle: 'version', libelle: t('mep.onglet.colonne.release'), entete: true },
  { cle: 'rattache', libelle: t('mep.onglet.colonne.rattache') },
  { cle: 'comite', libelle: t('mep.onglet.colonne.comite') },
  { cle: 'prevue', libelle: t('mep.onglet.colonne.prevue') },
  { cle: 'reelle', libelle: t('mep.onglet.colonne.reelle') },
  ...(vue.value?.gestes.releases ? [{ cle: 'actions', libelle: t('mep.onglet.colonne.actions') }] : []),
])
const lignes = computed(() => (vue.value?.releases ?? []).map((r) => ({ ...r })))
const courtLot = (lot: string): string => (lot.startsWith(`${props.id}-`) ? lot.slice(props.id.length + 1) : lot)
const rel = (ligne: unknown): ReleaseApi => ligne as ReleaseApi
const ncDe = (r: ReleaseApi): NcApi | undefined => (vue.value?.ncs ?? []).find((n) => n.id === r.nc)
const versionDe = (release: string): string => (vue.value?.releases ?? []).find((r) => r.id === release)?.version ?? release
const ouvertes = computed(() => (vue.value?.ncs ?? []).filter((n) => !n.levee))
const agir = async (commande: () => Promise<unknown>): Promise<void> => {
  try {
    await commande()
    await charger()
  } catch (e) {
    erreur.value = texteErreurMep(e, t, te)
  }
}
const requalifier = (n: NcApi): Promise<void> => agir(() => api.requalifierNc({ nc: n.id, bloquante: !n.bloquante }))
const lever = (n: NcApi): Promise<void> => agir(() => api.leverNcComite({ nc: n.id }))
const apres = async (): Promise<void> => {
  edition.value = null
  await charger()
}
</script>

<template>
  <div class="mep">
    <MessageErreur :message="erreur" />
    <ul
      v-if="ouvertes.length > 0"
      class="ncs"
      data-testid="ncs-ouvertes"
    >
      <li
        v-for="n in ouvertes"
        :key="n.id"
        :class="n.bloquante ? 'bandeau' : 'bandeau bandeau--douce'"
      >
        <b>{{ t(n.bloquante ? 'mep.onglet.nc_ouverte_bloquante' : 'mep.onglet.nc_ouverte_non_bloquante') }}</b>
        {{ t('mep.onglet.point') }} <IdLink :id="n.id" /> {{ n.intitule }}
        <span
          v-if="n.release"
          class="aide"
        >{{ t('mep.onglet.nc_version', { version: versionDe(n.release), release: n.release }) }}</span>
        <span
          v-if="n.description"
          class="aide bloc"
        >{{ n.description }}</span>
        <span
          v-if="vue?.gestes.ncs"
          class="gestes"
        >
          <button
            type="button"
            class="lien"
            :data-testid="`requalifier-${n.id}`"
            @click="requalifier(n)"
          >
            {{ t(n.bloquante ? 'mep.onglet.requalifier_non_bloquante' : 'mep.onglet.requalifier_bloquante', { nc: n.id }) }}
          </button>
          <button
            type="button"
            class="lien"
            :data-testid="`lever-${n.id}`"
            @click="lever(n)"
          >
            {{ t('mep.onglet.lever', { nc: n.id }) }}
          </button>
        </span>
      </li>
    </ul>
    <section class="zone">
      <p
        v-if="vue && lignes.length === 0"
        class="aide"
      >
        {{ t('mep.onglet.vide') }}
      </p>
      <Tableau
        v-else-if="vue"
        :colonnes="colonnes"
        :lignes="lignes"
        cle-ligne="id"
        lisible
      >
        <template #cell-version="{ ligne }">
          <b>{{ rel(ligne).version }}</b>
        </template>
        <template #cell-rattache="{ ligne }">
          <template v-if="rel(ligne).lot !== null">
            <code>{{ courtLot(rel(ligne).lot ?? '') }}</code>
          </template>
          <Pill
            v-else
            couleur="nuance"
            :libelle="t('mep.onglet.initiative_entiere')"
          />
        </template>
        <template #cell-comite="{ ligne }">
          <Pill
            :couleur="couleurEtatRelease(rel(ligne).etat)"
            :libelle="t(`mep.etat.${rel(ligne).etat}`)"
          />
          <span
            v-if="rel(ligne).dateSeance"
            class="aide bloc"
          >
            <NuxtLink :to="lienFiche(rel(ligne).seance ?? '')">{{ t('mep.onglet.seance_du', { date: date(rel(ligne).dateSeance ?? '') }) }}</NuxtLink>
            <template v-if="ncDe(rel(ligne))">
              {{ t('mep.onglet.point') }} <IdLink :id="ncDe(rel(ligne))?.id ?? ''" /> {{ t(ncDe(rel(ligne))?.bloquante ? 'mep.onglet.nc_bloquante' : 'mep.onglet.nc_non_bloquante') }}
            </template>
          </span>
          <span
            v-if="!rel(ligne).inscriptible && vue?.bloqueePar && rel(ligne).seance === null"
            class="aide bloc alerte"
          >{{ t('mep.onglet.bloquee', { nc: vue.bloqueePar }) }}</span>
          <button
            v-if="rel(ligne).inscriptible && vue?.gestes.inscrire"
            type="button"
            class="lien bloc"
            :aria-label="t('mep.onglet.inscrire_aria', { version: rel(ligne).version })"
            @click="edition = rel(ligne)"
          >
            {{ t('mep.onglet.inscrire') }}
          </button>
        </template>
        <template #cell-prevue="{ ligne }">
          {{ rel(ligne).prevue === null ? t('mep.onglet.aucune_date') : date(rel(ligne).prevue ?? '') }}
        </template>
        <template #cell-reelle="{ ligne }">
          <Pill
            v-if="rel(ligne).reelle"
            couleur="conforme"
            :libelle="t('mep.onglet.deployee', { date: date(rel(ligne).reelle ?? '') })"
          />
          <template v-else>
            {{ t('mep.onglet.aucune_date') }}
          </template>
        </template>
        <template #cell-actions="{ ligne }">
          <button
            type="button"
            class="bouton petit"
            :aria-label="t('mep.onglet.modifier', { version: rel(ligne).version })"
            @click="edition = rel(ligne)"
          >
            <span aria-hidden="true">{{ t('mep.onglet.crayon') }}</span>
          </button>
        </template>
      </Tableau>
      <p
        v-if="vue?.gestes.releases"
        class="ajout"
      >
        <button
          type="button"
          class="bouton"
          data-testid="ajouter-release"
          @click="edition = 'nouvelle'"
        >
          {{ t('mep.onglet.ajouter') }}
        </button>
      </p>
    </section>
    <PreparationPassages
      :releases="vue?.releases ?? []"
      @change="charger"
    />
    <DialogueRelease
      v-if="edition !== null && vue"
      :initiative="id"
      :release="edition === 'nouvelle' ? null : edition"
      :lots="vue.lots"
      :seances="vue.seances"
      :bloquee-par="vue.bloqueePar"
      :inscrire="vue.gestes.inscrire"
      @ferme="edition = null"
      @enregistre="apres"
    />
  </div>
</template>

<style scoped>
.mep { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
@media (max-width: 56.25rem) { .mep { grid-template-columns: minmax(0, 1fr); } }
.zone { padding: 0.5rem 1rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.ajout { margin: 0.75rem 0 0; }
.ncs { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.5rem; }
@media (max-width: 56.25rem) { .ncs { grid-template-columns: minmax(0, 1fr); } }
.bandeau--douce { border-color: var(--statut-attente); }
.bandeau { margin: 0; padding: 0.75rem 1rem; border: 1px solid var(--statut-ecart); border-radius: 10px; }
.gestes { display: flex; gap: 1rem; margin-block-start: 0.25rem; }
.aide { color: var(--texte-secondaire); font-size: 0.85rem; margin-inline-end: 0.75rem; }
.bloc { display: block; }
.alerte { color: var(--texte-ecart); }
.lien { background: none; border: 0; padding: 0; color: var(--couleur-accent); cursor: pointer; font: inherit; text-decoration: underline; }
</style>
