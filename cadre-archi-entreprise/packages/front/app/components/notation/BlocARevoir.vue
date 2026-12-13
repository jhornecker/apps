<script setup lang="ts">
import { useApiNotation } from '~/api/notation'
import { useI18n } from 'vue-i18n'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import { useSignalRevue } from '~/composables/useSignalRevue'
import type { Geste, NotationApplication, SignalEcran } from '~/utils/notation'

/** Bloc « À revoir » (maquette 06) : signaux rendus par le serveur, revue planifiée, geste « Marquer comme revue ». Un signal, jamais un blocage. */
const props = defineProps<{
  application: string
  revue: NotationApplication['revue']
  signaux: readonly SignalEcran[]
  horizonMois: number
  geste: Geste
  /** Fiche d'adéquation (UX-E19) : date et auteur de la dernière mise à jour de l'onglet et délai conseillé en mois ; sans eux, le bloc garde sa forme d'origine. */
  maj?: { le: string; par: string } | null
  delaiMois?: number
}>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApiNotation()
const { envoi, erreur, executer } = useEnvoi()
const { texteSignal: texte } = useSignalRevue()
/** Prochaine mise à jour conseillée : la dernière + le délai réglé dans Paramétrage. */
const prochaine = (le: string): string => {
  const d = new Date(`${le}T00:00:00Z`)
  d.setUTCMonth(d.getUTCMonth() + (props.delaiMois ?? 12))
  return d.toISOString().slice(0, 10)
}
const marquer = async (): Promise<void> => {
  if (await executer(() => api.marquerNotationRevue({ id: props.application }))) emit('change')
}
</script>

<template>
  <Carte :titre="maj === undefined ? t('notation.revue.titre') : t('adequation.maj.titre')">
    <template
      v-if="maj === undefined"
      #action
    >
      <small class="sous">{{ t('notation.revue.sous') }}</small>
    </template>
    <div
      v-if="maj !== undefined"
      class="corps"
    >
      <dl class="maj">
        <dt>{{ t('adequation.maj.derniere') }}</dt>
        <dd>
          <b>{{ maj ? date(maj.le) : t('adequation.maj.jamais') }}</b>
          <small v-if="maj">{{ t('adequation.maj.par', { nom: maj.par }) }}</small>
        </dd>
        <dt>{{ t('adequation.maj.prochaine') }}</dt>
        <dd><b>{{ maj ? date(prochaine(maj.le)) : '—' }}</b></dd>
      </dl>
      <p class="discret">
        {{ t('adequation.maj.annuelle') }}
      </p>
      <p
        v-for="s in revue.aRevoir ? signaux : []"
        :key="`${s.motif}-${s.ref}`"
        class="signal-pastille"
      >
        <Pill
          :libelle="t('adequation.maj.a_revoir')"
          couleur="attente"
        /> {{ texte(s) }}
      </p>
      <BoutonGeste
        :geste="geste"
        :libelle="t('notation.revue.marquer')"
        :occupe="envoi"
        petit
        @clic="marquer"
      />
      <MessageErreur :message="erreur" />
    </div>
    <div
      v-else
      class="corps"
    >
      <p
        v-if="signaux.length > 0"
        class="evenements"
      >
        <b>{{ t('notation.revue.sur_evenement') }}</b> :
        <span
          v-for="s in signaux"
          :key="`${s.motif}-${s.ref}`"
          class="signal"
        >{{ texte(s) }}</span>
      </p>
      <p v-else-if="!revue.aRevoir">
        {{ t('notation.revue.aucun') }}
      </p>
      <p>
        <b>{{ t('notation.revue.planifiee') }}</b> :
        {{ revue.revueLe ? t('notation.revue.planifiee_texte', { le: date(revue.revueLe), prochaine: date(revue.prochaineRevue) }) : t('notation.revue.planifiee_jamais') }}
      </p>
      <p class="discret">
        {{ t('notation.revue.autres', { mois: horizonMois }) }}
      </p>
      <BoutonGeste
        :geste="geste"
        :libelle="t('notation.revue.marquer')"
        :occupe="envoi"
        petit
        @clic="marquer"
      />
      <MessageErreur :message="erreur" />
    </div>
  </Carte>
</template>

<style scoped>
.sous { color: var(--texte-secondaire); font-size: 0.85rem; }
.corps { display: grid; gap: 0.5rem; justify-items: start; font-size: 0.85rem; }
.corps p { margin: 0; }
.signal { display: block; }
.discret { color: var(--texte-secondaire); }
.maj { display: grid; grid-template-columns: 1fr auto; gap: 0.35rem 1rem; margin: 0; width: 100%; }
.maj dt { color: var(--texte); }
.maj dd { margin: 0; text-align: right; display: grid; }
.maj dd small { color: var(--texte-secondaire); }
.signal-pastille { display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; }
</style>
