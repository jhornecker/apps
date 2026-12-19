<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiMep } from '~/api/mep'
import Carte from '~/components/socle/Carte.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import Pill from '~/components/socle/Pill.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { type ReleaseApi, type VueSeanceApi } from '~/utils/mep'
import { texteErreurMep } from '~/utils/mep-erreur'

/**
 * Comité de mise en production : la liste des initiatives (versions) inscrites, avec un lien qui ouvre dans un autre onglet la page MEP de l'initiative, où se crée et se
 * documente la version (PNG instances-formats/mep-01 à 03). Aucune décision d'architecture ni porte. Les versions, leur état et ce qui est inscriptible sont servis par
 * `lireSeanceMep` (serveur UX-E37) ; la checklist et le verdict restent dans le comité (onglet de l'écran Instances).
 */
const props = defineProps<{ revue: string; cle: string; peutGerer: boolean }>()
const { t, te } = useI18n()
const { date } = useFormat()
const api = useApiMep()
const vue = ref<VueSeanceApi | undefined>(undefined)
const erreur = ref('')
const ouvert = ref(false)
const choix = ref('')
const charger = async (): Promise<void> => {
  try {
    vue.value = await api.lireSeanceMep({ seance: props.revue })
    erreur.value = ''
  } catch (e) {
    vue.value = undefined
    erreur.value = texteErreurMep(e, t, te)
  }
}
onMounted(charger)
watch(() => props.cle, charger)
const ouvrir = (): void => { choix.value = vue.value?.inscriptibles[0]?.id ?? ''; ouvert.value = true }
const inscrire = async (): Promise<void> => {
  try {
    await api.inscrireRelease({ release: choix.value, seance: props.revue })
    ouvert.value = false
    await charger()
  } catch (e) {
    ouvert.value = false
    erreur.value = texteErreurMep(e, t, te)
  }
}
const releaseChoisie = computed(() => vue.value?.inscriptibles.find((r) => r.id === choix.value))
const lienMep = (initiative: string): string => `/fiches/${initiative}?onglet=realisation`
const colonnes = computed<readonly Colonne[]>(() => [
  { cle: 'version', libelle: t('comites.mep.col_version') },
  { cle: 'initiative', libelle: t('comites.mep.col_initiative') },
  { cle: 'bascule', libelle: t('comites.mep.col_bascule') },
  { cle: 'documents', libelle: t('comites.mep.col_documents') },
  { cle: 'nc', libelle: t('comites.mep.col_nc') },
  { cle: 'signal', libelle: '' },
  { cle: 'lien', libelle: '' },
])
/** Une autre version de la séance bascule le même jour : signal « ! même soir » (calculé ici depuis les versions servies). */
const memeSoir = (r: ReleaseApi): boolean => r.prevue !== null && (vue.value?.releases ?? []).some((x) => x.id !== r.id && x.prevue === r.prevue)
const rl = (l: unknown): ReleaseApi => l as ReleaseApi
const documents = (fournis: number, total: number): string => t('comites.mep.documents', { fournis, total })
</script>

<template>
  <Carte
    :titre="t('comites.mep.titre')"
    data-testid="seance-mep"
  >
    <template
      v-if="vue?.gestes.inscrire && peutGerer"
      #action
    >
      <button
        type="button"
        class="bouton principal"
        data-testid="inscrire-initiative-mep"
        @click="ouvrir"
      >
        {{ t('comites.mep.inscrire') }}
      </button>
    </template>
    <p class="aide">
      {{ t('comites.mep.aide') }}
    </p>
    <MessageErreur :message="erreur" />
    <p
      v-if="vue && vue.releases.length === 0"
      class="aide"
    >
      {{ t('comites.mep.vide') }}
    </p>
    <Tableau
      v-else-if="vue"
      class="compact"
      :colonnes="colonnes"
      :lignes="vue.releases"
      cle-ligne="id"
    >
      <template #cell-version="{ ligne }">
        <strong>{{ rl(ligne).version }}</strong>
      </template>
      <template #cell-initiative="{ ligne }">
        <span class="code">{{ rl(ligne).initiative }}</span> {{ rl(ligne).titreInitiative }}
      </template>
      <template #cell-bascule="{ ligne }">
        {{ rl(ligne).prevue === null ? t('comites.mep.sans_bascule') : date(rl(ligne).prevue as string) }}
      </template>
      <template #cell-documents="{ ligne }">
        {{ documents(rl(ligne).documents.filter((d) => d.fourni).length, rl(ligne).documents.length) }}
      </template>
      <template #cell-nc="{ ligne }">
        {{ t('comites.mep.nc', { n: rl(ligne).ncs.filter((n) => !n.levee).length }, rl(ligne).ncs.filter((n) => !n.levee).length) }}
      </template>
      <template #cell-signal="{ ligne }">
        <Pill
          v-if="memeSoir(rl(ligne))"
          :libelle="t('comites.mep.meme_soir')"
          couleur="attente"
        />
      </template>
      <template #cell-lien="{ ligne }">
        <a
          :href="lienMep(rl(ligne).initiative)"
          target="_blank"
          rel="noopener"
          :data-testid="`page-mep-${rl(ligne).id}`"
        >{{ t('comites.mep.lien_externe', { libelle: t('comites.mep.page_mep') }) }}</a>
      </template>
    </Tableau>
    <p
      v-if="vue"
      class="aide"
    >
      {{ t('comites.mep.total', { n: vue.compteurs.inscrites }, vue.compteurs.inscrites) }}
      · <NuxtLink to="/instances?affichage=comite">
        {{ t('comites.mep.comite') }}
      </NuxtLink>
    </p>
    <Dialogue
      v-if="ouvert"
      :titre="t('comites.mep.inscrire_titre')"
      variante="simple"
      soumettre
      @ferme="ouvert = false"
      @soumet="inscrire"
    >
      <p class="aide">
        {{ t('comites.mep.inscrire_aide') }}
      </p>
      <p
        v-if="(vue?.inscriptibles.length ?? 0) === 0"
        class="aide"
      >
        {{ t('comites.mep.aucune_inscriptible') }}
      </p>
      <label
        v-for="r in vue?.inscriptibles ?? []"
        :key="r.id"
        class="option"
      >
        <input
          v-model="choix"
          type="radio"
          name="release"
          :value="r.id"
        >
        <span>
          <span class="code">{{ r.initiative }}</span> <strong>{{ r.titreInitiative }}</strong>
          <small class="aide">{{ r.version }}<template v-if="r.prevue !== null"> · {{ t('comites.mep.col_bascule') }} {{ date(r.prevue) }}</template></small>
        </span>
      </label>
      <template #pied>
        <PiedDialogue
          :valider="t('comites.mep.inscrire_valider', { initiative: releaseChoisie?.initiative ?? '', version: releaseChoisie?.version ?? '' })"
          @annule="ouvert = false"
        />
      </template>
    </Dialogue>
  </Carte>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0.4rem 0; }
.code { font-family: ui-monospace, monospace; background: var(--bordure); padding: 0.05rem 0.35rem; border-radius: 4px; font-size: 0.8rem; }
.option { display: flex; gap: 0.6rem; align-items: flex-start; padding: 0.6rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); margin-top: 0.5rem; }
.option small { display: block; }
.bouton { padding: 0.3rem 0.8rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); font: inherit; cursor: pointer; }
.bouton.principal { background: var(--couleur-accent); color: var(--surface); }
.compact :deep(th), .compact :deep(td) { padding: 0.4rem 0.35rem; font-size: 0.8125rem; }
.compact :deep(a) { white-space: nowrap; }
</style>
