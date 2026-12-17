<script setup lang="ts">
import { computed, ref, watch, watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiDonneesMaitres } from '~/api/donnees-maitres'
import type { FicheDonneeMaitreApi } from '~/api/donnees-maitres.types'
import DialogueDonneeMaitre from '~/components/donnees-maitres/DialogueDonneeMaitre.vue'
import EditeurCirculation from '~/components/donnees-maitres/EditeurCirculation.vue'
import PastilleMaitre from '~/components/donnees-maitres/PastilleMaitre.vue'
import StructureDonnee from '~/components/donnees-maitres/StructureDonnee.vue'
import VueEnsemble from '~/components/donnees-maitres/VueEnsemble.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { depuisServeur, pourEnvoi, type Structure } from '~/utils/donnees-maitres-structure'
import { lireErreurApi } from '~/utils/actions'
import { etatSelon, type Maitre } from '~/utils/donnees-maitres'

/**
 * Fiche d'une donnée maître (UX-E23-F02, PNG 02 et 02b) : description, domaine, systèmes maîtres, graphe de circulation. Tout vient du serveur
 * (maîtres, état, comptes, nombre d'applications, gestes) ; les maîtres suivent ensuite les cases cochées dans l'éditeur, avant même l'enregistrement.
 */
const { t } = useI18n()
const route = useRoute()
const api = useApiDonneesMaitres()
const id = computed(() => String(route.params['id']))
/** Face (Actuel / Cible) du graphe : gardée quand l'éditeur est remonté après un enregistrement. */
const faceCourante = ref<'actuel' | 'cible'>('actuel')
watch(id, () => { faceCourante.value = 'actuel' })
const etatPage = ref<'chargement' | 'erreur' | 'introuvable' | 'pret'>('chargement')
const fiche = ref<FicheDonneeMaitreApi | null>(null)
const enregistre = ref(false)
/** Vue du graphe : le flux (éditeur de circulation), la structure (agrégat et Value objects) ou l'ensemble (cœur, pétales, dépendances). La structure est servie et enregistrée par le serveur (UX-E38). */
type VueGraphe = 'flux' | 'structure' | 'ensemble'
const VUES: readonly VueGraphe[] = ['flux', 'structure', 'ensemble']
const vue = ref<VueGraphe>('flux')
const structure = computed<Structure>(() => (fiche.value ? depuisServeur(fiche.value.structure) : { attributs: [], valueObjects: [], references: [] }))
/** Données actives qu'on peut référencer : les autres que celle-ci. */
const autres = ref<{ id: string; titre: string }[]>([])
const envoiStructure = useEnvoi()
const { traduire } = envoiStructure
const erreurStructure = ref('')
const enregistrerStructure = async (saisie: Structure): Promise<void> => {
  const f = fiche.value
  const s = pourEnvoi(saisie)
  if (!f || envoiStructure.envoi.value) return
  envoiStructure.envoi.value = true
  erreurStructure.value = ''
  try {
    await api.enregistrerStructure({ id: f.id, revision: f.structure.revision, attributs: s.attributs, valueObjects: s.valueObjects, references: s.references })
    await charger()
  } catch (echec) {
    erreurStructure.value = lireErreurApi(echec).code === 'conflit_version' ? t('donnees_maitres.fiche.conflit') : traduire(echec)
  } finally {
    envoiStructure.envoi.value = false
  }
}
/** Un pétale cliqué dans l'ensemble ouvre la structure sur ce Value object. */
const focusVo = ref<string | null>(null)
const ouvrirVo = (cle: string): void => { focusVo.value = cle; vue.value = 'structure' }
const modification = ref(false)
const depuisFiche = (f: FicheDonneeMaitreApi): Maitre[] => f.maitres.map((m) => ({ cle: m.application ?? m.titre ?? '', nom: m.titre ?? m.application ?? '', application: m.application, nonRattachee: m.application === null }))
/** Les maîtres suivent les cases cochées dans l'éditeur, avant même l'enregistrement. */
const maitres = ref<Maitre[]>([])
let numero = 0
const charger = async (): Promise<void> => {
  numero += 1
  const moi = numero
  try {
    const lu = await api.lireDonneeMaitre({ id: id.value })
    if (moi !== numero) return
    if (fiche.value?.id !== lu.id) { vue.value = 'flux'; erreurStructure.value = '' }
    fiche.value = lu
    void api.listerDonneesMaitres({ requete: '' }).then((l) => { autres.value = l.lignes.filter((x) => x.id !== lu.id).map((x) => ({ id: x.id, titre: x.titre })) }).catch(() => undefined)
    maitres.value = depuisFiche(lu)
    etatPage.value = 'pret'
  } catch (e) {
    if (moi !== numero) return
    const code = lireErreurApi(e).code
    etatPage.value = code === 'objet_introuvable' || code === 'id_invalide' ? 'introuvable' : 'erreur'
  }
}
watch(id, () => { enregistre.value = false; etatPage.value = 'chargement'; void charger() }, { immediate: true })
watchEffect(() => {
  definirEcran({
    titre: fiche.value?.titre ?? t('donnees_maitres.titre'),
    fil: [{ libelle: t('donnees_maitres.titre'), to: '/donnees-maitres' }],
  })
})
/** Après un enregistrement du graphe : la fiche est relue (révisions, écart, maîtres) et l'éditeur repart de ce que le serveur sert. */
const apresEnregistrement = async (): Promise<void> => {
  enregistre.value = true
  await charger()
}
const recharger = async (): Promise<void> => {
  enregistre.value = false
  await charger()
}
const etat = computed(() => etatSelon(maitres.value.length))
const phrase = computed(() => (etat.value === 'plusieurs' ? t('donnees_maitres.maitre.phrase_plusieurs', { n: maitres.value.length }) : t(`donnees_maitres.maitre.phrase_${etat.value}`)))
/** Refonte de la clé de l'éditeur : il repart de zéro quand la fiche change de donnée ou de révision. */
/** « Fermer sans enregistrer » : l'éditeur est remonté sur la fiche servie, donc en consultation. */
const generation = ref(0)
const cleEditeur = computed(() => `${String(generation.value)}-${fiche.value?.id ?? ''}-${fiche.value?.titre ?? ''}-${String(fiche.value?.circulation.revision)}-${String(fiche.value?.cible?.revision ?? 'x')}`)
const modifiee = (): void => {
  modification.value = false
  void charger()
}
</script>

