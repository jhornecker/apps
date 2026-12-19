<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import PiedSaisie from '~/components/chat/PiedSaisie.vue'
import ValeurSaisie from '~/components/chat/ValeurSaisie.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { ObjetCreeApi, PropositionVueApi } from '~/utils/chat'
import { estId } from '~/utils/ids'
import { avecAlerteReelle, libelleChampSaisie, texteSignal, type FormateurSaisie } from '~/utils/saisie'

/**
 * Carte de création alignée sur la modification (UX-E13-L2, F05, maquette scénarios 10 et 11) : pour chaque objet, un tableau Champ / Valeur (pas
 * de colonne « Avant »), les valeurs posées par Cadre en discret, les liens, puis le pied commun (alertes, informations, préalables, bilan,
 * « Oui, créer » et « Corriger »). Ni formulaire ni « Modifier » (RG-CRE-04) : la correction se dit dans le chat. Tout vient du serveur.
 */
const props = defineProps<{ proposition: PropositionVueApi; occupe: boolean }>()
const emit = defineEmits<{ confirmer: []; corriger: [] }>()
const { t, te, n, d } = useI18n()
const { libelle, charger } = useParametrage()

const creation = computed(() => props.proposition.creation)
const objets = computed<readonly ObjetCreeApi[]>(() => creation.value?.objets ?? [])
const f = computed<FormateurSaisie>(() => ({ t: (c, p) => t(c, p ?? {}), te, n, d, portefeuille: libelle }))
/** C9 (5e passe) : une fois créé, l'objet est nommé par son identifiant sur la carte même (lu dans le résultat du serveur), plus seulement dans la phrase dessous. */
const idCree = (cle: string): string | null => props.proposition.resultat.find((r) => r.cle === cle)?.id ?? null
const enAttente = computed(() => props.proposition.statut === 'en_attente' && props.proposition.jeton !== null)
const alertes = computed(() => objets.value.flatMap((o) => o.alertes))
const infos = computed(() => [...objets.value.flatMap((o) => o.infos), ...(props.proposition.fondeeSurDonnees ? [{ code: 'fondee_sur_donnees', parametres: {} }] : [])])
const colonnes = computed<Colonne[]>(() => [
  { cle: 'champ', libelle: t('chat.creation.colonne.champ'), tri: false, entete: true },
  { cle: 'valeur', libelle: t('chat.creation.colonne.valeur'), tri: false },
])
const lignes = (o: ObjetCreeApi) => o.lignes.map((l) => ({
  cle: l.champ, champ: libelleChampSaisie(l.champ, f.value), valeur: l.apres, derive: l.derive,
  note: l.note === null ? null : texteSignal(l.note, o.type, f.value, l.champ),
  // Le porteur posé par Cadre est l'utilisateur qui crée : on le dit « vous » (le serveur n'envoie que son identifiant).
  vous: l.derive && l.champ === 'porteur',
}))
const libelleLien = (type: string): string => (te(`chat.synthese.lien.${type}`) ? t(`chat.synthese.lien.${type}`) : type)
const libelleOui = computed(() => t(avecAlerteReelle(alertes.value) ? 'chat.creation.oui_quand_meme' : 'chat.creation.oui'))
onMounted(() => {
  if (objets.value.some((o) => o.lignes.some((l) => l.champ === 'portefeuille'))) void charger()
})
</script>

