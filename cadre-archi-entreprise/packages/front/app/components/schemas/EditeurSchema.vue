<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiSchemas } from '~/api/schemas'
import EditeurSchemaImport from '~/components/schemas/EditeurSchemaImport.vue'
import EditeurSchemaImportProposition from '~/components/schemas/EditeurSchemaImportProposition.vue'
import EditeurSchemaPanneau from '~/components/schemas/EditeurSchemaPanneau.vue'
import EditeurSchemaToile from '~/components/schemas/EditeurSchemaToile.vue'
import RechercheApplication from '~/components/schemas/RechercheApplication.vue'
import { useCalquesSchema } from '~/composables/useCalquesSchema'
import { useEditeurSchema, type FaceAEnregistrer, type Selection } from '~/composables/useEditeurSchema'
import { useEnvoi } from '~/composables/useEnvoi'
import { useImportSchema } from '~/composables/useImportSchema'
import { HAUTEUR, LARGEUR, miseEnPage, TYPES_PALETTE, type Calque } from '~/utils/editeur-schema'
import { exporterSvg } from '~/utils/exporter-svg'
import type { Reference } from '~/utils/references'
import { NIVEAUX_SCHEMA, type Niveau, type VueSchemaApi } from '~/utils/schemas'
import { applicationsLiees } from '~/utils/vue-schema'

/**
 * Éditeur de schéma C1 / C2 : palette, toile, panneau, calques du référentiel, schéma cible, mise en page par l'assistant.
 * Tout ce qu'il montre vient du serveur (positions, technologies, modes, cible, écart, dernière version) et tout ce qu'il écrit
 * part par `enregistrerSchema` (une face à la fois, avec sa révision) ; la mise en page de l'assistant vient de `proposerMiseEnPageSchema`.
 * Le serveur revalide, contrôle le droit d'architecte et refuse `conflit_version` si le schéma a changé depuis l'ouverture.
 */
const props = defineProps<{
  vue: VueSchemaApi; niveau: Niveau; occupe: boolean; erreur: string; meta: string; initiative: string; titreInitiative: string
  niveauxDispo: Readonly<Record<Niveau, boolean>>; conflit?: boolean
}>()
const emit = defineEmits<{ enregistrer: [faces: FaceAEnregistrer[]]; fermer: []; niveau: [n: Niveau]; recharger: [] }>()
const { t } = useI18n()
const schemas = useApiSchemas()
const { traduire } = useEnvoi()
const e = useEditeurSchema(props.vue, props.niveau, (d) =>
  schemas.proposerMiseEnPageSchema({ initiative: props.initiative, niveau: props.niveau, contenu: d.contenu, ...(d.consigne === '' ? {} : { consigne: d.consigne }), ...(d.precedente === null ? {} : { precedente: d.precedente }) }))
const erreurIa = ref('')
const imp = useImportSchema(e, props.initiative, props.niveau)
const boutonImport = ref<HTMLButtonElement | null>(null)
// Panneau d'import refermé (Fermer, Appliquer, Refuser) : le focus revient au bouton qui l'a ouvert.
watch(() => imp.actif.value, (ouvert, avant) => { if (avant && !ouvert) void nextTick(() => boutonImport.value?.focus()) })
/** Annonce (région `status`) de la proposition reçue, pour qui ne voit pas le panneau apparaître. */
const annonceImport = computed(() => {
  const p = imp.proposition.value
  return p === null ? '' : t('schemas.editeur.import.annonce', { boites: p.resultat.contenu.elements.length, flux: p.resultat.contenu.relations.length })
})

const { calque, donnees, lireParc, choisir: choisirCalque } = useCalquesSchema()
const zoom = ref(1)
/** Niveau demandé tant que des modifications non enregistrées attendent la confirmation d'abandon. */
const niveauDemande = ref<Niveau | null>(null)
const demanderNiveau = (n: Niveau): void => {
  if (e.modifie.value) niveauDemande.value = n
  else emit('niveau', n)
}
const abandonner = (): void => {
  const n = niveauDemande.value
  niveauDemande.value = null
  if (n !== null) emit('niveau', n)
}
const consigne = ref('')
const toile = ref<InstanceType<typeof EditeurSchemaToile> | null>(null)
const recherche = ref('')
const defile = ref<HTMLElement | null>(null)

