<script setup lang="ts">
// Instances : l'agenda des séances de chaque instance, puis la liste des séances (configuration dans utils/listes.ts).
</script>

<template>
  <div class="instances">
    <AgendaInstances />
    <ListeObjets rubrique="instances" />
  </div>
</template>

<style scoped>
.instances {
  display: grid;
  gap: 1rem;
}
</style>
