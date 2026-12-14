<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiNotation } from '~/api/notation'
import EditeurSchemaPanneau from '~/components/schemas/EditeurSchemaPanneau.vue'
import EditeurSchemaToile from '~/components/schemas/EditeurSchemaToile.vue'
import { useEditeurSchema, type Selection } from '~/composables/useEditeurSchema'
import type { Calque, DonneesCalque, EtatSchema } from '~/utils/editeur-schema'
import { CLE_CENTRE, circulationDe, enregistrerCirculation, habillageEtat, maitresDuGraphe, type DonneeMaitre, type Maitre, type RoleFlux } from '~/utils/donnees-maitres-simule'
import { exporterSvg } from '~/utils/exporter-svg'
import type { VueSchemaApi } from '~/utils/schemas'

/**
 * Graphe de circulation d'une donnée maître (UX-E23-F02, PNG 02 et 02b) : l'éditeur C1/C2 (même toile, même état, même panneau),
 * habillé (rôle des flux, marque des maîtres, boîtes claires). Le maître se coche à la main sur la boîte choisie (porteur, 14 décembre). SIMULÉ : l'enregistrement est gardé dans la session du navigateur,
 * rien ne part au serveur (F03). Le schéma cible reste en mémoire, comme dans l'éditeur des initiatives.
 */
const props = defineProps<{ donnee: DonneeMaitre }>()
const emit = defineEmits<{ maitres: [Maitre[]] }>()
const { t } = useI18n()
const notation = useApiNotation()
const role = (r: RoleFlux): string => t(`donnees_maitres.role.${r}`)

/** L'état de départ (enregistré pendant la session, sinon calculé) passe par la forme d'une vue de schéma, seule entrée de l'éditeur. */
const circulation = circulationDe(props.donnee, role, t('donnees_maitres.fiche.centre'))
const depart: EtatSchema = circulation.etat
const maitres = ref<string[]>([...circulation.maitres])
const vue: VueSchemaApi = {
  source: { niveau: 'c2', titre: props.donnee.nom, origine: 'manuel', genereLe: '', face: 'actuel', genese: null, revision: 0, elements: depart.elements.map(({ cle, nom, type, description, application, technologies, x, y }) => ({ cle, nom, type, description, application, technologies, x, y })), relations: depart.relations.map(({ de, vers, libelle, technologie, mode }) => ({ de, vers, libelle, technologie, mode })) },
  disposition: { largeur: 0, hauteur: 0, perimetre: null, liens: [], noeuds: depart.elements.map((x) => ({ cle: x.cle, nom: x.nom, type: x.type, description: x.description, technologies: x.technologies, application: x.application, interne: false, x: x.x, y: x.y, l: 0, h: 0 })) },
  pptx: null,
  fichierSource: { nom: '', chemin: '', ajoutePar: '', date: '' },
  revision: 0,
  derniereVersion: { genese: { origine: 'manuel', le: '' }, le: '', origine: 'manuel', par: '' },
  cible: null,
  ecart: null,
}
const e = useEditeurSchema(vue, 'c2')

