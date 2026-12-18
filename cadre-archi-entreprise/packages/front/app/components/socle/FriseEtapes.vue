<script setup lang="ts">
import { useI18n } from 'vue-i18n'

/**
 * Frise d'étapes commune (charte des visualisations) : un seul composant pour la frise « où en est le projet » de la fiche initiative et le fil de l'exercice budgétaire.
 * Commun : taille du rond, trait, coche sur l'étape faite, halo sur l'étape en cours, nom puis une ligne de précision dessous. Options : étapes cliquables ou non (`cliquable`),
 * jalons en losange (`forme: 'porte'` en grand, `'revue'` en petit losange posé sur le trait), étiquette « Vous êtes ici » (`ici` de l'étape). Aucune règle : tout est donné.
 */
export type FormeEtape = 'rond' | 'porte' | 'revue'
export type EtapeFrise = {
  code: string
  libelle: string
  /** Ligne de précision sous le nom. */
  precision?: string
  /** Petite pastille sous la précision (instance, décision…). */
  detail?: string
  etat: 'fait' | 'courant' | 'a_venir'
  forme?: FormeEtape
  /** Numéro (rond) ou lettre (porte) ; « ? » pour une revue à rendre. */
  marque?: string
  /** Jalon passé : losange plein avec coche. Sans cela, contour ambre. */
  atteint?: boolean
  /** Étiquette « Vous êtes ici » au-dessus de l'étape. */
  ici?: string
  /** Étape jamais passée alors que le projet est plus loin : grisée, sans statut. */
  ignoree?: boolean
  /** Petit bouton d'action sous le nom (frise basse, étape en cours) : « Inscrire » ; `choisir` n'est pas émis, c'est `action`. */
  action?: { libelle: string; code: string }
  /** Texte réservé aux lecteurs d'écran (état de l'étape). */
  etatLu?: string
  /** Identifiant de test des étapes cliquables et de leur précision (`data-testid`). */
  testid?: string
}
/** `ligne` : frise basse sur une seule ligne (ronds de 30 px reliés par un trait, nom à droite du rond, sans précision) ; l'étape en cours garde son halo et son nom en gras. */
/** `precisionCourante` (avec `ligne`) : l'étape en cours garde sa ligne de précision (et son action) sous le nom ; les autres restent sur une ligne. */
defineProps<{ etapes: readonly EtapeFrise[]; libelle: string; cliquable?: boolean; ligne?: boolean; precisionCourante?: boolean }>()
const emit = defineEmits<{ choisir: [code: string]; action: [code: string] }>()
const { t } = useI18n()
const contenu = (e: EtapeFrise): string => {
  if (e.forme === 'revue') return e.atteint === true ? t('budget.exercice_budgetaire.etapes.fait') : (e.marque ?? '')
  if (e.forme === 'porte') return e.atteint === true ? t('budget.exercice_budgetaire.etapes.fait') : (e.marque ?? '')
  return e.etat === 'fait' ? t('budget.exercice_budgetaire.etapes.fait') : (e.marque ?? '')
}
const plein = (e: EtapeFrise): boolean => (e.forme === 'porte' || e.forme === 'revue' ? e.atteint === true : e.etat === 'fait' || e.etat === 'courant')
</script>

