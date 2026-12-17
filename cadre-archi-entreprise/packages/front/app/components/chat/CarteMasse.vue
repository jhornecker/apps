<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import BilanMasse from '~/components/chat/BilanMasse.vue'
import PiedSaisie from '~/components/chat/PiedSaisie.vue'
import ResumeSource from '~/components/chat/ResumeSource.vue'
import SourceDetail from '~/components/chat/SourceDetail.vue'
import TelechargerArbitrage from '~/components/chat/TelechargerArbitrage.vue'
import TableauMasse from '~/components/chat/TableauMasse.vue'
import type { PropositionVueApi } from '~/utils/chat'
import { cleEtatMasse, infosMasse, phaseMasse, segmentDeMasse, texteConsigne, texteSegment, texteTotal, type FormateurMasse } from '~/utils/masse'
import { avecAlerteReelle, texteSignal } from '~/utils/saisie'
import { sourceDeMasse } from '~/utils/source-tableau'

/**
 * Carte d'une mise à jour en masse par segment (UX-E13-L4, F08, maquette scénarios 17 à 23) : en-tête et état, alertes agrégées en tête, segment dit en
 * clair, consigne, total, lignes (`TableauMasse`), puis « Oui, appliquer les n lignes » et « Corriger » (`PiedSaisie`). Après le « oui » : progression
 * puis bilan, « Arrêter » pendant l'application et « Reprendre » après un arrêt ou une interruption, ou si elle est orpheline (gestes servis, `BilanMasse`). Tout vient du serveur (segment, consigne, comptes, alertes, lignes,
 * bilan) : aucune règle, aucun total, aucun droit ici. « Corriger » n'appelle rien : il rend le focus à la saisie.
 */
const props = defineProps<{ proposition: PropositionVueApi; conversation: string; occupe: boolean }>()
const emit = defineEmits<{ confirmer: []; corriger: []; reprendre: []; arreter: [] }>()
const { t, te, n, d } = useI18n()
const { libelle, charger } = useParametrage()

const m = computed(() => props.proposition.masse)
const f = computed<FormateurMasse>(() => ({ t: (c, p) => t(c, p ?? {}), tp: (c, p, k) => t(c, p, k), te, n, d, portefeuille: libelle }))
const phase = computed(() => phaseMasse(props.proposition))
const segment = computed(() => (m.value === null ? null : segmentDeMasse(m.value)))
const source = computed(() => (m.value === null ? null : sourceDeMasse(m.value)))
const type = computed(() => segment.value?.segment.type ?? source.value?.type ?? '')
const termine = computed(() => props.proposition.statut === 'executee')
const enAttente = computed(() => phase.value === 'apercu' && props.proposition.jeton !== null && (m.value?.comptes.modifiees ?? 0) > 0)
const alertes = computed(() => (phase.value === 'apercu' ? (m.value?.alertes ?? []) : []))
const consigne = computed(() => (segment.value?.consigne ?? []).map((c) => ({ champ: c.champ, texte: texteConsigne(c, type.value, f.value) })))
const libelleOui = computed(() => {
  const quandMeme = avecAlerteReelle(m.value?.alertes ?? [])
  const nb = { n: n(m.value?.comptes.modifiees ?? 0, 'entier') }
  // Une masse venue d'un tableau dit toujours le nombre de lignes que le « oui » écrit ; avec une alerte, « quand même » (D-L5-8).
  if (source.value !== null) return t(quandMeme ? 'chat.masse.source.oui_quand_meme' : 'chat.masse.oui', nb)
  return quandMeme ? t('chat.masse.oui_quand_meme') : t('chat.masse.oui', nb)
})
onMounted(() => {
  if ((segment.value !== null && 'portefeuille' in segment.value.segment.filtres) || (source.value !== null && (m.value?.alertes.length ?? 0) > 0)) void charger()
})
</script>

