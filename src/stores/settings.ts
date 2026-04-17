import { defineStore } from 'pinia'
import { ref, shallowRef } from 'vue'
import { ensureSettings, saveSettings } from '@/db'
import type { AppSettingsRow } from '@/types'

export const useSettingsStore = defineStore('settings', () => {
  const settings = shallowRef<AppSettingsRow | null>(null)
  const loaded = ref(false)
  const loadError = ref<string | null>(null)

  async function load() {
    loadError.value = null
    try {
      settings.value = await ensureSettings()
    } catch (e) {
      loadError.value = e instanceof Error ? e.message : '加载设置失败'
    } finally {
      loaded.value = true
    }
  }

  async function save(patch: Partial<Omit<AppSettingsRow, 'id'>>) {
    await saveSettings(patch)
    settings.value = await ensureSettings()
  }

  return { settings, loaded, loadError, load, save }
})
