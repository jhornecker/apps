<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiEnjeux } from '~/api/enjeux'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import DialogueRaison from '~/components/notation/DialogueRaison.vue'
import GestesEnjeu from '~/components/enjeux/GestesEnjeu.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { libellePersonne, nomAffiche, type PersonneApi } from '~/utils/personnes'
import { largeurProgression, raisonAMesurer, valeurActuelle, valeurCibleFormatee, type ArbreEnjeuxApi, type CibleResultat, type EnjeuOperationnelApi, type EnjeuStrategiqueApi, type ResultatCleApi } from '~/utils/enjeux-okr'
import { datesIsoEnTexte } from '~/utils/dates'
import { lienFiche } from '~/utils/ids'

/**
 * Détail d'un enjeu opérationnel, ouvert au clic sur sa tuile de la carte : résultats clés (« + » collé au titre, stylo par résultat), écarts
 * rattachés (liste lue sur la matrice des écarts) et « Rattacher un écart ». UX-E42 : « Déprécier » l'enjeu ou un résultat clé (motif
 * obligatoire), résultats clés dépréciés repliés avec « Rétablir ». Présentation seulement : le serveur décide des droits.
 */
const props = defineProps<{ arbre: ArbreEnjeuxApi; strategique: EnjeuStrategiqueApi; enjeu: EnjeuOperationnelApi; peutAjouter: boolean }>()
const emit = defineEmits<{ ferme: []; resultat: [CibleResultat]; rattacher: [EnjeuOperationnelApi]; change: [message: string]; supprime: [] }>()
const { t } = useI18n()
const api = useApiEnjeux()
type EcartLigne = { id: string; titre: string; statut: string }
const ecarts = ref<EcartLigne[]>([])
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
onMounted(async () => {
  try {
    const m = await api.lireMatriceGaps({ requete: '' })
    ecarts.value = m.groupes.filter((g) => g.enjeu?.id === props.enjeu.id).flatMap((g) => g.gaps.map((e) => ({ id: e.id, titre: e.titre, statut: e.statut })))
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
})
const nomPorteur = (p: PersonneApi | null): string => libellePersonne(p, props.arbre.noms)
const titre = computed(() => `${props.enjeu.code} · ${props.enjeu.titre}`)
const envoiKr = useEnvoi()
const krADeprecier = ref<ResultatCleApi | undefined>(undefined)
const deprecierKr = async (motif: string): Promise<void> => {
  const r = krADeprecier.value
  if (r === undefined) return
  const ok = await envoiKr.executer(() => api.deprecierResultatCle({ enjeu: props.enjeu.id, resultat: r.id, motif }))
  krADeprecier.value = undefined
  if (ok) emit('change', t('enjeux.depreciation.kr_message_deprecie'))
}
const retablirKr = async (r: ResultatCleApi): Promise<void> => {
  const ok = await envoiKr.executer(() => api.retablirResultatCle({ enjeu: props.enjeu.id, resultat: r.id }))
  if (ok) emit('change', t('enjeux.depreciation.kr_message_retabli'))
}
</script>

<template>
  <Dialogue
    :titre="titre"
    croix
    class="fenetre-enjeu"
    @ferme="emit('ferme')"
  >
    <div
      class="contexte"
      data-testid="detail-enjeu"
    >
      <span class="code code--strat">{{ strategique.code }}</span>
      <span>{{ strategique.titre }}</span>
      <span class="muted">· {{ nomPorteur(enjeu.porteur) }}{{ enjeu.horizon === null ? '' : ` · ${enjeu.horizon}` }}</span>
      <Pill
        type="enjeu"
        :code="enjeu.statut"
      />
      <NuxtLink
        :to="lienFiche(enjeu.id)"
        class="fiche"
      >
        {{ t('enjeux.detail.fiche') }}
      </NuxtLink>
    </div>
    <GestesEnjeu
      :id="enjeu.id"
      :titre="enjeu.titre"
      :peut="peutAjouter"
      class="gestes"
      @change="(m) => emit('change', m)"
      @supprime="emit('supprime')"
    />
    <section class="bloc">
      <div class="bloc-titre">
        <h3>{{ t('enjeux.resultats_cles') }}</h3>
        <BoutonPlus
          v-if="peutAjouter"
          :libelle="t('enjeux.ajouter_resultat', { titre: enjeu.titre })"
          @click="emit('resultat', { enjeu })"
        />
      </div>
      <p
        v-if="enjeu.resultatsCles.length === 0"
        class="muted"
      >
        {{ t('enjeux.aucun_resultat') }}
      </p>
      <div class="krs">
        <div
          v-for="r in enjeu.resultatsCles"
          :key="r.id"
          class="kr"
        >
          <div class="kr-ligne">
            <span class="kr-libelle">{{ r.libelle }}</span>
            <span class="kr-droite">
              <span
                class="mode"
                :class="`mode--${r.mode}`"
              >{{ t(`enjeux.mode.${r.mode}`) }}</span>
              <button
                v-if="peutAjouter"
                type="button"
                class="stylo"
                :aria-label="t('enjeux.modifier_resultat', { libelle: r.libelle })"
                :title="t('enjeux.modifier_resultat', { libelle: r.libelle })"
                @click="emit('resultat', { enjeu, resultat: r })"
              >
                <span aria-hidden="true">{{ "✎" }}</span>
              </button>
              <button
                v-if="peutAjouter"
                type="button"
                class="stylo"
                data-testid="deprecier-resultat"
                :aria-label="t('enjeux.depreciation.kr_deprecier', { libelle: r.libelle })"
                :title="t('enjeux.depreciation.kr_deprecier', { libelle: r.libelle })"
                @click="krADeprecier = r"
              >
                <span aria-hidden="true">{{ "⊘" }}</span>
              </button>
            </span>
          </div>
          <div class="kr-valeur">
            <b>{{ valeurActuelle(r) ?? t('enjeux.a_mesurer') }}</b> <span v-if="valeurCibleFormatee(r) !== null">{{ t('enjeux.cible', { cible: valeurCibleFormatee(r) }) }}</span>
          </div>
          <p
            v-if="raisonAMesurer(r) !== null"
            class="muted raison-mesure"
            data-testid="raison-a-mesurer"
          >
            {{ t(`enjeux.raison_a_mesurer.${raisonAMesurer(r)}`) }}
          </p>
          <div
            class="barre"
            role="progressbar"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="r.progression === null ? undefined : largeurProgression(r.progression)"
            :aria-valuetext="r.progression === null ? t('enjeux.a_mesurer') : undefined"
            :aria-label="r.libelle"
          >
            <progress
              aria-hidden="true"
              :value="largeurProgression(r.progression)"
              max="100"
            />
          </div>
          <p
            v-for="a in r.alertes"
            :key="a"
            class="kr-alerte"
            data-testid="alerte-resultat"
          >
            {{ t(`enjeux.alerte_resultat.${a}`) }}
          </p>
        </div>
      </div>
      <MessageErreur :message="envoiKr.erreur.value" />
      <details
        v-if="enjeu.resultatsClesDeprecies.length > 0"
        class="deprecies"
        data-testid="resultats-deprecies"
      >
        <summary>{{ t('enjeux.depreciation.kr_deprecies', { n: enjeu.resultatsClesDeprecies.length }) }}</summary>
        <ul>
          <li
            v-for="r in enjeu.resultatsClesDeprecies"
            :key="r.id"
          >
            <span class="kr-libelle">{{ r.libelle }}</span>
            <Pill
              :libelle="t('enjeux.depreciation.pastille')"
              couleur="brouillon"
            />
            <span
              v-if="r.depreciation"
              class="muted"
            >{{ t('enjeux.depreciation.le', { date: datesIsoEnTexte(r.depreciation.le), par: nomAffiche(arbre.noms, r.depreciation.par), motif: r.depreciation.motif }) }}</span>
            <button
              v-if="peutAjouter"
              type="button"
              class="bouton"
              :disabled="envoiKr.envoi.value"
              @click="retablirKr(r)"
            >
              {{ t('enjeux.depreciation.kr_retablir') }}
            </button>
          </li>
        </ul>
      </details>
    </section>
    <section class="bloc">
      <div class="bloc-titre">
        <h3>{{ t('enjeux.detail.ecarts', { n: enjeu.nbGaps }) }}</h3>
        <button
          v-if="peutAjouter"
          type="button"
          class="gap-bouton rattacher"
          :aria-label="t('enjeux.rattacher_gap_a', { titre: enjeu.titre })"
          @click="emit('rattacher', enjeu)"
        >
          <b aria-hidden="true">+</b> {{ t('enjeux.rattacher_gap') }}
        </button>
      </div>
      <Chargement v-if="etat === 'chargement'" />
      <p
        v-else-if="etat === 'erreur'"
        class="muted"
        role="alert"
      >
        {{ t('enjeux.detail.erreur_ecarts') }}
      </p>
      <p
        v-else-if="ecarts.length === 0"
        class="muted"
      >
        {{ t('enjeux.detail.aucun_ecart') }}
      </p>
      <ul
        v-else
        class="ecarts"
      >
        <li
          v-for="e in ecarts"
          :key="e.id"
        >
          <NuxtLink
            :to="lienFiche(e.id)"
            class="code"
          >
            {{ e.id }}
          </NuxtLink>
          <span class="ecart-titre">{{ e.titre }}</span>
          <span class="muted">{{ e.statut }}</span>
        </li>
      </ul>
    </section>
    <DialogueRaison
      v-if="krADeprecier !== undefined"
      :titre="t('enjeux.depreciation.kr_titre', { libelle: krADeprecier.libelle })"
      :libelle="t('enjeux.depreciation.kr_motif')"
      @ferme="krADeprecier = undefined"
      @valide="deprecierKr"
    />
  </Dialogue>
</template>

<style scoped>
dialog.fenetre-enjeu { width: min(44rem, 94vw); }
.contexte { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem 0.6rem; font-size: 0.9rem; }
.fiche { margin-left: auto; font-size: 0.85rem; }
.gestes { justify-content: flex-end; }
.kr-alerte { margin: 0.3rem 0 0; font-size: 0.75rem; color: color-mix(in srgb, var(--statut-attente) 70%, var(--texte)); }
.deprecies summary { cursor: pointer; font-size: 0.85rem; color: var(--texte-secondaire); }
.deprecies ul { list-style: none; margin: 0.5rem 0 0; padding: 0; display: grid; gap: 0.4rem; }
.deprecies li { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; opacity: 0.85; }
.bloc { display: grid; gap: 0.6rem; }
.bloc + .bloc { border-top: 1px solid var(--bordure); padding-top: 0.9rem; }
.bloc-titre { display: flex; align-items: center; gap: 0.6rem; }
.bloc-titre h3 { margin: 0; font-size: 0.95rem; }
.bloc-titre .rattacher { margin-left: auto; }
.muted { color: var(--texte-secondaire); font-size: 0.85rem; margin: 0; }
.code { font-family: var(--police-mono); font-size: 0.78rem; padding: 0.1rem 0.4rem; border-radius: 4px; background: var(--surface-douce); color: var(--texte); text-decoration: none; white-space: nowrap; }
.code--strat { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.krs { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr)); gap: 0.7rem; }
.kr { background: var(--surface-douce); border: 1px solid var(--bordure); border-radius: 6px; padding: 0.55rem 0.7rem 0.65rem; }
.kr-ligne { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
.kr-libelle { font-size: 0.8rem; color: var(--texte-secondaire); }
.kr-droite { display: inline-flex; align-items: center; gap: 0.5rem; }
.raison-mesure { margin: 0; font-size: 0.8rem; }
.kr-valeur b { font-size: 1.15rem; }
.kr-valeur span { color: var(--texte-secondaire); font-size: 0.8rem; }
.mode { font-size: 0.68rem; border: 1px solid; border-radius: 4px; padding: 0 0.4rem; white-space: nowrap; }
.mode--calcule { color: var(--couleur-accent); border-color: var(--couleur-accent); background: var(--surface-douce); }
.mode--saisi { color: var(--texte-secondaire); border-color: var(--bordure); }
.mode--jalon { color: var(--origine-2); border-color: var(--origine-2); }
.barre { margin-top: 0.3rem; }
progress { display: block; width: 100%; height: 5px; border: 0; border-radius: 3px; background: var(--bordure); accent-color: var(--couleur-accent); }
progress::-webkit-progress-bar { background: var(--bordure); border-radius: 3px; }
progress::-webkit-progress-value { background: var(--couleur-accent); border-radius: 3px; }
progress::-moz-progress-bar { background: var(--couleur-accent); border-radius: 3px; }
.stylo { border: 1px solid var(--bordure); background: var(--surface); color: var(--texte-secondaire); border-radius: 6px; width: 1.6rem; height: 1.6rem; cursor: pointer; font-size: 0.85rem; padding: 0; }
.stylo:hover { color: var(--couleur-accent); border-color: var(--couleur-accent); }
.stylo:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.gap-bouton { font: inherit; font-size: 0.8rem; display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.1rem 0.7rem 0.1rem 0.4rem; border: 1px solid var(--couleur-accent); border-radius: 999px; background: var(--surface); color: var(--couleur-accent); cursor: pointer; white-space: nowrap; }
.gap-bouton b { font-size: 1rem; line-height: 1; }
.gap-bouton:hover { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.gap-bouton:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.ecarts { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.45rem; }
.ecarts li { display: flex; align-items: center; gap: 0.6rem; border: 1px solid var(--bordure); border-radius: 8px; padding: 0.5rem 0.75rem; }
.ecart-titre { flex: 1; font-weight: 600; min-width: 0; overflow-wrap: anywhere; }
@media (max-width: 56.25rem) {
  dialog.fenetre-enjeu { width: 100vw; max-width: 100vw; max-height: 88dvh; margin: auto 0 0; border-radius: var(--rayon) var(--rayon) 0 0; }
  .krs { grid-template-columns: minmax(0, 1fr); }
  .ecarts li { flex-wrap: wrap; }
  .ecart-titre { flex-basis: 100%; order: 3; }
}
</style>
