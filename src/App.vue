<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import { useFocusStore } from '@/stores/focus'
import AppLayout from '@/components/AppLayout.vue'
import DeskPetOverlay from '@/components/DeskPetOverlay.vue'
import { useReminderScheduler } from '@/composables/useReminderScheduler'

const settings = useSettingsStore()
const focusStore = useFocusStore()
const reminderBanner = ref<string | null>(null)

useReminderScheduler((p) => {
  reminderBanner.value = `${p.title} — ${p.body}`
  window.setTimeout(() => {
    if (reminderBanner.value?.startsWith(p.title)) reminderBanner.value = null
  }, 6000)
})

onMounted(() => {
  void settings.load()
  void focusStore.hydrate()
})
</script>

<template>
  <AppLayout>
    <RouterView />
  </AppLayout>
  <DeskPetOverlay />
  <div
    v-if="reminderBanner"
    class="pointer-events-none fixed left-1/2 top-4 z-[95] max-w-[min(90vw,24rem)] -translate-x-1/2 rounded-2xl border border-teal-100 bg-teal-50 px-4 py-3 text-center text-sm font-extrabold text-teal-950 shadow-lg"
  >
    {{ reminderBanner }}
  </div>
</template>