<template>
  <component
    :is="cliquable === true ? 'nav' : 'div'"
    class="frise-etapes"
    :class="{ ligne, 'precision-courante': precisionCourante }"
    :aria-label="libelle"
  >
    <ol :class="{ 'avec-ici': etapes.some((x) => x.ici) }">
      <li
        v-for="e in etapes"
        :key="e.code"
        class="etape"
        :class="[`etape--${e.etat}`, `forme-${e.forme ?? 'rond'}`, { 'etape--porte': e.forme === 'porte', 'etape--ignoree': e.ignoree === true, fait: e.etat === 'fait', courante: e.etat === 'courant' }]"
        :aria-current="e.etat === 'courant' ? 'step' : undefined"
      >
        <span
          v-if="e.ici"
          class="ici"
          data-testid="vous-etes-ici"
        >{{ e.ici }}</span>
        <component
          :is="cliquable === true ? 'button' : 'div'"
          class="corps"
          :type="cliquable === true ? 'button' : undefined"
          :aria-current="cliquable === true && e.etat === 'courant' ? 'step' : undefined"
          :data-testid="cliquable === true && e.testid ? e.testid : undefined"
          @click="cliquable === true ? emit('choisir', e.code) : undefined"
        >
          <span
            class="marque"
            :class="{ losange: e.forme === 'porte' || e.forme === 'revue', plein: plein(e), ambre: (e.forme === 'porte' || e.forme === 'revue') && e.atteint !== true }"
            aria-hidden="true"
          ><span class="contenu">{{ contenu(e) }}</span></span>
          <span class="texte">
            <strong class="libelle">{{ e.libelle }}</strong>
            <span
              v-if="e.precision && !e.ignoree"
              class="sous-titre"
              :data-testid="e.testid ? `${e.testid}-etat` : undefined"
            >{{ e.precision }}</span>
            <span
              v-if="e.detail && !e.ignoree"
              class="detail"
            >{{ e.detail }}</span>
            <button
              v-if="e.action"
              type="button"
              class="action"
              data-testid="frise-action"
              @click.stop="emit('action', e.action.code)"
            >{{ e.action.libelle }}</button>
          </span>
          <span
            v-if="e.etatLu && !e.ignoree"
            class="sr"
          >{{ e.etatLu }}</span>
        </component>
      </li>
    </ol>
  </component>
</template>

