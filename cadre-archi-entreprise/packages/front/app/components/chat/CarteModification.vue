<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import AppuiLigne from '~/components/chat/AppuiLigne.vue'
import PiedSaisie from '~/components/chat/PiedSaisie.vue'
import SourceCarte from '~/components/chat/SourceCarte.vue'
import SourceEntete from '~/components/chat/SourceEntete.vue'
import ValeurSaisie from '~/components/chat/ValeurSaisie.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { AppuiSaisieApi, PropositionVueApi } from '~/utils/chat'
import { cleOui, libelleChampSaisie, texteSignal, type FormateurSaisie } from '~/utils/saisie'
import { texteNonTrouves } from '~/utils/source'

/**
 * Carte de reformulation d'une modification (RG-MOD-06, maquette « assistant-saisie ») : l'objet nommé, le tableau champ / avant / après,
 * les alertes (comme à l'écran, elles ne bloquent pas), puis « Oui, enregistrer » et « Corriger ». Tout vient du serveur (lignes, alertes, bilan) ;
 * aucun droit ni règle ici. « Corriger » n'appelle rien : il rend le focus à la saisie (la correction se dit dans le chat).
 */
const props = defineProps<{ proposition: PropositionVueApi; occupe: boolean }>()
const emit = defineEmits<{ confirmer: []; corriger: [] }>()
const { t, te, n, d } = useI18n()
const { libelle, charger: chargerParametrage } = useParametrage()

const m = computed(() => props.proposition.modification)
const f = computed<FormateurSaisie>(() => ({ t: (c, p) => t(c, p ?? {}), te, n, d, portefeuille: libelle }))
/** Une contradiction attend la réponse de l'utilisateur dans le fil : le serveur la pose avant la carte, mais une carte qui en porte une ne se confirme pas (« oui » et « corriger » masqués). */
const contradictionEnAttente = computed(() => props.proposition.statut === 'en_attente' && (m.value?.source?.contradictions.length ?? 0) > 0)
const enAttente = computed(() => props.proposition.statut === 'en_attente' && props.proposition.jeton !== null && !contradictionEnAttente.value)
const terminee = computed(() => props.proposition.statut === 'executee')
const colonnes = computed<Colonne[]>(() => [
  { cle: 'champ', libelle: t('chat.modification.colonne.champ'), tri: false, entete: true },
  { cle: 'avant', libelle: t('chat.modification.colonne.avant'), tri: false },
  { cle: 'apres', libelle: t('chat.modification.colonne.apres'), tri: false },
])
const lignes = computed(() => (m.value?.lignes ?? []).map((l) => ({ cle: l.champ, champ: libelleChampSaisie(l.champ, f.value), avant: l.avant, apres: l.apres, derive: l.derive, appui: l.appui, note: l.note === null ? null : texteSignal(l.note, m.value?.type ?? '', f.value, l.champ) })))
const infos = computed(() => [...(m.value?.infos ?? []), ...(props.proposition.fondeeSurDonnees ? [{ code: 'fondee_sur_donnees', parametres: {} }] : [])])
const source = computed(() => m.value?.source ?? null)
/** Titre selon la source (texte collé, document, Qualification) ; sans source, celui de la modification par consigne. */
const titre = computed(() => (source.value === null ? t('chat.modification.titre') : t(`chat.source.titre.${source.value.genre}`, { nom: source.value.nom ?? '' })))
/** Une contradiction attend la réponse de l'utilisateur dans le fil : l'état le dit à la place de « votre oui ». */
const etat = computed(() => (contradictionEnAttente.value ? t('chat.source.etat_reponse') : t(`chat.modification.etat.${props.proposition.statut}`)))
const notes = computed(() => (source.value === null ? [] : [texteNonTrouves(source.value, f.value)].filter((x): x is string => x !== null)))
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
    :aria-label="titre"
  >
    <div class="tete">
      <h4>{{ titre }}</h4>
      <span class="etat">{{ etat }}</span>
    </div>
    <p class="nom">
      <span class="type">{{ t(`fiche.type.${m.type}`) }}</span>
      <IdLink
        :id="m.cible"
        :titre="m.titre"
        en-ligne
      />
    </p>
    <SourceEntete
      v-if="source !== null"
      :source="source"
    />
    <Tableau
      class="avap"
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="cle"
      :classe-ligne="(l) => (l['appui'] !== null && (l['appui'] as AppuiSaisieApi | null)?.remplace === true ? 'remplace' : undefined)"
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
        <AppuiLigne
          v-if="ligne['appui']"
          :appui="ligne['appui'] as never"
        />
        <small
          v-if="ligne['note']"
          class="note-ligne"
        >{{ ligne['note'] }}</small>
      </template>
    </Tableau>
    <SourceCarte
      v-if="source !== null"
      :source="source"
    />
    <PiedSaisie
      :alertes="m.alertes"
      :infos="infos"
      :notes="notes"
      :prealables="proposition.prealables"
      :bilan="m.bilan"
      :en-attente="enAttente"
      :occupe="occupe"
      :libelle-oui="t(cleOui(m))"
      :type="m.type"
      :identifiant="proposition.id"
      @confirmer="emit('confirmer')"
      @corriger="emit('corriger')"
    />
  </section>
</template>

<style scoped>
.modification { margin-top: 0.55rem; padding: 0.75rem 0.9rem; border-radius: var(--rayon); border: 1px solid color-mix(in srgb, var(--couleur-accent) 40%, var(--bordure)); background: var(--surface); display: grid; gap: 0.55rem; min-width: 0; }
@media (max-width: 56.25rem) { .modification { grid-template-columns: minmax(0, 1fr); } }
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
.avap :deep(tr.remplace > *) { background: var(--appui-remplace-fond); }
.avap :deep(tr.remplace > :first-child) { box-shadow: inset 3px 0 0 var(--appui-remplace-trait); }
.avap .av { color: var(--texte-secondaire); }
.avap .ap { font-weight: 600; }
.note-ligne { display: block; color: var(--texte-secondaire); font-style: italic; font-size: 0.74rem; }
.derive { margin-left: 0.35rem; color: var(--texte-secondaire); font-weight: 400; font-size: 0.74rem; }
</style>
