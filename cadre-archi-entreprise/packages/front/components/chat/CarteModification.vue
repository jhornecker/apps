<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ValeurSaisie from '~/components/chat/ValeurSaisie.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { PropositionVueApi, SignalSaisieApi } from '~/utils/chat'
import { cleOui, libelleChampSaisie, parametresSignal, raisonEchec, type FormateurSaisie } from '~/utils/saisie'

/**
 * Carte de reformulation d'une modification (RG-MOD-06, maquette « assistant-saisie ») : l'objet nommé, le tableau champ / avant / après,
 * les alertes (comme à l'écran, elles ne bloquent pas), puis « Oui, enregistrer » et « Corriger ». Tout vient du serveur (lignes, alertes, bilan) ;
 * aucun droit ni règle ici. « Corriger » n'appelle rien : il rend le focus à la saisie (la correction se dit dans le chat).
 */
const props = defineProps<{ proposition: PropositionVueApi; occupe: boolean }>()
const emit = defineEmits<{ confirmer: []; corriger: [] }>()
const { t, te, n, d } = useI18n()
const { libelle, charger: chargerParametrage } = useParametrage()
const aide = ref(false)

const m = computed(() => props.proposition.modification)
const f = computed<FormateurSaisie>(() => ({ t: (c, p) => t(c, p ?? {}), te, n, d, portefeuille: libelle }))
const enAttente = computed(() => props.proposition.statut === 'en_attente' && props.proposition.jeton !== null)
const terminee = computed(() => props.proposition.statut === 'executee')
const colonnes = computed<Colonne[]>(() => [
  { cle: 'champ', libelle: t('chat.modification.colonne.champ'), tri: false, entete: true },
  { cle: 'avant', libelle: t('chat.modification.colonne.avant'), tri: false },
  { cle: 'apres', libelle: t('chat.modification.colonne.apres'), tri: false },
])
const lignes = computed(() => (m.value?.lignes ?? []).map((l) => ({ cle: l.champ, champ: libelleChampSaisie(l.champ, f.value), avant: l.avant, apres: l.apres, derive: l.derive })))
const texteSignal = (s: SignalSaisieApi): string => t(`chat.modification.signal.${s.code}`, parametresSignal(s.parametres, f.value))
const infos = computed(() => [...(m.value?.infos ?? []), ...(props.proposition.fondeeSurDonnees ? [{ code: 'fondee_sur_donnees', parametres: {} }] : [])])
const bilan = computed(() => (m.value?.bilan ?? []).map((b) => ({
  commande: te(`historique.action.${b.commande}`) ? t(`historique.action.${b.commande}`) : b.commande,
  statut: b.statut,
  texte: t(`chat.modification.bilan.${b.statut}`, { raison: raisonEchec(b.erreur, f.value) }),
})))
const corriger = (): void => {
  aide.value = true
  emit('corriger')
}
onMounted(() => {
  const params = [...(m.value?.lignes ?? []).map((l) => l.champ), ...(m.value?.alertes ?? []).concat(m.value?.infos ?? []).flatMap((s) => Object.keys(s.parametres))]
  if (params.includes('portefeuille')) void chargerParametrage()
})
</script>

