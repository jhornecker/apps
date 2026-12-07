<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import BlocRattachement from '~/components/technologies/BlocRattachement.vue'
import AideTechnologies from '~/components/technologies/AideTechnologies.vue'
import CatalogueTechnologies from '~/components/technologies/CatalogueTechnologies.vue'
import DatesManuelles from '~/components/technologies/DatesManuelles.vue'
import DetailTechnologie from '~/components/technologies/DetailTechnologie.vue'
import DialogueTechnologie from '~/components/technologies/DialogueTechnologie.vue'
import FiltresTechnologies from '~/components/technologies/FiltresTechnologies.vue'
import SourceDates from '~/components/technologies/SourceDates.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { criteresDe, requeteEcran, type EcranTechnologiesApi } from '~/utils/technologies'

/**
 * Référentiel des technologies (UX-E10-F10, maquette 07). Les critères (filtres, tri, technologie ouverte `?tec=`) sont dans l'URL ;
 * le serveur filtre, groupe, trie, compte et dit les gestes permis.
 */
const { t, d } = useI18n()
const api = useApi()
const route = useRoute()
const { envoi, erreur, executer } = useEnvoi()
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const ecran = ref<EcranTechnologiesApi | null>(null)
const creation = ref(false)
const message = ref('')
const criteres = computed(() => criteresDe(route.query))
const sousTitre = (e: EcranTechnologiesApi | null): string | undefined => {
  if (e === null) return undefined
  const s = e.synchronisation
  const source = s.etat === 'inactif' ? t('technologie.ecran.source_inactive')
    : s.derniere ? t('technologie.ecran.source_synchro', { le: d(new Date(s.derniere.le), 'heure') }) : t('technologie.ecran.source_jamais')
  const n = e.compteurs.technologies
  const non = e.compteurs.nonPositionnees
  const base = t('technologie.ecran.sous_titre', { technologies: t('technologie.ecran.technologies_n', { n }, n), source, non: t('technologie.ecran.non_positionnees_n', { n: non }, non) })
  const nr = e.rattachement.compteurs.nonRattachees
  return nr === 0 ? base : t('technologie.ecran.sous_titre_rattachement', { base, non: t('technologie.ecran.rattachement.non_rattachees', { n: nr }, nr) })
}
const ecranDefini = (): void => definirEcran({ titre: t('technologie.ecran.titre'), fil: [{ libelle: t('navigation.technologies') }], sousTitre: sousTitre(ecran.value) })
ecranDefini()
let numero = 0
const charger = async (): Promise<void> => {
  numero += 1
  const moi = numero
  try {
    const lu = await api.lire<EcranTechnologiesApi>(requeteEcran(criteres.value))
    if (moi !== numero) return
    ecran.value = lu
    etat.value = 'pret'
    ecranDefini()
  } catch {
    if (moi === numero) etat.value = 'erreur'
  }
}
watch(() => [criteres.value['categorie'], criteres.value['position'], criteres.value['fin'], criteres.value['q'], criteres.value['tri'], criteres.value['sens'], criteres.value['rattachement']].join('|'), charger, { immediate: true })
const aller = (maj: Record<string, string | undefined>): void => {
  void navigateTo({ query: { ...criteres.value, ...maj } }, { replace: true })
}
const synchroniser = async (): Promise<void> => {
  message.value = ''
  let lus = 0
  if (await executer(async () => { lus = (await api.ecrire<{ produits: unknown[] }>('commandes/synchroniserTechnologies', 'POST', {})).produits.length })) {
    message.value = t('technologie.ecran.synchronise', { n: lus }, lus)
    await charger()
  }
}
const cree = (id: string): void => {
  creation.value = false
  aller({ tec: id })
  void charger()
}
const kpis = computed(() => {
  const c = ecran.value?.compteurs
  if (!c) return []
  return [
    { cle: 'technologies', valeur: c.technologies, libelle: t('technologie.ecran.kpi.technologies'), ton: '' },
    ...(['invest', 'strategic', 'tolerate', 'decommission'] as const).map((p) => ({ cle: p, valeur: c.parPosition[p], libelle: t(`technologie.position.${p}`), ton: p })),
    { cle: 'non', valeur: c.nonPositionnees, libelle: t('technologie.ecran.kpi.non_positionnees'), ton: '' },
    { cle: 'eol', valeur: c.dates.endoflife, libelle: t('technologie.ecran.kpi.endoflife'), ton: '' },
    { cle: 'main', valeur: c.dates.manuelle, libelle: t('technologie.ecran.kpi.manuelle'), ton: 'tolerate' },
    { cle: 'rattachement', valeur: ecran.value?.rattachement.compteurs.nonRattachees ?? 0, libelle: t('technologie.ecran.kpi.non_rattachees'), ton: ecran.value?.rattachement.liste.etat === 'libre' ? '' : 'tolerate' },
  ]
})
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur' || !ecran"
    @reessayer="charger"
  />
  <div
    v-else
    class="technologies"
  >
    <div class="outils">
      <FiltresTechnologies
        :filtres="ecran.filtres"
        @critere="(cle, valeur) => aller({ [cle]: valeur === '' ? undefined : valeur })"
      />
      <span class="gestes">
        <BoutonGeste
          :geste="ecran.gestes.synchroniser"
          :libelle="t('technologie.ecran.synchroniser')"
          :occupe="envoi"
          @clic="synchroniser"
        />
        <BoutonGeste
          :geste="ecran.gestes.creer"
          :libelle="t('technologie.ecran.creer')"
          principal
          @clic="creation = true"
        />
      </span>
    </div>
    <MessageErreur :message="erreur" />
    <p
      v-if="message"
      class="message"
      role="status"
    >
      {{ message }}
    </p>
    <ul class="kpis">
      <li
        v-for="k in kpis"
        :key="k.cle"
        :class="k.ton"
      >
        <button
          v-if="k.cle === 'rattachement' && k.valeur > 0"
          type="button"
          class="kpi-lien"
          :aria-label="t('technologie.ecran.rattachement.filtrer', { n: k.valeur }, k.valeur)"
          :aria-pressed="criteres['rattachement'] === 'non_rattachee'"
          @click="aller({ rattachement: criteres['rattachement'] === 'non_rattachee' ? undefined : 'non_rattachee' })"
        >
          <b>{{ k.valeur }}</b> {{ k.libelle }}
        </button>
        <template v-else>
          <b>{{ k.valeur }}</b> {{ k.libelle }}
        </template>
      </li>
    </ul>
    <SourceDates :ecran="ecran" />
    <BlocRattachement
      :bloc="ecran.rattachement"
      :rattacher="ecran.gestes.rattacher"
      @change="charger"
      @ouvrir="(id) => aller({ tec: id })"
    />
    <section
      v-if="ecran.alerte.versions > 0"
      class="alerte"
    >
      <span><span aria-hidden="true">{{ t('technologie.ecran.alerte.symbole') }}</span> {{ t('technologie.ecran.alerte.texte', { versions: ecran.alerte.versions, avant: d(new Date(`${ecran.alerte.avant}T00:00:00`), 'court'), applications: ecran.alerte.applications, haute: ecran.alerte.criticiteHaute }) }}</span>
      <NuxtLink
        to="/applications"
        class="bouton petit"
      >
        {{ t('technologie.ecran.alerte.carte') }}
      </NuxtLink>
    </section>
    <div class="grille">
      <Carte :titre="t('technologie.ecran.catalogue.titre')">
        <template #action>
          <span class="discret">{{ t('technologie.ecran.catalogue.aide') }}</span>
        </template>
        <EtatVide
          v-if="ecran.lignesFiltrees === 0"
          :titre="t('technologie.ecran.catalogue.vide')"
        />
        <div
          v-else
          class="defile"
        >
          <CatalogueTechnologies
            :ecran="ecran"
            :choisie="criteres['tec'] ?? null"
            @ouvrir="(id) => aller({ tec: id })"
            @trier="(tri) => aller({ tri: tri.cle, sens: tri.sens })"
          />
        </div>
      </Carte>
      <div class="colonne">
        <DetailTechnologie
          v-if="criteres['tec']"
          :id="criteres['tec']"
          :modifier="ecran.gestes.modifier"
          @fermer="aller({ tec: undefined })"
          @change="charger"
        />
        <DatesManuelles
          :manuelles="ecran.manuelles"
          @ouvrir="(id) => aller({ tec: id })"
        />
        <AideTechnologies />
      </div>
    </div>
    <DialogueTechnologie
      v-if="creation"
      @ferme="creation = false"
      @cree="cree"
    />
  </div>
