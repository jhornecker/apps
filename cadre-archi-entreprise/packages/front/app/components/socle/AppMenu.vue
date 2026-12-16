<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { rubriquesVisibles, type Rubrique } from '~/utils/menu'
import { masqueIconeMenu } from '~/utils/icones-menu'
import { initialeRubrique } from '~/utils/menu-lateral'
import { accesRubrique, groupeReplieParDefaut, profilDeRoles } from '~/utils/menu-profil'

/**
 * Menu latéral : rubriques et badges de la spec.
 * Épinglé, il est ouvert en permanence ; sinon c'est une barre d'icônes (initiales) qui s'ouvre par-dessus le contenu au survol ou au focus.
 */
const { t, te } = useI18n()
/** Libellé du menu : `navigation.menu_<cle>` s'il existe (le titre de page, lui, reste `navigation.<cle>`). */
const libelleMenu = (r: Rubrique): string => (te(`navigation.menu_${r.cle}`) ? t(`navigation.menu_${r.cle}`) : t(`navigation.${r.cle}`))
const { badges } = useBadges()
const { actives, chargees } = useExtensions()
const route = useRoute()
const { etat: session } = useSession()
const { epingle, ouvert, basculer, ouvrir, fermer } = useMenu()
const profil = computed(() => profilDeRoles(session.value.roles))
const groupe = (g: Rubrique['groupe']) => rubriquesVisibles(actives.value, session.value.roles, session.value.sansRole === true).filter((r) => r.groupe === g && accesRubrique(profil.value, r.cle) !== 'masque')
const enLecture = (r: Rubrique): boolean => accesRubrique(profil.value, r.cle) === 'lecture'
/** Groupes ouverts ou fermés à la main ; sans choix, le défaut du profil (Architecture replié pour gouvernance, manager, lecteur). */
const choix = ref<Partial<Record<Rubrique['groupe'], boolean>>>({})
const replie = (g: Rubrique['groupe']): boolean => !(choix.value[g] ?? !groupeReplieParDefaut(profil.value, g))
const basculerGroupe = (g: Rubrique['groupe']): void => { choix.value = { ...choix.value, [g]: replie(g) } }
const actif = (r: Rubrique): boolean => route.path === r.route || route.path.startsWith(`${r.route}/`)
const badgeDe = (r: Rubrique) => (r.badge ? badges.value[r.badge] : undefined)
/** Infobulle explicite du badge : ce que le nombre compte (et l'ancienneté quand il alerte). */
const titreBadge = (r: Rubrique): string | undefined => {
  const b = badgeDe(r)
  if (b === undefined || r.badge === undefined) return undefined
  if (b.alerte) return t('navigation.badge_alerte', { n: b.valeur })
  return te(`navigation.badge_titre.${r.badge}`) ? t(`navigation.badge_titre.${r.badge}`, { n: b.valeur }) : undefined
}

/** Destination d'un clic sur la pastille : la liste filtrée sur ce que le nombre compte (le statut est lu par la liste dans l'URL). */
const LIEN_BADGE: Readonly<Record<string, string>> = {
  initiativesEnInstruction: '/initiatives?statut=en_instruction',
  decisionsEnAttente: '/decisions?statut=soumise',
  ncOuvertes: '/nc?statut=ouverte',
  reglesActives: '/regles?statut=active',
}
const lienBadge = (r: Rubrique): string => (r.badge !== undefined ? LIEN_BADGE[r.badge] : undefined) ?? r.route

/** Regroupements affichés : Flash (sans titre), Pilotage, Décisions & enjeux, Architecture, Administration (toujours présente). */
const sections = computed(() =>
  // Tant que la session et les extensions ne sont pas lues, le menu serait réduit puis complet : on attend de les connaître.
  !session.value.chargee || !chargees.value ? [] : (
    [
      { cle: 'flash', titre: '', sous: false },
      { cle: 'pilotage', titre: 'navigation.pilotage', sous: false },
      { cle: 'decisions_enjeux', titre: 'navigation.decisions_enjeux', sous: false },
      { cle: 'architecture', titre: 'navigation.architecture', sous: false },
      { cle: 'administration', titre: 'navigation.administration', sous: false },
    ] as const
  )
    .map((g) => ({ ...g, rubriques: groupe(g.cle) }))
    .filter((g) => g.rubriques.length > 0 || g.cle === 'administration'),
)

// Le focus qui quitte le menu le referme ; Échap aussi (au clavier, on ne dépend jamais du survol).
const surSortieFocus = (e: FocusEvent): void => {
  const racine = e.currentTarget as HTMLElement | null
  if (!racine?.contains(e.relatedTarget as Node | null)) fermer()
}
watch(() => route.path, fermer)
</script>