<template>
  <section
    v-if="m !== null"
    class="modification"
    :class="[proposition.statut, { ok: terminee }]"
    :aria-label="t('chat.modification.titre')"
  >
    <div class="tete">
      <h4>{{ t('chat.modification.titre') }}</h4>
      <span class="etat">{{ t(`chat.modification.etat.${proposition.statut}`) }}</span>
    </div>
    <p class="nom">
      <span class="type">{{ t(`fiche.type.${m.type}`) }}</span>
      <IdLink
        :id="m.cible"
        :titre="m.titre"
        en-ligne
      />
    </p>
    <Tableau
      class="avap"
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="cle"
      dense
    >
      <template #cell-champ="{ ligne }">
        {{ ligne['champ'] }}
        <small
          v-if="ligne['derive']"
          class="derive"
        >{{ t('chat.modification.derive') }}</small>
      </template>
      <template #cell-avant="{ ligne }">
        <span class="av">
          <ValeurSaisie
            :valeur="ligne['avant'] as never"
            :champ="String(ligne['cle'])"
            :type="m.type"
          />
        </span>
      </template>
      <template #cell-apres="{ ligne }">
        <strong class="ap">
          <ValeurSaisie
            :valeur="ligne['apres'] as never"
            :champ="String(ligne['cle'])"
            :type="m.type"
          />
        </strong>
      </template>
    </Tableau>
    <ul
      v-if="m.alertes.length > 0"
      class="alertes"
      :aria-label="t('chat.modification.alertes')"
    >
      <li
        v-for="(s, i) in m.alertes"
        :key="`a${i}`"
      >
        {{ texteSignal(s) }}
      </li>
    </ul>
    <ul
      v-if="infos.length > 0"
      class="infos"
      :aria-label="t('chat.modification.infos')"
    >
      <li
        v-for="(s, i) in infos"
        :key="`i${i}`"
      >
        {{ texteSignal(s) }}
      </li>
    </ul>
    <ul
      v-if="bilan.length > 0"
      class="bilan"
    >
      <li
        v-for="(b, i) in bilan"
        :key="i"
        :class="b.statut"
      >
        <strong>{{ b.commande }}</strong> {{ t('budget.symbole.point') }} {{ b.texte }}
      </li>
    </ul>
    <div
      v-if="enAttente"
      class="actions"
    >
      <button
        type="button"
        class="principal"
        :disabled="occupe"
        @click="emit('confirmer')"
      >
        {{ occupe ? t('chat.synthese.en_cours') : t(cleOui(m)) }}
      </button>
      <button
        type="button"
        :disabled="occupe"
        aria-describedby="aide-corriger"
        @click="corriger"
      >
        {{ t('chat.modification.corriger') }}
      </button>
      <span
        v-if="aide"
        id="aide-corriger"
        class="note"
      >{{ t('chat.modification.corriger_aide') }}</span>
    </div>
  </section>
</template>

<style scoped>
.modification { margin-top: 0.55rem; padding: 0.75rem 0.9rem; border-radius: var(--rayon); border: 1px solid color-mix(in srgb, var(--couleur-accent) 40%, var(--bordure)); background: var(--surface); display: grid; gap: 0.55rem; min-width: 0; }
.modification.ok { border-color: color-mix(in srgb, var(--statut-conforme) 55%, var(--bordure)); }
.modification.echec { border-color: color-mix(in srgb, var(--statut-ecart) 50%, var(--bordure)); }
.modification.annulee, .modification.remplacee, .modification.expiree { opacity: 0.7; }
.tete { display: flex; align-items: baseline; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; }
h4 { margin: 0; font-size: 0.92rem; }
.etat { font-size: 0.74rem; padding: 0.1rem 0.55rem; border-radius: 999px; border: 1px solid var(--bordure); background: var(--surface-douce); }
.ok .etat { border-color: var(--statut-conforme); }
.echec .etat { border-color: var(--statut-ecart); }
.nom { margin: 0; font-size: 0.9rem; }
.type { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); margin-right: 0.35rem; }
.avap { width: 100%; }
.avap :deep(th) { white-space: nowrap; }
.avap .av { color: var(--texte-secondaire); }
.avap .ap { font-weight: 600; }
.derive { margin-left: 0.35rem; color: var(--texte-secondaire); font-weight: 400; font-size: 0.74rem; }
.alertes, .infos, .bilan { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.25rem; font-size: 0.8rem; }
.alertes li { padding: 0.3rem 0.55rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-attente) 50%, var(--bordure)); }
.infos li { color: var(--texte-secondaire); }
.bilan li { padding: 0.3rem 0.55rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); }
.bilan li.echec { background: color-mix(in srgb, var(--statut-ecart) 8%, var(--surface)); border-color: color-mix(in srgb, var(--statut-ecart) 35%, var(--bordure)); }
.bilan li.appliquee { border-color: color-mix(in srgb, var(--statut-conforme) 45%, var(--bordure)); }
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; padding-top: 0.45rem; border-top: 1px solid var(--bordure); }
.actions button { font: inherit; font-size: 0.88rem; padding: 0.4rem 0.95rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.actions button.principal { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); font-weight: 600; }
.actions button:disabled { opacity: 0.55; cursor: not-allowed; }
.actions button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.note { align-self: center; font-size: 0.76rem; color: var(--texte-secondaire); }
</style>