</template>

<style scoped>
.technologies { display: grid; gap: 1rem; min-width: 0; }
.outils { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; justify-content: space-between; }
.gestes { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.message { margin: 0; color: var(--texte-secondaire); font-size: 0.86rem; }
.kpis { display: flex; flex-wrap: wrap; gap: 0.6rem; margin: 0; padding: 0; list-style: none; }
.kpis li { padding: 0.5rem 0.9rem; font-size: 0.86rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.kpi-lien[aria-pressed='true'] { font-weight: 700; text-decoration: underline; }
.kpi-lien { padding: 0; font: inherit; color: inherit; background: none; border: 0; cursor: pointer; text-decoration: underline dotted; }
.kpis b { font-size: 1.15rem; margin-right: 0.25rem; }
.kpis .invest { color: color-mix(in srgb, var(--statut-conforme) 55%, var(--texte)); background: color-mix(in srgb, var(--statut-conforme) 10%, var(--surface)); }
.kpis .strategic { color: color-mix(in srgb, var(--couleur-accent) 70%, var(--texte)); }
.kpis .tolerate { color: color-mix(in srgb, var(--statut-attente) 55%, var(--texte)); background: color-mix(in srgb, var(--statut-attente) 10%, var(--surface)); }
.kpis .decommission { color: color-mix(in srgb, var(--statut-ecart) 55%, var(--texte)); background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface)); }
.alerte { display: flex; flex-wrap: wrap; gap: 0.7rem; align-items: center; justify-content: space-between; padding: 0.65rem 1rem; font-size: 0.88rem; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-ecart) 35%, var(--bordure)); border-radius: var(--rayon); }
.alerte .bouton { text-decoration: none; }
.grille { display: grid; grid-template-columns: minmax(0, 2fr) minmax(18rem, 1fr); gap: 1rem; align-items: start; }
.colonne { display: grid; gap: 1rem; min-width: 0; }
.defile { max-width: 100%; overflow-x: auto; }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
@media (max-width: 1100px) { .grille { grid-template-columns: minmax(0, 1fr); } }
</style>
