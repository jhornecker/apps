<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AdequationTechniqueApi } from '~/api/adequation.types'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import SchemaApplicationEditeur from '~/components/notation/SchemaApplicationEditeur.vue'
import VueSchema from '~/components/schemas/VueSchema.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useSchemaApplication } from '~/composables/useSchemaApplication'
import { useFormat } from '~/composables/useFormat'
import type { NomsApi } from '~/utils/personnes'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'

/**
 * Schémas C1 et C2 portés par l'application (UX-E19) : deux sous-onglets, un schéma à la fois sur toute la largeur, « Ouvrir en grand » en plein écran, export en slide.
 * Dessinés par `VueSchema` (la toile de l'éditeur C1/C2 en lecture, UX-E22-F06) à partir de la disposition du serveur : le schéma enregistré sur l'application
 * s'il existe (UX-E22-F08, « Modifier le schéma », droit d'architecte servi par `gestes.schema`), sinon celui calculé du graphe ; l'export en slide suit la même règle, côté serveur. L'état du graphe (brouillon ou validé), ses contradictions ouvertes et
 * « Valider le schéma » sont des commandes immédiates, hors du brouillon de l'onglet : la fiche se relit ensuite.
 */
const props = defineProps<{
  id: string; /** Nom de l'application : écrit sur le cadre « Système étudié ». */ nom?: string; graphe: AdequationTechniqueApi['graphe']; gestes: AdequationTechniqueApi['gestes']
  /** Noms des auteurs cités (annuaire), pour « Dernière version ». */ noms?: NomsApi
}>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApiNotation()
const { envoi, erreur, executer } = useEnvoi()
const niveau = ref<'c1' | 'c2'>('c1')
const options = computed(() => (['c1', 'c2'] as const).map((n) => ({ cle: n, libelle: t(`adequation.schemas.${n}`) })))
/** Schéma modifiable de l'application (UX-E22-F08) : l'enregistré s'il existe, sinon le calculé du référentiel ; une écriture relit la fiche. */
const schema = useSchemaApplication(props.id, () => props.nom ?? '', () => props.graphe, () => niveau.value, () => props.noms, () => emit('change'))
const disposition = schema.disposition
const edition = ref(false)
const traits = computed(() => (schema.modifie.value ? null : props.graphe.traits[niveau.value]))
const grand = ref(false)
const info = ref('')

const contradictions = computed(() => props.graphe.graphe.contradictions)
const ouvertes = computed(() => contradictions.value.filter((c) => props.graphe.contradictionsOuvertes.includes(c.cle)))
const valider = async (): Promise<void> => {
  if (await executer(() => api.validerGrapheApplication({ id: props.id }))) emit('change')
}
const trancher = async (cle: string, issue: 'retenue' | 'ignoree', retenue: number | null = null): Promise<void> => {
  if (await executer(() => api.trancherContradictionApplication({ id: props.id, cle, issue, retenue }))) emit('change')
}
const exporter = async (): Promise<void> => {
  info.value = ''
  await executer(async () => {
    const f = await api.exporterSchemaApplication({ id: props.id, niveau: niveau.value })
    declencherTelechargement(f.nom, f.type, octetsDepuisBase64(f.contenuBase64))
    info.value = t('adequation.schemas.exporte', { nom: f.nom })
  })
}
</script>