<template>
  <section
    v-if="creation !== null"
    class="creation"
    :class="[proposition.statut, { ok: proposition.statut === 'executee' }]"
    :aria-label="t('chat.creation.titre')"
  >
    <div class="tete">
      <h4>{{ t('chat.creation.titre') }}</h4>
      <span class="etat">{{ t(`chat.creation.etat.${proposition.statut}`) }}</span>
    </div>
    <article
      v-for="o in objets"
      :key="o.cle"
      class="objet"
    >
      <p class="nom">
        <span class="type">{{ t(`fiche.type.${o.type}`) }}</span>
        <IdLink
          v-if="idCree(o.cle) !== null"
          :id="idCree(o.cle) as string"
          en-ligne
        />
        <span
          v-else
          class="nouveau"
        >{{ t('chat.creation.nouveau') }}</span>
        <span class="titre-objet">{{ o.titre }}</span>
      </p>
      <Tableau
        class="champs"
        :colonnes="colonnes"
        :lignes="lignes(o)"
        cle-ligne="cle"
        dense
        :cartes="false"
      >
        <template #cell-champ="{ ligne }">
          {{ ligne['champ'] }}
        </template>
        <template #cell-valeur="{ ligne }">
          <strong class="valeur">
            <template v-if="ligne['vous']">{{ t('chat.creation.vous') }}</template>
            <ValeurSaisie
              v-else
              :valeur="ligne['valeur'] as never"
              :champ="String(ligne['cle'])"
              :type="o.type"
            />
          </strong>
          <small
            v-if="ligne['derive']"
            class="pose"
          >{{ t('chat.creation.pose') }}</small>
          <small
            v-if="ligne['note']"
            class="pose"
          >{{ ligne['note'] }}</small>
        </template>
      </Tableau>
      <ul
        v-if="o.liens.length > 0"
        class="liens"
      >
        <li
          v-for="(l, i) in o.liens"
          :key="i"
        >
          <span class="lien-type">{{ libelleLien(l.type) }}</span>
          <IdLink
            v-if="estId(l.cible)"
            :id="l.cible"
            :titre="l.titre ?? undefined"
            en-ligne
          />
          <span v-else>{{ l.titre ?? l.cible }}</span>
        </li>
      </ul>
    </article>
    <PiedSaisie
      :type="objets[0]?.type ?? ''"
      :identifiant="proposition.id"
      :alertes="alertes"
      :infos="infos"
      :prealables="proposition.prealables"
      :bilan="creation.bilan"
      :en-attente="enAttente"
      :occupe="occupe"
      :libelle-oui="libelleOui"
      @confirmer="emit('confirmer')"
      @corriger="emit('corriger')"
    />
  </section>
</template>

<style scoped>
.creation { margin-top: 0.55rem; padding: 0.75rem 0.9rem; border-radius: var(--rayon); border: 1px solid color-mix(in srgb, var(--couleur-accent) 40%, var(--bordure)); background: var(--surface); display: grid; gap: 0.55rem; min-width: 0; }
@media (max-width: 56.25rem) { .creation { grid-template-columns: minmax(0, 1fr); } }
.creation.ok { border-color: color-mix(in srgb, var(--statut-conforme) 55%, var(--bordure)); }
.creation.echec { border-color: color-mix(in srgb, var(--statut-ecart) 50%, var(--bordure)); }
.creation.annulee, .creation.remplacee, .creation.expiree { opacity: 0.7; }
.tete { display: flex; align-items: baseline; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; }
h4 { margin: 0; font-size: 0.92rem; }
.etat { font-size: 0.74rem; padding: 0.1rem 0.55rem; border-radius: 999px; border: 1px solid var(--bordure); background: var(--surface-douce); }
.ok .etat { border-color: var(--statut-conforme); }
.echec .etat { border-color: var(--statut-ecart); }
.objet { display: grid; gap: 0.45rem; min-width: 0; }
@media (max-width: 56.25rem) { .objet { grid-template-columns: minmax(0, 1fr); } }
.nom { margin: 0; font-size: 0.9rem; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.35rem; }
.type { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); }
.nouveau { font-size: 0.7rem; padding: 0 0.5rem; border-radius: 999px; border: 1px solid var(--statut-conforme); }
.titre-objet { overflow-wrap: anywhere; }
.champs { width: 100%; }
.champs :deep(th) { white-space: nowrap; }
.valeur { font-weight: 600; }
.pose { display: block; color: var(--texte-secondaire); font-style: italic; font-size: 0.74rem; }
.liens { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.2rem; font-size: 0.8125rem; }
@media (max-width: 56.25rem) { .liens { grid-template-columns: minmax(0, 1fr); } }
.lien-type { color: var(--texte-secondaire); margin-right: 0.4rem; }
</style>
