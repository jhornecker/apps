<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiDonneesMaitres } from '~/api/donnees-maitres'
import type { FicheDonneeMaitreApi, VueCirculationApi } from '~/api/donnees-maitres.types'
import PaletteCirculation from '~/components/donnees-maitres/PaletteCirculation.vue'
import EditeurSchemaPanneau from '~/components/schemas/EditeurSchemaPanneau.vue'
import EditeurSchemaToile from '~/components/schemas/EditeurSchemaToile.vue'
import { useCalquesSchema } from '~/composables/useCalquesSchema'
import { useEditeurSchema, type Selection } from '~/composables/useEditeurSchema'
import { lireErreurApi } from '~/utils/actions'
import { boitesNonRattachees, CLE_CENTRE, habillageEtat, maitresDuGraphe, type Maitre, type RoleFlux } from '~/utils/donnees-maitres'
import { contenuDe, type Calque } from '~/utils/editeur-schema'
import type { Reference } from '~/utils/references'
import { exporterSvg } from '~/utils/exporter-svg'
import type { SourceApi, VueSchemaApi } from '~/utils/schemas'
import { applicationsLiees } from '~/utils/vue-schema'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Graphe de circulation d'une donnée maître (UX-E23-F02, PNG 02 et 02b) : l'éditeur C1/C2 (même toile, même état, même panneau),
 * habillé (rôle des flux, marque des maîtres, boîtes claires). Il part de la circulation servie (actuel, cible, cases « maître ») ;
 * « Enregistrer » appelle `enregistrerCirculation` pour chaque face modifiée (avec sa révision) puis demande à la fiche de se relire.
 * Le maître se coche à la main sur la boîte choisie (porteur, 14 décembre). Le serveur revalide et refuse `conflit_version` si la donnée a changé.
 */
const props = defineProps<{ fiche: FicheDonneeMaitreApi; enregistre?: boolean }>()
const emit = defineEmits<{ maitres: [Maitre[]]; enregistre: []; recharger: [] }>()
const { t } = useI18n()
const api = useApiDonneesMaitres()
const { traduire } = useEnvoi()
const role = (r: RoleFlux): string => t(`donnees_maitres.role.${r}`)

const source = (v: VueCirculationApi, face: 'actuel' | 'cible'): SourceApi => ({
  niveau: 'c2', titre: props.fiche.titre, origine: 'manuel', genereLe: '', face, genese: null, revision: v.revision,
  elements: v.elements.map((x) => ({ ...x })), relations: v.relations.map((r) => ({ ...r })),
})
/** La circulation servie passe par la forme d'une vue de schéma, seule entrée de l'éditeur. */
const vueDe = (f: FicheDonneeMaitreApi): VueSchemaApi => {
  const c = f.circulation
  return {
    source: source(c, 'actuel'),
    disposition: c.disposition,
    pptx: null,
    fichierSource: { nom: '', chemin: '', ajoutePar: '', date: '' },
    revision: c.revision,
    derniereVersion: { genese: { origine: 'manuel', le: c.genese?.le ?? '' }, le: f.derniereVersion.le, origine: 'manuel', par: f.derniereVersion.par },
    cible: f.cible === null ? null : {
      source: source(f.cible, 'cible'), disposition: f.cible.disposition, fichier: { nom: '', chemin: '', ajoutePar: '', date: '' }, revision: f.cible.revision,
      derniereVersion: { genese: { origine: 'manuel', le: f.cible.genese?.le ?? '' }, le: f.derniereVersion.le, origine: 'manuel', par: f.derniereVersion.par },
    },
    ecart: f.ecart,
  }
}
const e = useEditeurSchema(vueDe(props.fiche), 'c2')
const maitres = ref<string[]>([...props.fiche.circulation.maitres])
const peutEcrire = computed(() => props.fiche.gestes.enregistrer.permis)