<template>
  <Carte :titre="t('adequation.schemas.titre')">
    <template #action>
      <span class="actions">
        <InterrupteurChoix
          v-model="niveau"
          :options="options"
          :etiquette="t('adequation.schemas.etiquette')"
        />
        <button
          type="button"
          class="bouton petit"
          :disabled="!disposition"
          @click="grand = true"
        >
          {{ t('adequation.symbole.agrandir') }} {{ t('adequation.schemas.grand') }}
        </button>
        <button
          v-if="gestes.schema.permis"
          type="button"
          class="bouton petit principal"
          :disabled="!disposition"
          @click="edition = true"
        >
          {{ t('adequation.schemas.modifier') }}
        </button>
        <BoutonGeste
          :geste="gestes.exporter"
          :libelle="t('adequation.schemas.slide')"
          :occupe="envoi || !disposition"
          export-pptx
          @clic="exporter"
        />
      </span>
    </template>
    <p class="discret">
      {{ t('adequation.schemas.aide') }}
    </p>
    <div
      v-if="disposition"
      class="dessin"
    >
      <VueSchema
        :disposition="disposition"
        :titre="t(`adequation.schemas.${niveau}`)"
        :systeme="nom ?? ''"
        :traits="traits"
      />
    </div>
    <EtatVide
      v-else
      :titre="t('adequation.schemas.vide')"
      :texte="t('adequation.schemas.vide_texte')"
    />
    <div
      v-if="schema.absents.value.length > 0 && gestes.schema.permis"
      class="absents"
      role="status"
    >
      <span><strong>{{ t('adequation.schemas.absents', { n: schema.absents.value.length }, schema.absents.value.length) }}.</strong> {{ t('adequation.schemas.absents_aide') }}</span>
      <button
        type="button"
        class="bouton petit principal"
        :disabled="schema.occupe.value"
        @click="schema.ajouterAbsents()"
      >
        {{ t('adequation.schemas.ajouter_absents') }}
      </button>
    </div>
    <p
      v-if="schema.modifie.value"
      class="discret"
    >
      {{ t('adequation.schemas.version', { version: schema.version(niveau) }) }}
    </p>
    <MessageErreur
      v-if="!edition"
      :message="schema.erreur.value"
    />
    <div class="etat">
      <Pill
        :libelle="graphe.valide && graphe.graphe.valideLe ? t('adequation.schemas.etat_valide', { le: date(graphe.graphe.valideLe) }) : t('adequation.schemas.etat_brouillon')"
        :couleur="graphe.valide ? 'conforme' : 'brouillon'"
      />
      <BoutonGeste
        v-if="!graphe.valide"
        :geste="gestes.validerGraphe"
        :libelle="t('adequation.schemas.valider')"
        principal
        petit
        :occupe="envoi"
        @clic="valider"
      />
    </div>
    <ul
      v-if="ouvertes.length > 0"
      class="contradictions"
      :aria-label="t('adequation.schemas.contradictions')"
    >
      <li
        v-for="c in ouvertes"
        :key="c.cle"
      >
        <span class="sujet">{{ c.sujet }}</span>
        <span class="versions">
          <button
            v-for="(v, i) in c.versions"
            :key="i"
            type="button"
            class="bouton petit"
            :disabled="envoi || !gestes.graphe.permis"
            :title="v.extrait ?? undefined"
            @click="trancher(c.cle, 'retenue', i)"
          >
            {{ t('adequation.schemas.retenir', { source: v.source }) }}
          </button>
          <button
            type="button"
            class="bouton petit"
            :disabled="envoi || !gestes.graphe.permis"
            @click="trancher(c.cle, 'ignoree')"
          >
            {{ t('adequation.schemas.ignorer') }}
          </button>
        </span>
      </li>
    </ul>
    <MessageErreur :message="erreur" />
    <p
      v-if="info"
      role="status"
      class="discret"
    >
      {{ info }}
    </p>
    <p class="discret">
      {{ t('adequation.schemas.export_aide') }}
    </p>
    <SchemaApplicationEditeur
      v-if="edition"
      :id="id"
      :nom="nom ?? ''"
      :niveau="niveau"
      :schema="schema"
      @niveau="niveau = $event"
      @fermer="edition = false"
    />
    <Dialogue
      v-if="grand && disposition"
      :titre="`${t('adequation.schemas.titre')} · ${t(`adequation.schemas.${niveau}`)}`"
      variante="simple"
      largeur="plein"
      croix
      @ferme="grand = false"
    >
      <div class="dessin grand">
        <VueSchema
          :disposition="disposition"
          :titre="t(`adequation.schemas.${niveau}`)"
          :systeme="nom ?? ''"
          :traits="traits"
          plein
        />
      </div>
      <template #pied>
        <button
          type="button"
          class="bouton"
          @click="grand = false"
        >
          {{ t('adequation.schemas.fermer') }}
        </button>
      </template>
    </Dialogue>
  </Carte>
</template>

<style scoped>
.actions { display: inline-flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.discret { margin: 0 0 0.6rem; color: var(--texte-secondaire); font-size: 0.82rem; }
.dessin { max-width: 100%; margin-bottom: 0.7rem; }
.dessin.grand { flex: 1; min-height: 0; display: flex; flex-direction: column; margin-bottom: 0; }
.etat { display: flex; align-items: center; gap: 0.6rem; margin-bottom: 0.6rem; }
.contradictions { list-style: none; margin: 0 0 0.7rem; padding: 0; display: grid; gap: 0.4rem; font-size: 0.85rem; }
@media (max-width: 56.25rem) { .contradictions { grid-template-columns: minmax(0, 1fr); } }
.contradictions li { display: grid; gap: 0.4rem; padding: 0.45rem 0.7rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 6%, var(--surface)); }
@media (max-width: 56.25rem) { .contradictions li { grid-template-columns: minmax(0, 1fr); } }
.absents { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.6rem; margin-bottom: 0.7rem; padding: 0.5rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); font-size: 0.85rem; }
.versions { display: flex; flex-wrap: wrap; gap: 0.4rem; }
</style>
