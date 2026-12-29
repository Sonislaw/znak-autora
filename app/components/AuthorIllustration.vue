<script setup lang="ts">
const { pl } = useAppConfig()
</script>

<template>
  <picture>
    <source
      type="image/avif"
      srcset="/images/author-at-work-360.avif 360w, /images/author-at-work-480.avif 480w,
              /images/author-at-work-544.avif 544w, /images/author-at-work-640.avif 640w,
              /images/author-at-work-768.avif 768w, /images/author-at-work-1024.avif 1024w,
              /images/author-at-work-1280.avif 1280w, /images/author-at-work-1456.avif 1456w"
      sizes="(max-width: 53rem) min(86vw, 32rem), min(49vw, 39rem)"
    >
    <img
      src="/images/author-at-work.webp"
      srcset="/images/author-at-work-480.webp 480w, /images/author-at-work-640.webp 640w,
              /images/author-at-work-768.webp 768w,
              /images/author-at-work-1024.webp 1024w, /images/author-at-work-1280.webp 1280w,
              /images/author-at-work.webp 1456w"
      sizes="(max-width: 53rem) min(86vw, 32rem), min(49vw, 39rem)"
      :alt="pl.landing.illustration" width="1456" height="1080" fetchpriority="high"
    >
  </picture>
</template>
