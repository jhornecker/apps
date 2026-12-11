<script setup lang="ts">
// La vue d'accueil est le Flash (spec) ; une personne connectée sans aucun rôle n'a que l'idéation (UX-E17) et arrive sur les Idées.
const { charger, etat } = useSession()
if (!etat.value.chargee) await charger()
await navigateTo(etat.value.sansRole === true ? '/idees' : '/flash', { replace: true })
</script>

<template>
  <div />
</template>
