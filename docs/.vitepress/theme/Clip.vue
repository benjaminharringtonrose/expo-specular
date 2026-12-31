<script setup lang="ts">
import Movie from './Movie.vue';

/** The same moment on both platforms: `clips/<name>-ios.mp4` and `clips/<name>-android.mp4`. */
defineProps<{ name: string; label: string }>();
</script>

<template>
  <div class="clip">
    <figure>
      <Movie :file="`${name}-ios`" :label="`${label}, on iOS`" />
      <figcaption>iOS</figcaption>
    </figure>
    <figure>
      <Movie :file="`${name}-android`" :label="`${label}, on Android`" />
      <figcaption>Android</figcaption>
    </figure>
  </div>
</template>
