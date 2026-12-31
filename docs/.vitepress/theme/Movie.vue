<script setup lang="ts">
import { withBase } from 'vitepress';
import { onMounted, ref } from 'vue';

defineProps<{ file: string; label: string }>();
const video = ref<HTMLVideoElement>();
const hasControls = ref(false);

onMounted(() => {
  // People who prefer less motion get a play button instead.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) hasControls.value = true;
  else video.value?.play().catch(() => (hasControls.value = true));
});
</script>

<template>
  <video
    ref="video"
    :aria-label="label"
    :controls="hasControls"
    :src="withBase(`/clips/${file}.mp4`)"
    loop
    muted
    playsinline
    preload="metadata"
  />
</template>
