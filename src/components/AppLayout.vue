<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useSettingsStore } from '@/stores/settings'

const settings = useSettingsStore()
const showDemoBanner = computed(() => settings.settings?.demoMode === true)
</script>

<template>
  <div class="flex min-h-dvh flex-col md:flex-row">
    <aside
      class="border-b border-slate-200/80 bg-white/70 px-4 py-3 backdrop-blur-md md:w-56 md:border-b-0 md:border-r md:py-8"
    >
      <RouterLink
        to="/"
        class="mb-6 flex items-center gap-2 font-extrabold tracking-tight text-slate-800"
      >
        <span class="text-2xl animate-floaty inline-block">🪄</span>
        <span>流程小助手</span>
      </RouterLink>
      <nav class="flex flex-wrap gap-2 md:flex-col md:gap-1">
        <RouterLink
          to="/"
          class="rounded-xl px-3 py-2 text-sm font-bold text-slate-600 transition hover:bg-teal-50 hover:text-teal-800"
          active-class="!bg-teal-100 !text-teal-900"
        >
          首页
        </RouterLink>
        <RouterLink
          to="/library"
          class="rounded-xl px-3 py-2 text-sm font-bold text-slate-600 transition hover:bg-teal-50 hover:text-teal-800"
          active-class="!bg-teal-100 !text-teal-900"
        >
          流程库
        </RouterLink>
        <RouterLink
          to="/settings"
          class="rounded-xl px-3 py-2 text-sm font-bold text-slate-600 transition hover:bg-teal-50 hover:text-teal-800"
          active-class="!bg-teal-100 !text-teal-900"
        >
          AI 设置
        </RouterLink>
        <RouterLink
          to="/admin"
          class="rounded-xl px-3 py-2 text-sm font-bold text-slate-600 transition hover:bg-teal-50 hover:text-teal-800"
          active-class="!bg-teal-100 !text-teal-900"
        >
          管理后台
        </RouterLink>
      </nav>
    </aside>
    <main class="relative flex-1 p-4 pb-24 md:p-8 md:pb-8">
      <div
        v-if="showDemoBanner"
        class="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-bold text-amber-950 shadow-sm"
      >
        演示模式：生成 / 润色为本地模拟数据
        <RouterLink to="/settings" class="ml-2 underline decoration-2 underline-offset-2">去关闭</RouterLink>
      </div>
      <slot />
    </main>
  </div>
</template>