<template>
  <nav
    class="menu"
    :class="{ etroit: !ouvert, survole: ouvert && !epingle }"
    :aria-label="t('navigation.menu')"
    @mouseenter="ouvrir"
    @mouseleave="fermer"
    @focusin="ouvrir"
    @focusout="surSortieFocus"
    @keydown.esc="fermer"
  >
    <div class="marque">
      <div class="identite">
        <p
          class="nom"
          :data-initiale="initialeRubrique(t('commun.application.nom'))"
        >
          {{ t('commun.application.nom').slice(0, -2) }}<span class="nom-accent">{{ t('commun.application.nom').slice(-2) }}</span>
        </p>
        <p class="accroche">
          {{ t('commun.application.sous_titre') }}
        </p>
      </div>
      <button
        type="button"
        class="epingle"
        :class="{ actif: epingle }"
        :aria-pressed="epingle"
        :title="epingle ? t('navigation.replier') : t('navigation.epingler')"
        @click="basculer"
      >
        <svg
          class="punaise"
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <path d="M12 17v5" />
          <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
        </svg>
        <span class="lecteur">{{ epingle ? t('navigation.replier') : t('navigation.epingler') }}</span>
      </button>
    </div>
    <template
      v-for="g in sections"
      :key="g.cle"
    >
      <p
        v-if="g.titre && !groupeReplieParDefaut(profil, g.cle)"
        class="titre-groupe"
        :class="{ sous: g.sous }"
      >
        {{ t(g.titre) }}
        <span
          v-if="g.rubriques.length === 0"
          class="etat-groupe"
        >{{ t('navigation.groupe_masque') }}</span>
      </p>
      <button
        v-else-if="g.titre"
        type="button"
        class="titre-groupe repliable"
        :aria-expanded="!replie(g.cle)"
        @click="basculerGroupe(g.cle)"
      >
        <span>{{ t(g.titre) }}</span>
        <span class="etat-groupe">{{ replie(g.cle) ? t('navigation.groupe_replie') : t('navigation.groupe_deplie') }}</span>
      </button>
      <p
        v-if="replie(g.cle) && g.rubriques.length > 0"
        class="resume-groupe"
      >
        {{ t('navigation.groupe_resume', { n: g.rubriques.length }) }}
      </p>
      <ul
        v-show="!replie(g.cle)"
        class="rubriques"
      >
        <li
          v-for="r in g.rubriques"
          :key="r.cle"
          class="rubrique"
        >
          <NuxtLink
            :to="r.route"
            class="entree"
            :class="{ actif: actif(r) }"
            :data-initiale="initialeRubrique(libelleMenu(r))"
            :title="libelleMenu(r)"
            :aria-current="actif(r) ? 'page' : undefined"
          >
            <span
              class="pastille-menu"
              aria-hidden="true"
            ><i
              class="pictogramme"
              :style="{ '--masque': masqueIconeMenu(r.cle) }"
            /></span>
            <span class="libelle">{{ libelleMenu(r) }}</span>
            <span
              v-if="enLecture(r)"
              class="lecture"
            >{{ t('navigation.lecture') }}</span>
          </NuxtLink>
          <Infobulle
            v-if="badgeDe(r)"
            class="badge-bulle"
            :titre="titreBadge(r)"
            :focalisable="false"
            alignement="droite"
          >
            <NuxtLink
              :to="lienBadge(r)"
              class="badge"
              :class="{ alerte: badgeDe(r)?.alerte }"
              :aria-label="`${titreBadge(r) ?? ''} — ${t('navigation.badge_voir')}`"
            >{{ badgeDe(r)?.valeur }}</NuxtLink>
          </Infobulle>
        </li>
      </ul>
    </template>
  </nav>
</template>

