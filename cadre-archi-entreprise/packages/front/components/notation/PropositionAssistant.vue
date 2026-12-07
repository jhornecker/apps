<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { Geste, PropositionNotationApi } from '~/utils/notation'

/**
 * Proposition de l'assistant sous un critère (UX-E10-F12, maquette 06) : la valeur proposée, le motif, les citations en infobulle et
 * l'effet sur la note proposée de l'axe (rendu par le serveur) ; « Retenir » et « Rejeter » partent aussitôt, puis la fiche se relit.
 * Retenue, rejetée ou déjà en place : une ligne d'état, sans geste.
 */
const props = defineProps<{ application: string; proposition: PropositionNotationApi | null; geste: Geste; libelleRetenir?: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApi()
const { envoi, erreur, executer } = useEnvoi()
const valeur = computed(() => {
  const p = props.proposition
  if (p === null) return ''
  const cle = `notation.niveau.${p.critere}.${String(p.valeur)}`
  return te(cle) ? t(cle) : String(p.valeur)
})
const critere = computed(() => (props.proposition === null ? '' : t(`notation.critere.${props.proposition.critere}`)))
const citations = computed(() => (props.proposition?.citations ?? []).map((c) => (c.repere
  ? t('assistant.preuve.citation', { source: c.source, repere: c.repere, extrait: c.extrait })
  : t('assistant.preuve.citation_sans_repere', { source: c.source, extrait: c.extrait }))))
const effet = computed(() => {
  const e = props.proposition?.effet ?? null
  if (e === null || e.note === null) return null
  return t(e.plafonnee ? 'assistant.proposition.effet_plafonnee' : 'assistant.proposition.effet', { axe: t(`notation.axe.${e.axe}`), note: e.note })
})
const ecrire = async (commande: string, corps: (p: PropositionNotationApi) => object): Promise<void> => {
  const p = props.proposition
  if (p !== null && await executer(() => api.ecrire(`commandes/${commande}`, 'POST', { id: props.application, ...corps(p) }))) emit('change')
}
const retenir = (): Promise<void> => ecrire('retenirPropositionsNotation', (p) => ({ criteres: [p.critere] }))
const rejeter = (): Promise<void> => ecrire('ecarterPropositionNotation', (p) => ({ critere: p.critere }))
</script>
<template>
  <div
    v-if="proposition"
    class="propose"
    :data-etat="proposition.etat"
  >
    <span class="prov">{{ t('assistant.pastille') }}</span>
    <span v-if="proposition.etat === 'retenue' || proposition.etat === 'ecartee'">{{ t(`assistant.proposition.${proposition.etat}`) }}</span>
    <i18n-t
      v-else
      :keypath="proposition.etat === 'deja' ? 'assistant.proposition.deja' : 'assistant.proposition.texte'"
      tag="span"
    >
      <template #valeur>
        <b>{{ valeur }}</b>
      </template>
      <template #motif>
        {{ proposition.motif }}
      </template>
    </i18n-t>
    <Infobulle
      v-if="citations.length > 0 && proposition.etat !== 'retenue' && proposition.etat !== 'ecartee'"
      :titre="t('assistant.preuve.titre')"
      :liste="citations"
    >
      <span class="preuve">{{ t('assistant.preuve.libelle') }}</span>
    </Infobulle>
    <small
      v-if="effet"
      class="effet"
    >{{ effet }}</small>
    <template v-if="proposition.etat === 'propose'">
      <span class="espace" />
      <BoutonGeste
        :geste="geste"
        :libelle="libelleRetenir ?? t('assistant.proposition.retenir')"
        :aria-label="t('assistant.proposition.retenir_aria', { critere })"
        principal
        petit
        :occupe="envoi"
        @clic="retenir"
      />
      <BoutonGeste
        :geste="geste"
        :libelle="t('assistant.proposition.rejeter')"
        :aria-label="t('assistant.proposition.rejeter_aria', { critere })"
        petit
        :occupe="envoi"
        @clic="rejeter"
      />
    </template>
    <MessageErreur :message="erreur" />
  </div>
</template>

<style scoped>
.propose { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; margin-top: 0.45rem; padding: 0.35rem 0.6rem; font-size: 0.82rem; background: color-mix(in srgb, var(--provenance-assistant-fond) 45%, var(--surface)); border: 1px solid color-mix(in srgb, var(--provenance-assistant-texte) 18%, var(--surface)); border-radius: var(--rayon-petit); }
.prov { flex: none; padding: 0.05rem 0.45rem; font-size: 0.72rem; font-weight: 600; color: var(--provenance-assistant-texte); background: var(--provenance-assistant-fond); border-radius: 999px; }
.preuve { color: var(--couleur-accent); font-size: 0.8rem; border-bottom: 1px dotted var(--couleur-accent); cursor: help; }
.effet { color: var(--texte-secondaire); }
.espace { flex: 1; }
</style>
