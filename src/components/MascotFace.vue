<script setup lang="ts">
defineProps<{
  mood?: 'idle' | 'think' | 'happy' | 'oops'
}>()
</script>

<template>
  <div
    class="relative flex h-16 w-16 select-none items-center justify-center rounded-2xl bg-gradient-to-br from-teal-200 via-sky-100 to-fuchsia-200 shadow-lg ring-2 ring-white/80"
    :class="mood === 'think' ? 'animate-wiggle' : 'animate-floaty'"
  >
    <span class="text-3xl drop-shadow-sm">{{ mood === 'oops' ? '😵' : '🐙' }}</span>
    <span
      v-if="mood === 'happy'"
      class="absolute -right-1 -top-1 text-lg"
      aria-hidden="true"
      >✨</span
    >
  </div>
</template>