const chargerCalque = (c: Calque): Promise<void> => choisirCalque(c, applicationsLiees(e.courant.value))

// Sur la face cible, l'écart (celui du serveur, ou l'aperçu de ce qui n'est pas encore enregistré) dit quoi dessiner en « Retiré » et « Nouveau ».
const surCible = computed(() => (e.face.value === 'cible' ? e.ecart.value : null))
const retires = computed(() => {
  const cles = new Set(surCible.value?.boitesRetirees.map((b) => b.cle))
  return e.actuel.value.elements.filter((a) => cles.has(a.cle))
})
const fluxRetires = computed(() => surCible.value?.fluxRetires ?? [])
const ajoutes = computed(() => new Set(surCible.value?.boitesAjoutees.map((b) => b.cle)))

const messages = computed(() => e.erreurs.value.map((c) => t(`schemas.editeur.erreur.${c}`)))
const enregistrer = (): void => { if (e.erreurs.value.length === 0 && e.modifie.value) emit('enregistrer', e.aEnregistrer()) }
const ajouterReference = (r: Reference): void => {
  e.ajouterBoite(props.niveau === 'c2' ? 'application' : 'externe', { nom: r.titre, application: r.id })
  recherche.value = ''
}
const proposerIa = async (): Promise<void> => {
  const echec = await e.proposerMiseEnPage(consigne.value)
  erreurIa.value = echec === null ? '' : traduire(echec)
}
const choisir = (sel: Selection): void => { e.selection.value = sel }

const exporter = (): void => {
  if (toile.value?.svg) exporterSvg(toile.value.svg, props.vue.source.titre)
}
const clavier = (ev: KeyboardEvent): void => {
  if ((ev.ctrlKey || ev.metaKey) && ev.key === 'z') { ev.preventDefault(); if (ev.shiftKey) e.retablir(); else e.annuler() }
}
let ajusteDeja = false
const largeurDe = (els: readonly { x: number }[]): number => Math.max(960, ...els.map((x) => x.x + LARGEUR + 80))
const ajuster = (): void => {
  // Un schéma dessiné par le serveur en une seule rangée serait trop petit : on le range par zones avant d'ajuster.
  // Un schéma servi sans position (généré) et trop large pour la fenêtre reçoit la mise en page classique, sans compter comme une modification.
  if (!ajusteDeja && e.sansPosition && largeurDe(e.courant.value.elements) > (defile.value?.clientWidth ?? 0)) e.placerParDefaut(miseEnPage(props.niveau, e.actuel.value))
  ajusteDeja = true
  const largeur = Math.max(960, ...e.courant.value.elements.map((x) => x.x + LARGEUR + 80))
  const dispo = defile.value?.clientWidth ?? 0
  // Jamais sous 80 % : en dessous, le texte des boîtes n'est plus lisible (on défile plutôt).
  zoom.value = dispo > 0 && dispo < largeur ? Math.max(0.8, Math.floor((dispo / largeur) * 10) / 10) : 1
  void nextTick(majVue)
}
const vueZone = ref({ x: 0, y: 0, l: 0, h: 0 })
const majVue = (): void => {
  const d = defile.value
  if (d === null) return
  vueZone.value = { x: d.scrollLeft / zoom.value, y: d.scrollTop / zoom.value, l: d.clientWidth / zoom.value, h: d.clientHeight / zoom.value }
}
onMounted(() => { ajuster(); void lireParc().catch(() => undefined); void imp.chargerEtat() })
watch(zoom, () => void nextTick(majVue))
const mini = computed(() => {
  const els = e.courant.value.elements
  const l = Math.max(960, ...els.map((x) => x.x + LARGEUR + 80))
  const h = Math.max(620, ...els.map((x) => x.y + HAUTEUR + 80))
  return { l, h }
})
</script>