<template>
  <section
    v-if="m !== null"
    class="masse"
    :class="[proposition.statut, { ok: termine }]"
    :aria-label="t('chat.masse.titre')"
  >
    <div class="tete">
      <h4>{{ t('chat.masse.titre') }}</h4>
      <span class="etat">{{ t(cleEtatMasse(proposition)) }}</span>
    </div>
    <ul
      v-if="alertes.length > 0 && source === null"
      class="alertes"
      :aria-label="t('chat.modification.alertes')"
    >
      <li
        v-for="(s, i) in alertes"
        :key="i"
      >
        {{ texteSignal(s, type, f) }}
      </li>
    </ul>
    <template v-if="source !== null && phase !== 'close'">
      <ResumeSource :source="source" />
      <ul
        v-if="alertes.length > 0"
        class="alertes"
        :aria-label="t('chat.modification.alertes')"
      >
        <li
          v-for="(s, i) in alertes"
          :key="i"
        >
          {{ texteSignal(s, type, f) }}
        </li>
      </ul>
    </template>
    <p
      v-else-if="source === null"
      class="segment"
    >
      {{ texteSegment(m, f) }}
    </p>
    <ul
      v-if="source === null"
      class="consigne"
    >
      <li
        v-for="c in consigne"
        :key="c.champ"
      >
        {{ c.texte }}
      </li>
    </ul>
    <BilanMasse
      v-if="phase === 'application' || phase === 'interrompue' || phase === 'bilan'"
      :proposition="proposition"
      :occupe="occupe"
      @reprendre="emit('reprendre')"
      @arreter="emit('arreter')"
    />
    <p
      v-else-if="source === null"
      class="total"
    >
      {{ texteTotal(m, f) }}
    </p>
    <template v-if="source !== null && phase !== 'close'">
      <!-- Source libre (maquette 24 à 28) : le « oui », puis le fichier à modifier (geste servi), puis le détail (replié si le serveur sert `resume`). -->
      <PiedSaisie
        v-if="phase === 'apercu'"
        :alertes="[]"
        :infos="infosMasse(m)"
        :prealables="proposition.prealables"
        :bilan="[]"
        :en-attente="enAttente"
        :occupe="occupe"
        :libelle-oui="libelleOui"
        :type="type"
        :identifiant="proposition.id"
        @confirmer="emit('confirmer')"
        @corriger="emit('corriger')"
      />
      <TelechargerArbitrage
        v-if="m.gestes.telecharger"
        :conversation="conversation"
        :proposition="proposition.id"
        :lignes="source.comptes.lignesFichier"
      />
      <details
        v-if="m.affichage === 'resume'"
        class="detail"
      >
        <summary>{{ t('chat.masse.voir_detail') }}</summary>
        <SourceDetail :source="source" />
        <TableauMasse
          :conversation="conversation"
          :proposition="proposition"
        />
      </details>
      <template v-else>
        <SourceDetail :source="source" />
        <TableauMasse
          :conversation="conversation"
          :proposition="proposition"
        />
      </template>
    </template>
    <template v-else>
      <details
        v-if="phase !== 'close' && m.affichage === 'resume'"
        class="detail"
      >
        <summary>{{ t('chat.masse.voir_detail') }}</summary>
        <TableauMasse
          :conversation="conversation"
          :proposition="proposition"
        />
      </details>
      <TableauMasse
        v-else-if="phase !== 'close'"
        :conversation="conversation"
        :proposition="proposition"
      />
      <PiedSaisie
        v-if="phase === 'apercu'"
        :alertes="[]"
        :infos="infosMasse(m)"
        :prealables="proposition.prealables"
        :bilan="[]"
        :en-attente="enAttente"
        :occupe="occupe"
        :libelle-oui="libelleOui"
        :type="type"
        :identifiant="proposition.id"
        @confirmer="emit('confirmer')"
        @corriger="emit('corriger')"
      />
    </template>
  </section>
</template>

<style scoped>
.detail > summary { cursor: pointer; font-weight: 600; font-size: 0.9rem; padding: 0.25rem 0; }
.detail[open] > summary { margin-bottom: 0.5rem; }
.masse { margin-top: 0.55rem; padding: 0.75rem 0.9rem; border-radius: var(--rayon); border: 1px solid color-mix(in srgb, var(--couleur-accent) 40%, var(--bordure)); background: var(--surface); display: grid; gap: 0.55rem; min-width: 0; }
@media (max-width: 56.25rem) { .masse { grid-template-columns: minmax(0, 1fr); } }
.masse.executee { border-color: color-mix(in srgb, var(--statut-conforme) 55%, var(--bordure)); }
.masse.echec { border-color: color-mix(in srgb, var(--statut-ecart) 50%, var(--bordure)); }
.masse.annulee, .masse.remplacee, .masse.expiree { opacity: 0.7; }
.tete { display: flex; align-items: baseline; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; }
h4 { margin: 0; font-size: 0.92rem; }
.etat { font-size: 0.74rem; padding: 0.1rem 0.55rem; border-radius: 999px; border: 1px solid var(--bordure); background: var(--surface-douce); }
.executee .etat { border-color: var(--statut-conforme); }
.echec .etat { border-color: var(--statut-ecart); }
p { margin: 0; }
.segment { font-size: 0.9rem; }
.consigne { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.15rem; font-size: 1.05rem; font-weight: 600; }
@media (max-width: 56.25rem) { .consigne { grid-template-columns: minmax(0, 1fr); } }
.total { font-size: 0.9rem; font-weight: 600; }
.alertes { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.25rem; font-size: 0.8rem; }
@media (max-width: 56.25rem) { .alertes { grid-template-columns: minmax(0, 1fr); } }
.alertes li { padding: 0.3rem 0.55rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-attente) 50%, var(--bordure)); }
</style>
