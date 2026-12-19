<script setup lang="ts">
import { useApiTechnologies } from '~/api/technologies'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import DialogueVersion from '~/components/technologies/DialogueVersion.vue'
import PastillePosition from '~/components/technologies/PastillePosition.vue'
import DialogueModification from '~/components/technologies/DialogueModification.vue'
import OngletHistorique from '~/components/fiches/OngletHistorique.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import type { Geste } from '~/utils/notation'
import { COULEUR_POSITION, POSITIONS_TECHNOLOGIE, type LectureTechnologieApi, type VersionApi } from '~/utils/technologies'

/**
 * Détail d'une technologie (maquette 07, colonne de droite) : position par version (changée sans décision, `positionnerVersion`),
 * applications ; le crayon, à droite du numéro de version, ouvre la fenêtre de ses dates de fin (source, état, correction à la main).
 */
const props = defineProps<{ id: string; modifier: Geste }>()
const emit = defineEmits<{ fermer: []; change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApiTechnologies()
const { erreur, executer } = useEnvoi()
const lu = ref<LectureTechnologieApi | null>(null)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const correction = ref<VersionApi | null>(null)
const ajout = ref(false)
const modification = ref(false)
const versionVide = (): VersionApi => ({ cycle: '', source: 'manuelle', motif: null, position: null, valeurSource: null, synchroniseeLe: null, finModifieeLe: null, positionAConfirmer: false, sourceChangeeLe: null, sortie: null, finSupportActif: null, finSecurite: null, supportEtendu: null, lts: false, derniereVersion: null, sansCalendrier: false, finAtteinte: false, supportActifTermine: false, supportEtenduTermine: false })
let numero = 0
const charger = async (): Promise<void> => {
  numero += 1
  const moi = numero
  try {
    const r = await api.lireTechnologie({ id: props.id })
    if (moi !== numero) return
    lu.value = r
    etat.value = 'pret'
  } catch {
    if (moi === numero) etat.value = 'erreur'
  }
}
watch(() => props.id, charger, { immediate: true })
const tec = computed(() => lu.value?.technologie ?? null)
const lecture = (cycle: string) => lu.value?.versions.find((v) => v.cycle === cycle) ?? null
const options = computed(() => (props.modifier.permis
  ? [...POSITIONS_TECHNOLOGIE.map((p) => ({ valeur: p, couleur: COULEUR_POSITION[p], libelle: t(`technologie.position.${p}`) })), { valeur: '', libelle: t('technologie.position.aucune'), couleur: 'brouillon' as const }]
  : []))
const positionner = async (cycle: string, valeur: string): Promise<void> => {
  await api.positionnerVersion({ id: props.id, cycle, position: valeur === '' ? null : valeur })
}
const impactees = computed(() => lu.value?.applicationsImpactees ?? [])
const raison = (a: { raison: string; finRetenue: string | null }): string =>
  t(`technologie.ecran.detail.raison_${a.raison}`, { date: a.finRetenue ? date(a.finRetenue, 'mois') : '' })
/** L'origine des dates vient du serveur (`source`, `corrigee`, `manuelle`) : le front ne la déduit plus. */
const origine = (cycle: string): string => t(`technologie.ecran.detail.origine_${lecture(cycle)?.origine ?? 'manuelle'}`)
/** Gestes du panneau : un refus du serveur est affiché (message traduit) au lieu d'être perdu ; la relecture ne suit qu'un succès. */
const faire = async (appel: () => Promise<unknown>): Promise<void> => {
  if (await executer(appel)) await apres()
}
const confirmer = (cycle: string, position: string | null): Promise<void> => faire(() => api.positionnerVersion({ id: props.id, cycle, position }))
const revenir = (cycle: string): Promise<void> => faire(() => api.enregistrerVersion({ id: props.id, cycle, suivreSource: true }))
const mettreAJour = (): Promise<void> => faire(() => api.synchroniserTechnologies(props.id))
const garder = (cycle: string): Promise<void> => faire(() => api.garderCorrection({ id: props.id, cycle }))
const apres = async (): Promise<void> => {
  await charger()
  emit('change')
}
</script>

<template>
  <Carte :titre="tec ? tec.titre : t('technologie.ecran.titre')">
    <template #action>
      <span
        v-if="tec"
        class="discret"
      >{{ t(`technologie.categorie.${tec.categorie}`) }}</span>
      <button
        type="button"
        class="bouton petit"
        :aria-label="t('technologie.ecran.detail.fermer')"
        @click="emit('fermer')"
      >
        {{ t('notation.technologies.croix') }}
      </button>
    </template>
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur' || !tec || !lu"
      @reessayer="charger"
    />
    <template v-else>
      <h3>{{ t('technologie.ecran.detail.impactees', { n: impactees.length }) }}</h3>
      <p
        v-if="impactees.length === 0"
        class="discret"
      >
        {{ t('technologie.ecran.detail.aucune_impactee') }}
      </p>
      <ul
        v-else
        class="impactees"
      >
        <li
          v-for="a in impactees"
          :key="a.id"
        >
          <IdLink
            :id="a.id"
            :titre="a.titre"
            en-ligne
          />
          <span class="discret">{{ t(`technologie.ecran.detail.criticite_${a.criticite}`) }} · {{ t('technologie.ecran.detail.version_utilisee', { cycle: a.versions.join(', ') }) }}</span>
          <span
            class="fin ecart"
            :class="a.raison"
          >{{ raison(a) }}</span>
        </li>
      </ul>
      <h3>{{ t('technologie.ecran.detail.suivi') }}</h3>
      <p class="suivi">
        <template v-if="lu.suivi.mode === 'endoflife'">
          {{ lu.suivi.aJourLe ? t('technologie.ecran.detail.suivi_source', { produit: lu.suivi.produit, le: date(lu.suivi.aJourLe) }) : t('technologie.ecran.detail.suivi_source_jamais', { produit: lu.suivi.produit }) }}
        </template>
        <template v-else-if="lu.suivi.mode === 'manuel'">
          {{ t('technologie.ecran.detail.suivi_main') }}
        </template>
        <template v-else>
          {{ t('technologie.ecran.detail.suivi_non_rattachee') }}
        </template>
      </p>
      <button
        v-if="lu.gesteMettreAJour.permis"
        type="button"
        class="bouton petit"
        @click="mettreAJour"
      >
        {{ t('technologie.ecran.detail.mettre_a_jour') }}
      </button>
      <h3>{{ t('technologie.ecran.detail.versions') }}</h3>
      <MessageErreur :message="erreur" />
      <p class="discret">
        {{ t('technologie.ecran.detail.positions_aide') }}
      </p>
      <p v-if="tec.versions.length === 0">
        {{ t('technologie.ecran.detail.aucune_version') }}
      </p>
      <ul class="versions">
        <li
          v-for="v in tec.versions"
          :key="v.cycle"
        >
          <div class="cycle">
            <b>{{ v.cycle }}</b>
            <button
              v-if="modifier.permis"
              type="button"
              class="crayon"
              :aria-label="t('technologie.ecran.detail.corriger_version', { cycle: v.cycle })"
              :title="t('technologie.ecran.detail.corriger_version', { cycle: v.cycle })"
              @click="correction = v"
            >
              <svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              ><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
            </button>
          </div>
          <div>
            <PastilleEditable
              v-if="modifier.permis"
              :couleur="v.position ? COULEUR_POSITION[v.position] : 'brouillon'"
              :libelle="t(`technologie.position.${v.position ?? 'aucune'}`)"
              :options="options"
              :etiquette="t('technologie.ecran.detail.changer_position', { titre: tec.titre, cycle: v.cycle })"
              :menu="t('technologie.ecran.detail.menu_position')"
              :ecrire="(p: string) => positionner(v.cycle, p)"
              @change="apres"
            />
            <PastillePosition
              v-else
              :position="v.position"
            />
            <span
              v-if="lecture(v.cycle)?.finRetenue"
              class="fin ecart"
              :class="lecture(v.cycle)?.niveau"
            > {{ t(lecture(v.cycle)?.finAtteinte || lecture(v.cycle)?.niveau === 'hors_support' ? 'technologie.ecran.detail.fin_depassee' : 'technologie.ecran.detail.fin', { date: date(lecture(v.cycle)?.finRetenue) }) }}</span>
            <span class="discret origine"> · {{ origine(v.cycle) }}</span>
            <p
              v-if="lecture(v.cycle)?.datesEnAttente"
              class="a-confirmer"
            >
              {{ t('technologie.ecran.detail.dates_en_attente') }}
            </p>
            <p
              v-if="lecture(v.cycle)?.positionAConfirmer"
              class="a-confirmer"
            >
              {{ t('technologie.ecran.detail.a_confirmer') }}
              <button
                v-if="lecture(v.cycle)?.gestes.positionner.permis && v.position"
                type="button"
                class="bouton petit"
                :aria-label="t('technologie.ecran.a_traiter.geste.confirmer_libelle', { titre: `${tec.titre} ${v.cycle}` })"
                @click="confirmer(v.cycle, v.position)"
              >
                {{ t('technologie.ecran.detail.confirmer') }}
              </button>
            </p>
            <p
              v-if="lecture(v.cycle)?.sourceChangeeLe"
              class="source-changee"
            >
              {{ t('technologie.ecran.detail.source_changee', { le: date(lecture(v.cycle)?.sourceChangeeLe) }) }}
              <button
                v-if="lecture(v.cycle)?.gestes.revenirALaSource.permis"
                type="button"
                class="bouton petit"
                :aria-label="t('technologie.ecran.a_traiter.geste.revenir_libelle', { titre: `${tec.titre} ${v.cycle}` })"
                @click="revenir(v.cycle)"
              >
                {{ t('technologie.ecran.detail.revenir_source') }}
              </button>
              <button
                v-if="lecture(v.cycle)?.gestes.garderCorrection.permis"
                type="button"
                class="bouton petit"
                :aria-label="t('technologie.ecran.a_traiter.geste.garder_libelle', { titre: `${tec.titre} ${v.cycle}` })"
                @click="garder(v.cycle)"
              >
                {{ t('technologie.ecran.detail.garder_correction') }}
              </button>
            </p>
            <div class="apps">
              <IdLink
                v-for="a in lecture(v.cycle)?.applications ?? []"
                :id="a.id"
                :key="a.id"
                :titre="a.titre"
                en-ligne
              />
              <span
                v-if="(lecture(v.cycle)?.applications ?? []).length === 0"
                class="discret"
              >{{ t('technologie.ecran.detail.aucune_application') }}</span>
            </div>
          </div>
        </li>
      </ul>
      <button
        v-if="modifier.permis"
        type="button"
        class="bouton petit ajout"
        @click="ajout = true"
      >
        {{ t('technologie.ecran.detail.ajouter_version') }}
      </button>
      <button
        v-if="modifier.permis"
        type="button"
        class="bouton petit ajout"
        @click="modification = true"
      >
        {{ t('technologie.ecran.detail.modifier') }}
      </button>
      <Accordeon :titre="t('technologie.ecran.detail.historique')">
        <OngletHistorique :id="id" />
      </Accordeon>
    </template>
    <DialogueModification
      v-if="modification && tec"
      :id="id"
      :titre="tec.titre"
      :categorie="tec.categorie"
      @ferme="modification = false"
      @enregistre="modification = false; apres()"
    />
    <DialogueVersion
      v-if="ajout && tec"
      nouvelle
      :technologie="id"
      :titre="tec.titre"
      :version="versionVide()"
      :produit-endoflife="tec.produitEndoflife"
      :produit-propose="lu?.produitPropose ?? null"
      :synchronisee-le="lu?.synchroniseeLe ?? null"
      @ferme="ajout = false"
      @enregistre="ajout = false; apres()"
    />
    <DialogueVersion
      v-if="correction && tec"
      :technologie="id"
      :titre="tec.titre"
      :version="correction"
      :produit-endoflife="tec.produitEndoflife"
      :produit-propose="lu?.produitPropose ?? null"
      :synchronisee-le="lu?.synchroniseeLe ?? null"
      @ferme="correction = null"
      @enregistre="correction = null; apres()"
    />
  </Carte>
</template>

<style scoped>
h3 { margin: 0.6rem 0 0.2rem; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.03em; color: var(--texte-secondaire); }
p { margin: 0 0 0.5rem; font-size: 0.86rem; }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.impactees { list-style: none; margin: 0 0 0.5rem; padding: 0; font-size: 0.86rem; display: grid; gap: 0.35rem; }
.impactees li { display: flex; flex-wrap: wrap; gap: 0.2rem 0.6rem; align-items: baseline; }
.impactees .fin.a_decommissionner { color: var(--texte-secondaire); font-weight: 600; }
.suivi { color: var(--texte); }
.ajout { margin: 0.25rem 1rem 0.5rem 0; }
.versions { list-style: none; margin: 0 0 0.5rem; padding: 0; font-size: 0.86rem; }
.versions li { display: grid; grid-template-columns: 4.5rem minmax(0, 1fr); gap: 0.6rem; align-items: center; padding: 0.55rem 0; border-top: 1px solid var(--bordure); }
.versions li:first-child { border-top: 0; }
.a-confirmer, .source-changee { display: flex; flex-wrap: wrap; gap: 0.3rem 0.5rem; align-items: baseline; margin: 0.3rem 0 0; font-size: 0.82rem; color: color-mix(in srgb, var(--statut-attente) 70%, var(--texte)); }
.apps { display: flex; flex-wrap: wrap; gap: 0.3rem; margin-top: 0.3rem; }
.fin.hors_support { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-weight: 700; }
.fin.moins_de_2_ans { color: color-mix(in srgb, var(--statut-attente) 70%, var(--texte)); font-weight: 600; }
.ecart { margin-left: 0.4rem; }
.cycle { display: flex; align-items: center; gap: 0.3rem; }
.crayon { position: relative; display: inline-flex; align-items: center; justify-content: center; flex: none; width: 1.5rem; height: 1.5rem; padding: 0; color: var(--couleur-accent); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); cursor: pointer; }
.crayon:hover { border-color: var(--couleur-accent); background: var(--surface-douce); }
.crayon:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
/* Cible d'au moins 24 px ; 40 px au doigt, sans déplacer la mise en page. */
@media (pointer: coarse) { .crayon::after { content: ''; position: absolute; top: 50%; left: 50%; width: 2.5rem; height: 2.5rem; transform: translate(-50%, -50%); } }
</style>