<template>
  <Chargement v-if="etatPage === 'chargement'" />
  <Erreur
    v-else-if="etatPage === 'erreur' || !fiche"
    @reessayer="charger"
  />
  <div
    v-else-if="etatPage === 'pret'"
    class="fiche"
  >
    <div class="titre">
      <Pill
        couleur="nuance"
        :libelle="t('donnees_maitres.agregat')"
      />
      <Pill
        v-if="fiche.statut === 'retiree'"
        couleur="brouillon"
        :libelle="t('donnees_maitres.fiche.retiree')"
      />
      <span class="resume">{{ t('donnees_maitres.fiche.resume', { applications: t('donnees_maitres.applications', { n: fiche.applications }, fiche.applications), ...fiche.comptes }) }}</span>
    </div>
    <Carte>
      <div class="bandeau">
        <section>
          <h2>
            {{ t('donnees_maitres.fiche.description') }}
            <button
              v-if="fiche.gestes.modifier.permis"
              type="button"
              class="stylo"
              :aria-label="t('donnees_maitres.fiche.modifier')"
              :title="t('donnees_maitres.fiche.modifier')"
              @click="modification = true"
            >
              {{ t('donnees_maitres.fiche.stylo') }}
            </button>
          </h2>
          <p>{{ fiche.description }}</p>
        </section>
        <section>
          <h2>{{ t('donnees_maitres.fiche.domaine') }}</h2>
          <Pill
            couleur="brouillon"
            :libelle="fiche.domaine"
          />
        </section>
        <section>
          <h2>{{ t('donnees_maitres.fiche.maitres') }}</h2>
          <ul class="maitres">
            <li
              v-for="m in maitres"
              :key="m.cle"
            >
              <i :class="['point', etat]" />
              <NuxtLink
                v-if="m.application"
                :to="`/fiches/${m.application}`"
                class="nom"
              >{{ m.nom }}</NuxtLink>
              <span
                v-else
                class="nom"
              >{{ m.nom }}</span>
              <span
                v-if="m.application"
                class="id"
              >{{ m.application }}</span>
              <span
                v-else-if="m.nonRattachee"
                class="id non-rattachee"
              >{{ t('donnees_maitres.fiche.non_rattachee') }}</span>
            </li>
          </ul>
          <PastilleMaitre
            :etat="etat"
            :nombre="maitres.length"
          />
          <span class="phrase">{{ phrase }}</span>
        </section>
      </div>
    </Carte>
    <p
      v-if="etat === 'plusieurs'"
      class="alerte"
      role="note"
    >
      {{ t('donnees_maitres.fiche.alerte_plusieurs', { n: maitres.length, nom: fiche.titre }) }}
    </p>
    <div
      class="vues"
      role="group"
      :aria-label="t('donnees_maitres.vue.groupe')"
    >
      <button
        v-for="v in VUES"
        :key="v"
        type="button"
        :aria-pressed="vue === v"
        :data-testid="`vue-${v}`"
        @click="focusVo = null; vue = v"
      >
        {{ t(`donnees_maitres.vue.${v}`) }}
      </button>
    </div>
    <StructureDonnee
      v-if="vue === 'structure'"
      :structure="structure"
      :titre="fiche.titre"
      :autres="autres"
      :refs="fiche.structure.references"
      :peut-modifier="fiche.gestes.enregistrerStructure.permis"
      :envoi="envoiStructure.envoi.value"
      :erreur="erreurStructure"
      :focus="focusVo"
      @enregistrer="enregistrerStructure"
    />
    <VueEnsemble
      v-else-if="vue === 'ensemble'"
      :fiche="fiche"
      @ouvrir-vo="ouvrirVo"
    />
    <EditeurCirculation
      v-show="vue === 'flux'"
      :key="cleEditeur"
      :fiche="fiche"
      :enregistre="enregistre"
      :face-initiale="faceCourante"
      @face="faceCourante = $event"
      @maitres="maitres = $event"
      @enregistre="apresEnregistrement"
      @recharger="recharger"
      @fermer="generation++"
    />
    <DialogueDonneeMaitre
      v-if="modification"
      :domaines="[]"
      :donnee="fiche"
      @ferme="modification = false"
      @enregistre="modifiee"
    />
  </div>
  <Carte v-else>
    <p>{{ t('donnees_maitres.fiche.introuvable') }}</p>
    <NuxtLink to="/donnees-maitres">
      {{ t('donnees_maitres.fiche.retour') }}
    </NuxtLink>
  </Carte>