const habillage = computed(() => habillageEtat(e.courant.value, maitres.value, {
  role, maitre: t('donnees_maitres.maitre.etiquette'), applications: (n) => t('donnees_maitres.fiche.nb_applications', { n }, n), nonRattachee: t('donnees_maitres.fiche.non_rattachee'),
}))
const nonRattachees = computed(() => boitesNonRattachees(e.courant.value).length)
/** Calques et titres des applications liées (le panneau affiche « APP-002 · Portail distributeurs ») : lus sur le parc, comme l'éditeur des initiatives. */
const { calque, donnees, lireParc, choisir: choisirCalque } = useCalquesSchema()
const chargerCalque = (c: Calque): Promise<void> => choisirCalque(c, applicationsLiees(e.courant.value))
onMounted(() => { void lireParc().catch(() => undefined) })
const consigne = ref('')
const choisir = (s: Selection): void => { e.selection.value = s }
/** Cases « maître » cochées depuis le dernier enregistrement : une modification comme une autre (le composable ne les connaît pas). */
const maitresServis = JSON.stringify(maitres.value)
const maitresModifies = computed(() => JSON.stringify(maitres.value) !== maitresServis)
const modifie = computed(() => e.modifie.value || maitresModifies.value)
/** Le contrôle « au moins un conteneur » est celui du C2 ordinaire : une donnée n'a que sa boîte centrale au départ, le serveur fait foi. */
const messages = computed(() => e.erreurs.value.filter((c) => c !== 'aucun_conteneur').map((c) => t(`schemas.editeur.erreur.${c}`)))
const choisie = computed(() => {
  const s = e.selection.value
  return s?.genre === 'boite' && s.cle !== CLE_CENTRE && e.face.value === 'actuel' ? e.actuel.value.elements.find((x) => x.cle === s.cle) ?? null : null
})
/** Boîte tirée du référentiel : une boîte d'application rattachée, au titre de la fiche (comme l'éditeur C1/C2). */
const ajouterReference = (r: Reference): void => { e.ajouterBoite('application', { nom: r.titre, application: r.id }) }
const basculerMaitre = (cle: string): void => {
  maitres.value = maitres.value.includes(cle) ? maitres.value.filter((k) => k !== cle) : [...maitres.value, cle]
}
watch(() => maitresDuGraphe(e.actuel.value, maitres.value), (m) => emit('maitres', m), { immediate: true })

const occupe = ref(false)
const erreur = ref('')
const conflit = ref(false)
const peutEnregistrer = computed(() => peutEcrire.value && !occupe.value && modifie.value && messages.value.length === 0)
/** Enregistre les faces modifiées, l'actuel d'abord, chacune avec la révision lue ; une case cochée seule enregistre aussi l'actuel. */
const enregistrer = async (): Promise<void> => {
  if (!peutEnregistrer.value) return
  const faces = e.aEnregistrer()
  if (maitresModifies.value && !faces.some((f) => f.face === 'actuel')) faces.unshift({ face: 'actuel', revision: props.fiche.circulation.revision, contenu: contenuDe(e.actuel.value) })
  occupe.value = true
  erreur.value = ''
  conflit.value = false
  try {
    for (const f of faces) {
      await api.enregistrerCirculation({ id: props.fiche.id, face: f.face, revision: f.revision, contenu: f.contenu, maitres: f.face === 'actuel' ? maitres.value : props.fiche.cible?.maitres ?? [] })
    }
    emit('enregistre')
  } catch (echec) {
    conflit.value = lireErreurApi(echec).code === 'conflit_version'
    erreur.value = conflit.value ? t('donnees_maitres.fiche.conflit') : traduire(echec)
  } finally {
    occupe.value = false
  }
}
const retirerCible = async (): Promise<void> => {
  if (!peutEcrire.value || occupe.value) return
  occupe.value = true
  erreur.value = ''
  try {
    await api.retirerCibleCirculation({ id: props.fiche.id })
    emit('enregistre')
  } catch (echec) {
    erreur.value = traduire(echec)
  } finally {
    occupe.value = false
  }
}
const toile = ref<InstanceType<typeof EditeurSchemaToile> | null>(null)
const exporter = (): void => {
  if (toile.value?.svg) exporterSvg(toile.value.svg, props.fiche.titre)
}
// Sur la face cible, l'écart dit quoi dessiner en « Retiré » et « Nouveau » (comme l'éditeur des initiatives).
const surCible = computed(() => (e.face.value === 'cible' ? e.ecart.value : null))
const retires = computed(() => {
  const cles = new Set(surCible.value?.boitesRetirees.map((b) => b.cle))
  return e.actuel.value.elements.filter((a) => cles.has(a.cle))
})
const fluxRetires = computed(() => surCible.value?.fluxRetires ?? [])
const ajoutes = computed(() => new Set(surCible.value?.boitesAjoutees.map((b) => b.cle)))
</script>