<template>
  <section
    class="editeur"
    :aria-label="t('schemas.editeur.titre')"
    @keydown="clavier"
  >
    <header class="entete">
      <h2>
        {{ initiative }}{{ titreInitiative === '' ? '' : ` · ${titreInitiative}` }}
        <small>{{ t('schemas.editeur.fil') }}</small>
      </h2>
      <div
        class="niveaux"
        role="tablist"
        :aria-label="t('schemas.editeur.niveaux')"
      >
        <button
          v-for="n in NIVEAUX_SCHEMA"
          :key="n"
          type="button"
          role="tab"
          :aria-selected="n === niveau"
          @click="n !== niveau && demanderNiveau(n)"
        >
          {{ t(`schemas.${n}.titre`) }}
        </button>
      </div>
      <p
        v-if="niveauDemande !== null"
        class="confirmation"
        role="alertdialog"
        :aria-label="t('schemas.editeur.abandon_question')"
      >
        {{ t('schemas.editeur.abandon_question') }}
        <button
          type="button"
          class="danger"
          @click="abandonner"
        >
          {{ t('schemas.editeur.abandonner') }}
        </button>
        <button
          type="button"
          @click="niveauDemande = null"
        >
          {{ t('schemas.editeur.rester') }}
        </button>
      </p>
    </header>
    <div
      class="barre"
      role="toolbar"
      :aria-label="t('schemas.editeur.outils')"
    >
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
          v-for="c in (['aucun', 'time', 'criticite', 'fin_support'] as const)"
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
        type="button"
        class="bouton petit"
        :disabled="!e.peutAnnuler.value"
        @click="e.annuler()"
      >
        {{ t('schemas.editeur.annuler') }}
      </button>
      <button
        type="button"
        class="bouton petit"
        :disabled="!e.peutRetablir.value"
        @click="e.retablir()"
      >
        {{ t('schemas.editeur.retablir') }}
      </button>
      <button
        type="button"
        class="bouton petit"
        @click="e.miseEnPageClassique()"
      >
        {{ t('schemas.editeur.mise_en_page') }}
      </button>
      <button
        ref="boutonImport"
        type="button"
        class="bouton petit importer"
        :disabled="imp.assistantActif.value === false || imp.enCours.value || imp.proposition.value !== null"
        :title="imp.assistantActif.value === false ? t('schemas.editeur.import.bouton_inactif') : undefined"
        :aria-pressed="imp.ouvert.value"
        @click="imp.ouvert.value ? imp.fermer() : imp.ouvrir()"
      >
        {{ t('schemas.editeur.import.bouton') }}
      </button>
      <button
        type="button"
        class="bouton petit ia"
        :disabled="e.enCours.value"
        :aria-busy="e.enCours.value"
        @click="proposerIa"
      >
        {{ e.enCours.value ? t('schemas.editeur.ia.en_cours') : t('schemas.editeur.mise_en_page_ia') }}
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
        class="bouton petit"
        @click="emit('fermer')"
      >
        {{ t('schemas.editeur.fermer') }}
      </button>
      <button
        type="button"
        class="bouton petit principal"
        :disabled="occupe || e.erreurs.value.length > 0 || !e.modifie.value"
        @click="enregistrer"
      >
        {{ occupe ? t('action.envoi') : t('schemas.editeur.enregistrer') }}
      </button>
    </div>
    <ul
      v-if="messages.length > 0 && e.modifie.value"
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
      v-if="erreurIa && !e.proposition.value"
      role="alert"
      class="erreurs"
    >
      {{ erreurIa }}
    </p>

    <div class="corps">
      <div class="palette">
        <h4>{{ t('schemas.editeur.ajouter_boite') }}</h4>
        <button
          v-for="x in TYPES_PALETTE[niveau]"
          :key="x"
          type="button"
          :class="['entree', `entree--${x}`]"
          @click="e.ajouterBoite(x)"
        >
          <i aria-hidden="true" />{{ t(`schemas.type.${x}`) }}
        </button>
        <p class="aide">
          {{ t('schemas.editeur.palette_aide') }}
        </p>
        <h4>{{ t('schemas.editeur.depuis_referentiel') }}</h4>
        <RechercheApplication
          id="editeur-ref"
          v-model="recherche"
          :placeholder="t('schemas.editeur.recherche_placeholder')"
          :etiquette="t('schemas.editeur.recherche_nom')"
          :details="donnees"
          @choisi="ajouterReference"
        />
        <p class="aide">
          {{ t('schemas.editeur.referentiel_aide') }}
        </p>
      </div>
      <div class="zone">
        <div
          ref="defile"
          class="defile"
          @scroll="majVue"
        >
          <EditeurSchemaToile
            ref="toile"
            :etat="e.courant.value"
            :cadre="e.cadre.value"
            :selection="e.selection.value"
            :calque="calque"
            :donnees="donnees"
            :retires="retires"
            :flux-retires="fluxRetires"
            :ajoutes="ajoutes"
            :zoom="zoom"
            :titre="vue.source.titre"
            :systeme="titreInitiative"
            :lecture-seule="false"
            @choisir="choisir($event)"
            @commencer="e.marquer()"
            @deplacer="e.deplacer"
            @relier="e.proposerFlux"
            @supprimer="e.supprimerSelection()"
          />
        </div>
        <div
          class="zoom"
          role="group"
          :aria-label="t('schemas.editeur.zoom')"
        >
          <button
            type="button"
            :aria-label="t('schemas.editeur.zoom_moins')"
            @click="zoom = Math.max(0.5, Math.round((zoom - 0.1) * 10) / 10)"
          >
            {{ t('schemas.editeur.sym.moins') }}
          </button>
          <span>{{ Math.round(zoom * 100) }} %</span>
          <button
            type="button"
            :aria-label="t('schemas.editeur.zoom_plus')"
            @click="zoom = Math.min(2, Math.round((zoom + 0.1) * 10) / 10)"
          >
            {{ t('schemas.editeur.sym.plus') }}
          </button>
          <button
            type="button"
            :aria-label="t('schemas.editeur.zoom_ajuste')"
            @click="ajuster()"
          >
            {{ t('schemas.editeur.sym.ajuste') }}
          </button>
        </div>
        <svg
          class="mini"
          aria-hidden="true"
          :viewBox="`0 0 ${String(mini.l)} ${String(mini.h)}`"
        >
          <rect
            v-for="x in e.courant.value.elements"
            :key="x.cle"
            :x="x.x"
            :y="x.y"
            :width="LARGEUR"
            :height="HAUTEUR"
            rx="10"
          />
          <rect
            class="cadre-vue"
            :x="vueZone.x"
            :y="vueZone.y"
            :width="Math.min(vueZone.l, mini.l)"
            :height="Math.min(vueZone.h, mini.h)"
          />
        </svg>
      </div>
      <p
        class="visuel-cache"
        role="status"
      >
        {{ annonceImport }}
      </p>
      <EditeurSchemaImportProposition
        v-if="imp.proposition.value"
        :import="imp"
        :niveau="niveau"
        :face="e.face.value"
      />
      <EditeurSchemaImport
        v-else-if="imp.ouvert.value"
        :import="imp"
        :niveau="niveau"
        :face="e.face.value"
      />
      <EditeurSchemaPanneau
        v-else
        v-model:consigne="consigne"
        :editeur="e"
        :niveau="niveau"
        :meta="meta"
        :calque="calque"
        :details="donnees"
        :erreur-ia="erreurIa"
        @autre="proposerIa"
      />
    </div>
  </section>