</template>

<style scoped>
.fiche { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .fiche { grid-template-columns: minmax(0, 1fr); } }
.titre { display: flex; gap: 0.75rem; align-items: center; flex-wrap: wrap; }
.resume { color: var(--texte-secondaire); font-size: 0.9375rem; }
.bandeau { display: grid; grid-template-columns: 1.4fr 0.7fr 1fr; gap: 1.5rem; }
.bandeau h2 { margin: 0 0 0.4rem; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--texte-secondaire); }
.bandeau p { margin: 0; }
.maitres { list-style: none; margin: 0 0 0.4rem; padding: 0; display: grid; gap: 0.3rem; }
@media (max-width: 56.25rem) { .maitres { grid-template-columns: minmax(0, 1fr); } }
.maitres li { display: flex; align-items: center; gap: 0.4rem; }
.maitres .nom { font-weight: 700; color: var(--texte); text-decoration: none; }
.maitres .nom:hover { text-decoration: underline; }
.maitres .id { font-family: var(--police-mono); font-size: 0.8125rem; padding: 0.05rem 0.4rem; border-radius: var(--rayon-petit); background: var(--surface-douce); border: 1px solid var(--bordure); }
.maitres .non-rattachee { font-family: inherit; color: var(--texte-secondaire); border-style: dashed; }
.phrase { display: block; margin-top: 0.3rem; font-size: 0.875rem; color: var(--texte-secondaire); }
.point { display: inline-block; flex: none; width: 0.7rem; height: 0.7rem; border-radius: 3px; vertical-align: -1px; background: var(--statut-brouillon); }
.point.unique { background: var(--statut-conforme); }
.point.plusieurs { background: var(--statut-attente); }
.alerte { margin: 0; padding: 0.5rem 0.75rem; border: 1px solid var(--statut-attente); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); }
.vues { display: inline-flex; justify-self: start; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); overflow: hidden; }
.vues button { font: inherit; font-size: 0.875rem; padding: 0.3rem 0.9rem; border: 0; background: var(--surface); color: var(--texte); cursor: pointer; }
.vues button[aria-pressed='true'] { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.stylo { margin-inline-start: 0.4rem; padding: 0 0.35rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); font: inherit; text-transform: none; letter-spacing: normal; cursor: pointer; }
.stylo:hover { border-color: var(--couleur-accent); }
@media (max-width: 760px) { .bandeau { grid-template-columns: 1fr; } }
</style>
