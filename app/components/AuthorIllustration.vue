<script setup lang="ts">
const { pl } = useAppConfig()
</script>

<template>
  <img
    src="/images/author-at-work.webp"
    srcset="/images/author-at-work-480.webp 480w, /images/author-at-work-640.webp 640w,
            /images/author-at-work-768.webp 768w,
            /images/author-at-work-1024.webp 1024w, /images/author-at-work-1280.webp 1280w,
            /images/author-at-work.webp 1456w"
    sizes="(max-width: 53rem) min(86vw, 32rem), min(49vw, 39rem)"
    :alt="pl.landing.illustration" width="1456" height="1080" fetchpriority="high"
  >
</template>
