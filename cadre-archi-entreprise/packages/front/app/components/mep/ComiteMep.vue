<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useApiInstances } from '~/api/instances'
import { useApiMep } from '~/api/mep'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Pill from '~/components/socle/Pill.vue'
import EnteteVersion from '~/components/mep/EnteteVersion.vue'
import FichePassage from '~/components/mep/FichePassage.vue'
import DialogueDecision from '~/components/mep/DialogueDecision.vue'
import DialogueNcComite from '~/components/mep/DialogueNcComite.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import type { ReleaseApi, VueSeanceApi } from '~/utils/mep'
import { texteErreurMep } from '~/utils/mep-erreur'

/**
 * Comité de mise en production (onglet de l'écran Instances) : la liste des versions inscrites à la séance ; chacune se déplie en fiche de passage (une version à la fois,
 * UX-E37). Séances, ordre du jour, fiches, gestes permis et ce qui est décidable sont servis par le serveur : l'écran n'affiche que cela.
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

const ouverte = ref('')
const basculer = (id: string): void => {
  ouverte.value = ouverte.value === id ? '' : id
}
const idCorps = (id: string): string => `fiche-corps-${id}`
const ncsAffichees = (r: ReleaseApi) => r.ncs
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
      :titre="t('mep.fiche.versions')"
    >
      <template #action>
        <Pill
          :couleur="'brouillon'"
          :libelle="t('mep.fiche.inscrites', { inscrites: vue.compteurs.inscrites, jugees: vue.compteurs.jugees }, vue.compteurs.jugees)"
        />
        <template v-if="vue.gestes.inscrire">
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
      </template>
      <MessageErreur :message="erreur" />
      <p
        v-if="vue.releases.length === 0"
        class="aide"
      >
        {{ t('mep.comite.vide') }}
      </p>
      <ul
        v-else
        class="versions"
      >
        <li
          v-for="r in vue.releases"
          :key="r.id"
          class="version"
          :data-testid="`version-${r.id}`"
        >
          <EnteteVersion
            :release="r"
            :ouverte="ouverte === r.id"
            :controle="idCorps(r.id)"
            @bascule="basculer(r.id)"
          />
          <div
            v-if="ouverte === r.id"
            :id="idCorps(r.id)"
            class="corps"
          >
            <FichePassage
              v-if="r.fiche"
              :fiche="r.fiche"
              :release="r.id"
              :seance="choisie"
              @change="chargerSeance"
            />
            <ul
              v-if="ncsAffichees(r).length > 0"
              class="ncs"
            >
              <li
                v-for="n in ncsAffichees(r)"
                :key="n.id"
              >
                <IdLink :id="n.id" /> {{ n.intitule }}
                <span class="aide">{{ t(n.levee ? 'mep.onglet.nc_levee' : n.bloquante ? 'mep.onglet.nc_bloquante' : 'mep.onglet.nc_non_bloquante') }} · {{ t('mep.onglet.nc_version', { version: r.version, release: r.id }) }}</span>
              </li>
            </ul>
            <p class="gestes">
              <button
                v-if="vue.gestes.decider && r.decidable"
                type="button"
                class="bouton"
                :aria-label="t('mep.comite.decider_release', { version: r.version, initiative: r.initiative })"
                @click="decidant = r"
              >
                {{ t('mep.comite.decider') }}
              </button>
              <button
                v-if="vue.gestes.decider"
                type="button"
                class="bouton"
                :aria-label="t('mep.comite.nc_ouvrir_release', { version: r.version, initiative: r.initiative })"
                @click="ouvrantNc = r"
              >
                {{ t('mep.comite.ouvrir_nc_version') }}
              </button>
            </p>
          </div>
        </li>
      </ul>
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
@media (max-width: 56.25rem) { .comite { grid-template-columns: minmax(0, 1fr); } }
.choix { display: grid; gap: 0.25rem; max-inline-size: 24rem; font-size: 0.85rem; }
@media (max-width: 56.25rem) { .choix { grid-template-columns: minmax(0, 1fr); } }
.aide { color: var(--texte-secondaire); font-size: 0.85rem; }
.versions { list-style: none; margin: 0; padding: 0; display: grid; gap: 0; }
.version { display: grid; gap: 0.75rem; padding: 0.75rem 0; border-block-start: 1px solid var(--bordure); }
.corps { display: grid; gap: 0.75rem; }
.ncs { margin: 0; padding-inline-start: 1.1rem; }
.gestes { display: flex; flex-wrap: wrap; gap: 0.5rem; margin: 0; }
</style>