</template>

<style scoped>
.editeur { display: grid; gap: 0.5rem; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.entete h2 { margin: 0 0 0.5rem; font-size: 1.35rem; }
.entete small { margin-inline-start: 0.6rem; font-size: 0.9rem; font-weight: 400; color: var(--texte-secondaire); }
.niveaux { display: flex; gap: 0.25rem; border-bottom: 1px solid var(--bordure); }
.niveaux button { font: inherit; padding: 0.5rem 1.1rem; border: 1px solid transparent; border-bottom: 0; border-radius: var(--rayon-petit) var(--rayon-petit) 0 0; background: none; color: var(--texte-secondaire); cursor: pointer; }
.niveaux button[aria-selected='true'] { background: var(--surface); border-color: var(--bordure); color: var(--texte); font-weight: 700; margin-bottom: -1px; }
.confirmation { display: flex; align-items: center; gap: 0.5rem; margin: 0.5rem 0 0; padding: 0.5rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); }
.confirmation button { font: inherit; padding: 0.25rem 0.8rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.confirmation .danger { color: var(--texte-ecart); }
.barre { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; padding: 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon) var(--rayon) 0 0; background: var(--surface); }
.espace { flex: 1; }
.etiq { color: var(--texte-secondaire); font-size: 0.875rem; }
.segments { display: inline-flex; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); overflow: hidden; }
.segments button { font: inherit; font-size: 0.875rem; padding: 0.25rem 0.7rem; border: 0; background: var(--surface); color: var(--texte); cursor: pointer; }
.segments button[aria-pressed='true'] { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.importer, .ia { border-color: var(--statut-nuance); color: var(--statut-nuance); font-weight: 600; }
.bandeau { margin: 0; padding: 0.4rem 0.75rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 16%, var(--surface)); font-size: 0.875rem; }
.erreurs { margin: 0; padding: 0.4rem 0.75rem 0.4rem 1.75rem; color: var(--texte-ecart); font-size: 0.875rem; }
.corps { display: grid; grid-template-columns: 12.5rem minmax(0, 1fr) 18.5rem; min-height: 40rem; border: 1px solid var(--bordure); border-top: 0; border-radius: 0 0 var(--rayon) var(--rayon); background: var(--surface); }
.palette { min-width: 0; overflow: hidden; display: grid; grid-template-columns: minmax(0, 1fr); align-content: start; gap: 0.5rem; padding: 0.75rem; border-inline-end: 1px solid var(--bordure); font-size: 0.875rem; }
.palette h4 { margin: 0; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); }
.entree { box-sizing: border-box; width: 100%; display: flex; align-items: center; gap: 0.6rem; font: inherit; padding: 0.4rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; text-align: start; }
.entree:hover { border-color: var(--couleur-accent); background: var(--surface-douce); }
.entree i { width: 1.4rem; height: 1rem; border: 1.5px solid var(--couleur-accent); border-radius: 4px; background: var(--surface-douce); }
.entree--application i { background: var(--couleur-accent); }
.entree--composant i { background: color-mix(in srgb, var(--couleur-accent) 70%, var(--surface)); }
.entree--externe i { border-color: var(--texte-secondaire); background: var(--surface-douce); }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.8125rem; }
.zone { position: relative; min-width: 0; background-image: radial-gradient(var(--bordure) 1px, transparent 1px); background-size: 20px 20px; }
.defile { overflow: auto; max-height: 44rem; height: 100%; }
.zoom { position: absolute; left: 0.75rem; bottom: 0.75rem; display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.15rem 0.35rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface); font-size: 0.875rem; }
.zoom button { font: inherit; border: 0; background: none; padding: 0.15rem 0.45rem; cursor: pointer; color: var(--texte); }
.mini { position: absolute; right: 0.75rem; bottom: 0.75rem; width: 9rem; height: 5.5rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface-douce); pointer-events: none; }
.mini rect { fill: var(--couleur-accent); opacity: 0.55; }
.mini .cadre-vue { fill: none; stroke: var(--texte); stroke-width: 14; opacity: 1; }
@media (max-width: 1100px) { .corps { grid-template-columns: 1fr; } .palette, .zone { border-inline-end: 0; } }
</style>