<template>
  <section
    class="circulation"
    :aria-label="t('donnees_maitres.fiche.graphe')"
  >
    <div
      class="barre"
      role="toolbar"
      :aria-label="t('schemas.editeur.outils')"
    >
      <h3>{{ t('donnees_maitres.fiche.graphe') }}</h3>
      <div
        class="segments"
        role="group"
        :aria-label="t('schemas.editeur.face')"
      >
        <button
          v-for="f in (['actuel', 'cible'] as const)"
          :key="f"
          type="button"
          :aria-pressed="e.face.value === f"
          @click="e.basculer(f)"
        >
          {{ t(`schemas.editeur.${f}`) }}
        </button>
      </div>
      <span class="etiq">{{ t('schemas.editeur.calque') }}</span>
      <div
        class="segments"
        role="group"
        :aria-label="t('schemas.editeur.calque')"
      >
        <button
          v-for="c in (['aucun', 'time', 'criticite'] as const)"
          :key="c"
          type="button"
          :aria-pressed="calque === c"
          @click="chargerCalque(c)"
        >
          {{ t(`schemas.editeur.calques.${c}`) }}
        </button>
      </div>
      <span class="espace" />
      <button
        v-if="e.face.value === 'cible' && fiche.cible !== null && peutEcrire"
        type="button"
        class="bouton petit"
        :disabled="occupe"
        @click="retirerCible"
      >
        {{ t('donnees_maitres.fiche.retirer_cible') }}
      </button>
      <button
        type="button"
        class="bouton petit"
        @click="e.miseEnPageClassique()"
      >
        {{ t('schemas.editeur.mise_en_page') }}
      </button>
      <button
        type="button"
        class="bouton petit"
        @click="exporter"
      >
        {{ t('schemas.editeur.exporter') }}
      </button>
      <button
        type="button"
        class="bouton petit principal"
        :disabled="!peutEnregistrer"
        :aria-busy="occupe"
        @click="enregistrer"
      >
        {{ occupe ? t('action.envoi') : t('schemas.editeur.enregistrer') }}
      </button>
    </div>
    <ul
      v-if="messages.length > 0 && modifie"
      class="erreurs"
      role="alert"
    >
      <li
        v-for="m in messages"
        :key="m"
      >
        {{ m }}
      </li>
    </ul>
    <p
      v-if="erreur"
      role="alert"
      class="erreurs"
    >
      {{ erreur }}
      <button
        v-if="conflit"
        type="button"
        class="bouton petit"
        @click="emit('recharger')"
      >
        {{ t('schemas.editeur.conflit_recharger') }}
      </button>
    </p>
    <p
      v-if="enregistre && !modifie"
      class="note"
      role="status"
    >
      {{ t('donnees_maitres.fiche.enregistre') }}
    </p>
    <div :class="['corps', { 'avec-panneau': e.selection.value !== null }]">
      <PaletteCirculation
        :peut-ecrire="peutEcrire"
        :details="donnees"
        :non-rattachees="nonRattachees"
        :choisie="choisie"
        :maitres="maitres"
        @ajouter="e.ajouterBoite($event)"
        @reference="ajouterReference"
        @maitre="basculerMaitre"
      />
      <div class="defile">
        <EditeurSchemaToile
          ref="toile"
          :etat="e.courant.value"
          :cadre="null"
          :selection="e.selection.value"
          :calque="calque"
          :donnees="donnees"
          :retires="retires"
          :flux-retires="fluxRetires"
          :ajoutes="ajoutes"
          :zoom="1"
          :titre="fiche.titre"
          systeme=""
          :lecture-seule="!peutEcrire"
          :habillage="habillage"
          @choisir="choisir"
          @commencer="e.marquer()"
          @deplacer="e.deplacer"
          @relier="e.proposerFlux"
          @supprimer="e.supprimerSelection()"
        />
      </div>
      <EditeurSchemaPanneau
        v-if="e.selection.value !== null"
        v-model:consigne="consigne"
        :editeur="e"
        niveau="c2"
        meta=""
        :calque="calque"
        :details="donnees"
        erreur-ia=""
      />
    </div>
  </section>
</template>

<style scoped>
.circulation { display: grid; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.barre { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; padding: 0.6rem 0.75rem; border-bottom: 1px solid var(--bordure); }
.barre h3 { margin: 0 0.5rem 0 0; font-size: 1rem; }
.espace { flex: 1; }
.etiq { color: var(--texte-secondaire); font-size: 0.875rem; }
.segments { display: inline-flex; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); overflow: hidden; }
.segments button { font: inherit; font-size: 0.875rem; padding: 0.25rem 0.7rem; border: 0; background: var(--surface); color: var(--texte); cursor: pointer; }
.segments button[aria-pressed='true'] { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.erreurs { margin: 0; padding: 0.4rem 0.75rem; list-style: none; font-size: 0.875rem; color: var(--texte); border-bottom: 1px solid var(--bordure); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); }
.note { margin: 0; padding: 0.4rem 0.75rem; font-size: 0.875rem; color: var(--texte-secondaire); }
.corps { display: grid; grid-template-columns: 12.5rem minmax(0, 1fr); }
.corps.avec-panneau { grid-template-columns: 12.5rem minmax(0, 1fr) 18.5rem; }
.defile { min-width: 0; overflow: auto; background-image: radial-gradient(var(--bordure) 1px, transparent 1px); background-size: 20px 20px; }
/* La toile commune dessine les flux en polylignes ; ses couleurs de rôle ne visent que `line` (fichier de l'éditeur commun, hors de ce lot) : on les pose ici aussi. */
@media (max-width: 1100px) { .corps, .corps.avec-panneau { grid-template-columns: 1fr; } }
</style>