const habillage = computed(() => habillageEtat(e.courant.value, maitres.value, {
  role, maitre: t('donnees_maitres.maitre.etiquette'), applications: (n) => t('donnees_maitres.fiche.nb_applications', { n }, n),
}))
const calque = ref<Calque>('aucun')
const donnees = ref<Record<string, DonneesCalque>>({})
const chargerCalque = async (c: Calque): Promise<void> => {
  calque.value = c
  if (c === 'aucun' || Object.keys(donnees.value).length > 0) return
  try {
    const parc = await notation.lireNotationParc({ requete: '' })
    for (const l of parc.lignes) donnees.value[l.application] = { fin: null, time: l.time.decide ?? l.time.propose, criticite: l.criticite, titre: l.titre }
  } catch {
    calque.value = 'aucun'
  }
}
/** Le graphe et les maîtres cochés, comparés à ce qui est gardé dans la session (l'éditeur ne suit que le graphe). */
const signature = (): string => JSON.stringify([e.actuel.value, [...maitres.value].sort()])
const enregistreSous = ref(signature())
const modifie = computed(() => signature() !== enregistreSous.value)
const consigne = ref('')
const enregistre = ref(false)
const choisir = (s: Selection): void => { e.selection.value = s }
const choisie = computed(() => {
  const s = e.selection.value
  return s?.genre === 'boite' && s.cle !== CLE_CENTRE && e.face.value === 'actuel' ? e.actuel.value.elements.find((x) => x.cle === s.cle) ?? null : null
})
const basculerMaitre = (cle: string): void => {
  maitres.value = maitres.value.includes(cle) ? maitres.value.filter((k) => k !== cle) : [...maitres.value, cle]
}
watch(() => maitresDuGraphe(e.actuel.value, maitres.value), (m) => emit('maitres', m), { immediate: true })
const enregistrer = (): void => {
  enregistrerCirculation(props.donnee.id, { etat: e.actuel.value, maitres: maitres.value })
  enregistreSous.value = signature()
  enregistre.value = true
}
const toile = ref<InstanceType<typeof EditeurSchemaToile> | null>(null)
const exporter = (): void => {
  if (toile.value?.svg) exporterSvg(toile.value.svg, props.donnee.nom)
}
const retires = computed(() => (e.face.value === 'cible' && e.cible.value ? e.actuel.value.elements.filter((a) => !e.cible.value?.elements.some((c) => c.cle === a.cle)) : []))
const ajoutes = computed(() => new Set<string>(e.face.value === 'cible' ? (e.ecart.value?.boitesAjoutees ?? []).map((b) => b.cle) : []))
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
        :title="t('donnees_maitres.fiche.enregistrer_aide')"
        :disabled="e.face.value === 'cible' || !modifie"
        @click="enregistrer"
      >
        {{ t('schemas.editeur.enregistrer') }}
      </button>
    </div>
    <p
      v-if="enregistre && !modifie"
      class="note"
      role="status"
    >
      {{ t('donnees_maitres.fiche.enregistre') }}
    </p>
    <div :class="['corps', { 'avec-panneau': e.selection.value !== null }]">
      <div class="palette">
        <h4>{{ t('schemas.editeur.ajouter_boite') }}</h4>
        <button
          v-for="x in (['application', 'externe'] as const)"
          :key="x"
          type="button"
          class="entree"
          @click="e.ajouterBoite(x)"
        >
          {{ t(`schemas.type.${x}`) }}
        </button>
        <p class="aide">
          {{ t('donnees_maitres.fiche.graphe_aide') }}
        </p>
        <label
          v-if="choisie"
          class="case-maitre"
        >
          <input
            type="checkbox"
            :checked="maitres.includes(choisie.cle)"
            @change="basculerMaitre(choisie.cle)"
          >
          {{ t('donnees_maitres.fiche.case_maitre', { nom: choisie.nom }) }}
        </label>
        <h4>{{ t('donnees_maitres.role.titre') }}</h4>
        <ul>
          <li
            v-for="r in (['cree', 'modifie', 'lit'] as const)"
            :key="r"
          >
            <i :class="['carre', r]" />{{ role(r) }}
          </li>
        </ul>
        <h4>{{ t('donnees_maitres.legende_maitre') }}</h4>
        <ul>
          <li><i class="carre unique" />{{ t('donnees_maitres.maitre.court_unique') }}</li>
          <li><i class="carre plusieurs" />{{ t('donnees_maitres.maitre.court_plusieurs') }}</li>
        </ul>
      </div>
      <div class="defile">
        <EditeurSchemaToile
          ref="toile"
          :etat="e.courant.value"
          :cadre="null"
          :selection="e.selection.value"
          :calque="calque"
          :donnees="donnees"
          :retires="retires"
          :flux-retires="[]"
          :ajoutes="ajoutes"
          :zoom="1"
          :titre="donnee.nom"
          systeme=""
          :lecture-seule="false"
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
.note { margin: 0; padding: 0.4rem 0.75rem; font-size: 0.875rem; color: var(--texte-secondaire); }
.corps { display: grid; grid-template-columns: 12.5rem minmax(0, 1fr); }
.corps.avec-panneau { grid-template-columns: 12.5rem minmax(0, 1fr) 18.5rem; }
.palette { display: grid; align-content: start; gap: 0.5rem; padding: 0.75rem; border-inline-end: 1px solid var(--bordure); font-size: 0.875rem; }
.palette h4 { margin: 0.25rem 0 0; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); }
.palette ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.35rem; }
.entree { font: inherit; padding: 0.4rem 0.6rem; border: 1px solid var(--bordure-controle, var(--bordure)); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; text-align: start; }
.entree:hover { border-color: var(--couleur-accent); }
.case-maitre { display: flex; gap: 0.4rem; align-items: flex-start; padding: 0.4rem 0.5rem; border: 1px solid var(--statut-conforme); border-radius: var(--rayon-petit); background: var(--surface-douce); cursor: pointer; }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.8125rem; }
.carre { display: inline-block; width: 0.7rem; height: 0.7rem; border-radius: 2px; margin-right: 0.45rem; vertical-align: -1px; }
.carre.cree { background: var(--statut-nuance); }
.carre.modifie { background: var(--statut-attente); }
.carre.lit { background: var(--couleur-accent); }
.carre.unique { background: var(--statut-conforme); }
.carre.plusieurs { background: var(--statut-attente); }
.defile { min-width: 0; overflow: auto; background-image: radial-gradient(var(--bordure) 1px, transparent 1px); background-size: 20px 20px; }
@media (max-width: 1100px) { .corps, .corps.avec-panneau { grid-template-columns: 1fr; } .palette { border-inline-end: 0; } }
</style>