<style scoped>
.frise-etapes { width: 100%; container-type: inline-size; }
.avec-ici { --decal: 1.3rem; }
ol { --decal: 0.4rem; list-style: none; display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); margin: 0; padding: 0; }
.etape { position: relative; display: flex; justify-content: center; padding-top: var(--decal); }
.etape + .etape::before { content: ''; position: absolute; top: calc(var(--decal) + 1.35rem - 1.5px); right: 50%; width: 100%; height: 3px; background: var(--bordure); z-index: 0; }
.etape + .etape--fait::before, .etape + .etape--courant::before { background: var(--couleur-accent); }
.corps { position: relative; z-index: 1; display: grid; justify-items: center; align-content: start; gap: 0.4rem; font: inherit; border: 0; background: none; padding: 0 0.5rem; color: var(--texte-secondaire); text-align: center; }
button.corps { cursor: pointer; }
.marque { display: grid; place-items: center; width: 2.7rem; height: 2.7rem; border-radius: 50%; border: 3px solid var(--bordure); background: var(--surface); font-size: 1.15rem; font-weight: 700; box-sizing: border-box; }
.etape--fait .marque, .etape--courant .marque { border-color: var(--couleur-accent); }
.marque.plein { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.etape--courant .marque { box-shadow: 0 0 0 4px color-mix(in srgb, var(--couleur-accent) 22%, transparent); }
/* Jalon : losange (porte en grand, revue intermédiaire en petit, posée sur le trait). Le contenu reprend l'aplomb. */
.marque.losange { width: 2.1rem; height: 2.1rem; margin: 0.3rem 0; border-radius: 0.4rem; transform: rotate(45deg); font-size: 0.95rem; }
.marque.losange .contenu { transform: rotate(-45deg); }
.forme-revue .marque.losange { width: 1.25rem; height: 1.25rem; margin: 0.75rem 0; border-width: 2px; border-radius: 0.2rem; font-size: 0.7rem; }
.marque.ambre { border-color: var(--geste-decision); color: var(--geste-decision); }
.texte { display: contents; }
.action { font: inherit; font-size: 0.75rem; font-weight: 600; padding: 0.1rem 0.8rem; border: 0; border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
.libelle { color: var(--texte); font-weight: 600; font-size: 1rem; }
.sous-titre { margin-top: -0.25rem; font-size: 0.8rem; font-weight: 400; color: var(--texte-secondaire); }
.detail { font-size: 0.8rem; padding: 0 0.4rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); color: var(--texte-secondaire); }
.etape--courant .libelle { color: var(--couleur-accent); font-size: 1.05rem; font-weight: 700; }
button.corps:hover .marque { border-color: var(--couleur-accent); }
.ici { position: absolute; top: -0.2rem; z-index: 2; padding: 0.05rem 0.5rem; border-radius: 0.3rem; background: var(--couleur-accent); color: var(--couleur-sur-accent); font-size: 0.75rem; font-weight: 600; white-space: nowrap; }
.etape--ignoree { opacity: 0.45; }
.etape--ignoree .marque.ambre { border-color: var(--bordure); color: inherit; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
/* Frise sur une ligne (haut de l'Arbitrage) : rond de 30 px, trait qui s'étire entre les étapes, nom à droite du rond. */
.ligne ol { display: flex; align-items: center; gap: 0; }
.ligne .etape { padding-top: 0; flex: 0 0 auto; justify-content: flex-start; align-items: center; }
.ligne .etape + .etape { flex: 1 1 2rem; min-width: 2rem; }
.ligne .etape + .etape::before { display: block; position: static; flex: 1 1 auto; width: auto; min-width: 1rem; margin: 0 0.4rem 0 0.2rem; right: auto; top: auto; }
.ligne .etape--courant { flex: 0 0 auto; }
.ligne .etape.etape--courant { flex: 0 0 auto; }
.ligne .marque.losange { width: 1.5rem; height: 1.5rem; margin: 0 0.35rem; border-width: 2px; font-size: 0.75rem; }
.ligne .corps { display: flex; align-items: center; gap: 0.5rem; padding: 0; text-align: left; flex: none; }
.ligne .marque { width: 1.9rem; height: 1.9rem; border-width: 2px; font-size: 0.9rem; flex: none; }
.ligne .libelle, .ligne .etape--courant .libelle { font-size: 0.92rem; white-space: nowrap; }
.ligne .sous-titre, .ligne .detail, .ligne .action { display: none; }
.ligne .texte { display: flex; flex-direction: column; align-items: flex-start; gap: 0.1rem; line-height: 1.2; min-width: 0; }
.precision-courante.ligne .etape--courant .sous-titre { display: block; margin-top: 0; font-size: 0.75rem; white-space: nowrap; }
.precision-courante.ligne .etape--courant .action { display: inline-block; margin-top: 0.15rem; }
@media (max-width: 40rem) { .precision-courante.ligne .etape--courant .sous-titre { white-space: normal; } .precision-courante.ligne .etape--courant .libelle { white-space: normal; } .ligne .marque.losange { margin: 0 0.1rem; width: 1.2rem; height: 1.2rem; font-size: 0.65rem; } .precision-courante.ligne .marque { width: 1.5rem; height: 1.5rem; font-size: 0.75rem; } .precision-courante.ligne .etape + .etape { flex: 0 0 auto; } .precision-courante.ligne .etape + .etape::before { flex: 0 0 0.5rem; min-width: 0.5rem; margin: 0 0.15rem; } .precision-courante.ligne .etape.etape--courant { flex: 1 1 0; min-width: 0; } }
@container (max-width: 50rem) { .precision-courante.ligne .etape--porte .libelle { display: none; } }
/* Frise étroite (largeur de la frise, pas de la fenêtre) : seul le nom de l'étape en cours reste visible, les autres noms restent lisibles par les lecteurs d'écran. */
@container (max-width: 72rem) { .precision-courante.ligne .etape:not(.etape--courant) .libelle { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; } }
@media (max-width: 40rem) { .ligne .etape:not(.etape--courant) .libelle { display: none; } .ligne .etape + .etape { flex: 1 1 0; min-width: 0.6rem; } .ligne .etape.etape--courant { flex: 0 1 auto; min-width: 0; } .ligne .etape--courant .corps { flex: 0 1 auto; min-width: 0; } .ligne .etape--courant .libelle { min-width: 0; overflow: hidden; text-overflow: ellipsis; } .ligne .etape + .etape--courant::before { min-width: 0.6rem; } }
/* Téléphone : pas la place de la date et du nom (repris par l'alerte et la ligne « Attendus », et lu par les lecteurs d'écran) ; sans cela le texte passe sous le jalon suivant. */
@media (max-width: 30rem) { .precision-courante.ligne .etape--courant .sous-titre { display: none; } .precision-courante.ligne .etape--courant .libelle { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } }
@media (max-width: 720px) { ol { grid-auto-flow: row; grid-template-columns: repeat(2, minmax(0, 1fr)); } .etape::before { display: none; } }
</style>
