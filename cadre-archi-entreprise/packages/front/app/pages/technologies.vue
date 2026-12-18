<script setup lang="ts">
import { useApiTechnologies } from '~/api/technologies'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import BlocATraiter from '~/components/technologies/BlocATraiter.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import IconeInfo from '~/components/socle/IconeInfo.vue'
import CatalogueTechnologies from '~/components/technologies/CatalogueTechnologies.vue'
import DetailTechnologie from '~/components/technologies/DetailTechnologie.vue'
import DialogueTechnologie from '~/components/technologies/DialogueTechnologie.vue'
import FiltresTechnologies from '~/components/technologies/FiltresTechnologies.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { criteresDe, requeteEcran, type EcranTechnologiesApi } from '~/utils/technologies'

/**
 * Référentiel des technologies (UX-E10-F10, maquette 07). Les critères (filtres, tri, technologie ouverte `?tec=`) sont dans l'URL ;
 * le serveur filtre, groupe, trie, compte et dit les gestes permis.
 */
const { t, d } = useI18n()
const api = useApiTechnologies()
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
    const lu = await api.lireEcranTechnologies({ requete: requeteEcran(criteres.value) })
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
  if (await executer(async () => { lus = (await api.synchroniserTechnologies()).produits.length })) {
    message.value = t('technologie.ecran.synchronise', { n: lus }, lus)
    await charger()
  }
}
const cree = (id: string): void => {
  creation.value = false
  aller({ tec: id })
  void charger()
}
/** Légendes d'avant (effet sur les applications, positions) : une infobulle sur le titre du catalogue. */
const legende = computed(() => [
  t('technologie.ecran.effet.fin'), t('technologie.ecran.effet.critere'), t('technologie.ecran.effet.catalogue'),
  ...(['invest', 'strategic', 'tolerate', 'decommission'] as const).map((p) => `${t(`technologie.position.${p}`)} : ${t(`technologie.ecran.positions.${p}`)}`),
])
const POSITION_CLASSEE = 'classee'
// Deux cases : « technologies » (aucun filtre de position) et « classées » (filtre `position=classee`, appliqué par le serveur) ; un second clic retire le filtre.
const sousSource = computed(() => {
  const l = ecran.value?.synchronisation.derniere?.le
  return l ? t('technologie.ecran.source_menu', { le: d(new Date(l), 'court') }) : t('technologie.ecran.source_menu_jamais')
})
const kpis = computed(() => {
  const c = ecran.value?.compteurs
  if (!c) return []
  const classees = criteres.value['position'] === POSITION_CLASSEE
  return [
    { cle: 'technologies', valeur: c.technologies, libelle: t('technologie.ecran.kpi.technologies', c.technologies), actif: criteres.value['position'] === undefined, filtre: undefined },
    { cle: 'classees', valeur: c.classees, libelle: t('technologie.ecran.kpi.classees', c.classees), actif: classees, filtre: classees ? undefined : POSITION_CLASSEE },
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
    <div class="bandeau">
      <ul class="kpis">
        <li
          v-for="k in kpis"
          :key="k.cle"
        >
          <button
            type="button"
            class="kpi"
            :class="{ actif: k.actif }"
            :aria-pressed="k.actif"
            @click="aller({ position: k.filtre })"
          >
            <b>{{ k.valeur }}</b> {{ k.libelle }}
          </button>
        </li>
      </ul>
      <span class="gestes">
        <MenuChoix
          v-if="ecran.gestes.synchroniser.permis"
          :libelle="sousSource"
          :choix="[{ valeur: 'synchroniser', libelle: t('technologie.ecran.synchroniser') }]"
          @choisir="synchroniser"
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
    <BlocATraiter
      :ecran="ecran"
      @ouvrir="(id) => aller({ tec: id })"
      @change="charger"
    />
    <div class="grille">
      <Carte :titre="t('technologie.ecran.catalogue.titre')">
        <template #action>
          <span class="discret">{{ t('technologie.ecran.catalogue.aide') }}</span>
          <Infobulle
            alignement="droite"
            :titre="t('technologie.ecran.a_traiter.aide_legende')"
            :liste="legende"
          >
            <IconeInfo :taille="16" />
          </Infobulle>
        </template>
        <FiltresTechnologies
          class="filtres-catalogue"
          :filtres="ecran.filtres"
          @critere="(cle, valeur) => aller({ [cle]: valeur === '' ? undefined : valeur })"
        />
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
@media (max-width: 56.25rem) { .technologies { grid-template-columns: minmax(0, 1fr); } }
.bandeau { display: flex; flex-wrap: wrap; gap: 0.75rem 1rem; align-items: center; justify-content: space-between; }
.filtres-catalogue { margin-bottom: 0.75rem; }
.gestes { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.message { margin: 0; color: var(--texte-secondaire); font-size: 0.86rem; }
.kpis { display: flex; flex-wrap: wrap; gap: 0.6rem; margin: 0; padding: 0; list-style: none; }
.kpi { padding: 0.5rem 0.9rem; font: inherit; font-size: 0.86rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); cursor: pointer; }
.kpi:hover { background: var(--surface-douce); }
.kpi:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.kpi.actif { border-color: var(--couleur-accent); box-shadow: inset 0 0 0 1px var(--couleur-accent); background: var(--surface-douce); font-weight: 600; }
.kpi b { font-size: 1.15rem; margin-right: 0.25rem; }
.alerte { display: flex; flex-wrap: wrap; gap: 0.7rem; align-items: center; justify-content: space-between; padding: 0.65rem 1rem; font-size: 0.88rem; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-ecart) 35%, var(--bordure)); border-radius: var(--rayon); }
.alerte .bouton { text-decoration: none; }
.grille { display: grid; grid-template-columns: minmax(0, 2fr) minmax(18rem, 1fr); gap: 1rem; align-items: start; }
.colonne { display: grid; gap: 1rem; min-width: 0; }
@media (max-width: 56.25rem) { .colonne { grid-template-columns: minmax(0, 1fr); } }
.defile { max-width: 100%; overflow-x: auto; }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
@media (max-width: 1100px) { .grille { grid-template-columns: minmax(0, 1fr); } }
</style>