<style scoped>
.menu {
  display: flex;
  flex-direction: column;
  height: 100%;
  padding: 1.5rem 1.1rem 1rem;
  background: var(--surface);
  border-right: 1px solid var(--bordure);
  overflow-y: auto;
}
.marque { display: flex; align-items: flex-start; justify-content: space-between; gap: 0.5rem; margin-bottom: 1.5rem; padding: 0 0.5rem; }
.identite { min-width: 0; }
.nom { margin: 0; font-size: 1.5rem; font-weight: 700; }
.nom-accent { color: var(--couleur-accent); }
.accroche { margin: 0; font-size: 0.875rem; color: var(--texte-secondaire); }
.rubriques { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.2rem; }
@media (max-width: 56.25rem) { .rubriques { grid-template-columns: minmax(0, 1fr); } }
.entree {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.5rem 0.6rem;
  border-radius: var(--rayon);
  color: var(--texte);
  text-decoration: none;
}
/* Pastille de l'entrée : un pictogramme par rubrique (masque CSS, couleur du thème), repère visuel du menu replié. */
.pastille-menu {
  flex: none;
  display: grid;
  place-items: center;
  width: 1.6rem;
  height: 1.6rem;
  border-radius: var(--rayon-petit);
  color: var(--couleur-accent);
  background: var(--surface-douce);
}
.pictogramme { width: 1rem; height: 1rem; background: currentColor; mask: var(--masque) center / contain no-repeat; -webkit-mask: var(--masque) center / contain no-repeat; }
.entree:hover { background: var(--surface-douce); }
.entree.actif { background: var(--surface-douce); color: var(--couleur-accent); font-weight: 600; }
.entree.actif .pastille-menu { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.libelle { flex: 1; min-width: 0; }
.badge {
  display: block;
  text-decoration: none;
  min-width: 1.6rem;
  padding: 0 0.45rem;
  border-radius: 999px;
  text-align: center;
  font-size: 0.8125rem;
  color: var(--texte-secondaire);
  background: var(--fond);
}
/* Pastille chiffrée : un lien (liste filtrée sur ce qu'elle compte) avec infobulle, posée au bout de la ligne de la rubrique, comme avant. */
.rubrique { position: relative; }
.rubrique:hover, .rubrique:focus-within { z-index: 2; }
.rubrique:has(.badge-bulle) .entree { padding-right: 2.9rem; }
.badge-bulle { position: absolute; top: 50%; right: 0.6rem; transform: translateY(-50%); }
.badge:hover { text-decoration: underline; }
.badge:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.badge.alerte { background: var(--statut-ecart); color: var(--couleur-sur-statut); font-weight: 600; }
.titre-groupe {
  margin: 1.5rem 0 0.5rem;
  padding: 1rem 0.75rem 0;
  border-top: 1px solid var(--bordure);
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--texte-secondaire);
}
.titre-groupe:has(.etat-groupe) { display: flex; justify-content: space-between; }
.titre-groupe.repliable { display: flex; justify-content: space-between; width: 100%; border: 0; background: none; cursor: pointer; text-align: left; }
.etat-groupe { font-weight: 500; text-transform: none; letter-spacing: 0; }
.resume-groupe { margin: 0 0 0.4rem; padding: 0 1rem; color: var(--texte-secondaire); font-size: 0.85rem; }
.entree .lecture { margin-left: auto; padding: 0 0.45rem; border: 1px solid var(--bordure); border-radius: 999px; font-size: 0.7rem; color: var(--texte-secondaire); background: var(--surface-douce); }
.titre-groupe.sous { margin-top: 0.4rem; font-weight: 500; }
.epingle {
  flex: none;
  display: grid;
  place-items: center;
  width: 2rem;
  height: 2rem;
  padding: 0;
  color: var(--texte-secondaire);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--rayon-petit);
  cursor: pointer;
}
.epingle:hover { background: var(--surface-douce); color: var(--texte); }
.epingle:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
/* Épinglé : punaise pleine, teinte d'accent, à plat ; non épinglé : contour seul, inclinée. */
.epingle.actif { color: var(--couleur-accent); background: var(--surface-douce); }
.epingle.actif .punaise { fill: currentColor; }
.epingle:not(.actif) .punaise { transform: rotate(45deg); }
.lecteur { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

/* Tiroir (largeur étroite) : l'épinglage n'a pas de sens, le menu s'ouvre à la demande. */
@media (max-width: 900px) {
  .epingle { display: none; }
}

/* Barre d'icônes (menu non épinglé) et ouverture par-dessus le contenu : écrans larges seulement, en dessous le menu reste empilé. */
@media (min-width: 901px) {
  .menu.etroit { padding-inline: 0.6rem; overflow-x: hidden; }
  .etroit .libelle,
  .etroit .accroche,
  .etroit .marque { padding: 0; justify-content: center; text-align: center; }
  .etroit .epingle { display: none; }
  /* Menu replié : icônes seules. Libellés et accroche restent lisibles par les lecteurs d'écran, sans déborder de la barre. */
  .etroit .libelle,
  .etroit .accroche,
  .etroit .entree .lecture { position: absolute; width: 1px; height: 1px; margin: 0; padding: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; border: 0; }
  .etroit .nom { font-size: 0; }
  .etroit .nom::before { content: attr(data-initiale); font-size: 1.5rem; color: var(--couleur-accent); }
  .etroit .titre-groupe { height: 0; margin: 0.9rem 0; padding: 0; overflow: hidden; font-size: 0; }
  .etroit .entree { justify-content: center; padding-inline: 0; }
  /* Le badge devient un point sur la pastille ; le nombre reste dans le texte pour les lecteurs d'écran. */
  .etroit .badge-bulle { top: 0.2rem; right: 0.35rem; transform: none; }
  .etroit .rubrique:has(.badge-bulle) .entree { padding-right: 0; }
  .etroit .badge { min-width: 0; width: 0.6rem; height: 0.6rem; padding: 0; font-size: 0; }
  .menu.survole {
    position: fixed;
    inset: 0 auto 0 0;
    width: var(--menu-largeur-ouvert);
    z-index: 25;
    box-shadow: var(--ombre-panneau);
    animation: ouverture-menu 160ms ease-out;
  }
}
@keyframes ouverture-menu {
  from { transform: translateX(-0.75rem); opacity: 0.6; }
  to { transform: none; opacity: 1; }
}
</style>
