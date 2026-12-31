<script setup lang="ts">
import DefaultTheme from 'vitepress/theme';

import Movie from './Movie.vue';
</script>

<template>
  <DefaultTheme.Layout>
    <template #home-hero-after>
      <div class="hero-clip">
        <Movie file="hero" label="A bank card, a monster and an atomic nucleus turning side by side" />
      </div>
    </template>
  </DefaultTheme.Layout>
</template>
