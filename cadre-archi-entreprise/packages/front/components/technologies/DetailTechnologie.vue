<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import DialogueVersion from '~/components/technologies/DialogueVersion.vue'
import PastillePosition from '~/components/technologies/PastillePosition.vue'
import { useFormat } from '~/composables/useFormat'
import type { Geste } from '~/utils/notation'
import { COULEUR_POSITION, lienSource, POSITIONS_TECHNOLOGIE, type LectureTechnologieApi, type VersionApi } from '~/utils/technologies'

/**
 * Détail d'une technologie (maquette 07, colonne de droite) : position par version (changée sans décision, `positionnerVersion`),
 * applications, dates de fin et leur source ; le crayon d'une version ouvre la correction à la main de ses dates.
 */
const props = defineProps<{ id: string; modifier: Geste }>()
const emit = defineEmits<{ fermer: []; change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApi()
const lu = ref<LectureTechnologieApi | null>(null)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const correction = ref<VersionApi | null>(null)
let numero = 0
const charger = async (): Promise<void> => {
  numero += 1
  const moi = numero
  try {
    const r = await api.lire<LectureTechnologieApi>(`technologies/${encodeURIComponent(props.id)}`)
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
  await api.ecrire('commandes/positionnerVersion', 'POST', { id: props.id, cycle, position: valeur === '' ? null : valeur })
}
const apres = async (): Promise<void> => {
  await charger()
  emit('change')
}
const etatVersion = (v: VersionApi): string => [
  v.supportActifTermine ? t('technologie.ecran.etat_version.actif_termine') : null,
  v.finAtteinte ? t('technologie.ecran.etat_version.fin_atteinte') : null,
  v.sansCalendrier ? t('technologie.ecran.etat_version.sans_calendrier') : null,
  v.finSecurite !== null ? t('technologie.ecran.etat_version.securite', { date: date(v.finSecurite) }) : null,
  v.lts ? t('technologie.ecran.etat_version.lts') : null,
].filter((x): x is string => x !== null).join(t('technologie.ecran.symbole.virgule'))
const synchro = computed(() => lu.value?.synchroniseeLe ?? null)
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
      <h3>{{ t('technologie.ecran.detail.positions') }}</h3>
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
          <b>{{ v.cycle }}</b>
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
            >{{ t(lecture(v.cycle)?.finAtteinte || lecture(v.cycle)?.niveau === 'hors_support' ? 'technologie.ecran.detail.fin_depassee' : 'technologie.ecran.detail.fin', { date: date(lecture(v.cycle)?.finRetenue, 'mois') }) }}</span>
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
      <h3>{{ t('technologie.ecran.detail.dates') }}</h3>
      <p v-if="tec.produitEndoflife">
        <span class="prov">{{ t('technologie.source.endoflife') }}</span>
        {{ synchro ? t('technologie.ecran.detail.produit', { produit: tec.produitEndoflife, le: date(synchro) }) : t('technologie.ecran.detail.produit_jamais', { produit: tec.produitEndoflife }) }}
        <a
          :href="lienSource(tec.produitEndoflife)"
          target="_blank"
          rel="noopener noreferrer"
        >{{ t('technologie.ecran.detail.voir_source') }}</a>
      </p>
      <p v-else>
        {{ t('technologie.ecran.detail.produit_absent') }}
        <span v-if="lu.produitPropose">{{ t('technologie.ecran.detail.produit_propose', { produit: lu.produitPropose }) }}</span>
      </p>
      <ul class="def">
        <li
          v-for="v in tec.versions"
          :key="v.cycle"
        >
          {{ t('technologie.ecran.detail.resume', { cycle: v.cycle, etat: etatVersion(v) || t('technologie.ecran.source.vide') }) }}
          <span
            v-if="v.source === 'manuelle' && v.motif"
            class="discret ecart"
          >{{ t('technologie.ecran.detail.correction', { motif: v.motif }) }}</span>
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
        </li>
      </ul>
      <NuxtLink
        :to="`/fiches/${encodeURIComponent(id)}`"
        class="petit"
      >
        {{ t('technologie.ecran.detail.fiche') }}
      </NuxtLink>
    </template>
    <DialogueVersion
      v-if="correction && tec"
      :technologie="id"
      :titre="tec.titre"
      :version="correction"
      @ferme="correction = null"
      @enregistre="correction = null; apres()"
    />
  </Carte>
</template>

<style scoped>
h3 { margin: 0.6rem 0 0.2rem; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.03em; color: var(--texte-secondaire); }
p { margin: 0 0 0.5rem; font-size: 0.86rem; }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.versions, .def { list-style: none; margin: 0 0 0.5rem; padding: 0; font-size: 0.86rem; }
.versions li { display: grid; grid-template-columns: 3rem minmax(0, 1fr); gap: 0.6rem; align-items: center; padding: 0.55rem 0; border-top: 1px solid var(--bordure); }
.versions li:first-child, .def li:first-child { border-top: 0; }
.def li { padding: 0.25rem 0; border-top: 1px solid var(--bordure); }
.apps { display: flex; flex-wrap: wrap; gap: 0.3rem; margin-top: 0.3rem; }
.fin.hors_support { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-weight: 700; }
.fin.moins_de_2_ans { color: color-mix(in srgb, var(--statut-attente) 70%, var(--texte)); font-weight: 600; }
.prov { padding: 0.05rem 0.45rem; border-radius: 99px; font-size: 0.75rem; background: var(--provenance-importe-fond); color: var(--provenance-importe-texte); }
.ecart { margin-left: 0.4rem; }
.crayon { position: relative; display: inline-flex; align-items: center; justify-content: center; vertical-align: middle; width: 1.5rem; height: 1.5rem; margin-left: 0.35rem; padding: 0; color: var(--couleur-accent); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); cursor: pointer; }
.crayon:hover { border-color: var(--couleur-accent); background: var(--surface-douce); }
.crayon:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
/* Cible d'au moins 24 px ; 40 px au doigt, sans déplacer la mise en page. */
@media (pointer: coarse) { .crayon::after { content: ''; position: absolute; top: 50%; left: 50%; width: 2.5rem; height: 2.5rem; transform: translate(-50%, -50%); } }
</style>
