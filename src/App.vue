<!-- App.vue -->
<template>
  <div
    id="app"
    class="flex flex-col bg-white dark:bg-gh-900 transition-colors duration-300"
    :class="{ 'has-navbar': showNavbar }"
    :style="{ height: '100dvh', paddingTop: isIos ? 'env(safe-area-inset-top)' : '' }"
  >
    <div
      ref="scrollContainer"
      data-scroll-root
      class="flex-1 overflow-y-auto overflow-x-hidden"
    >
      <router-view />
    </div>
    <ProcessTray v-if="showNavbar" />
    <BottomNavbar v-if="showNavbar" />
    <TxToasts />
    <PwaInstallPrompt v-if="!isExtension" />
    <LockScreen v-if="isLocked" />
    <SpendConfirm />
    <!-- Shrunk into Android's floating window: prices only, over everything else -->
    <PipTicker v-if="pipActive" />

    <!-- Android back button exit confirmation -->
    <div
      v-if="showExitConfirm"
      class="fixed inset-0 z-[999] flex items-end justify-center bg-black/60 backdrop-blur-sm p-6"
    >
      <div class="bg-white dark:bg-gh-900 border border-gray-100 dark:border-gh-800 rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl mb-4">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-full bg-gray-100 dark:bg-gh-800 flex items-center justify-center shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5 text-gray-500 dark:text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </div>
          <div>
            <p class="font-semibold text-gray-900 dark:text-white">{{ $t('common.exitTitle') }}</p>
            <p class="text-sm text-gray-500 dark:text-gray-400">{{ $t('common.exitDesc') }}</p>
          </div>
        </div>
        <div class="flex gap-2">
          <button
            @click="showExitConfirm = false"
            class="flex-1 py-2.5 rounded-xl text-sm font-medium transition
            bg-gray-100 hover:bg-gray-200 text-gray-700
            dark:bg-gh-800 dark:hover:bg-gh-700 dark:text-gray-300"
          >
            {{ $t('common.exitCancel') }}
          </button>
          <button
            @click="confirmExit"
            class="flex-1 py-2.5 rounded-xl text-sm font-medium transition
            bg-red-600 hover:bg-red-700 text-white"
          >
            {{ $t('common.exitConfirm') }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { handleBack } from '@/lib/backHandlers'
import { computed, onMounted, onUnmounted, ref, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { App as CapApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { settings, applyTheme } from './stores/settings'
import { hlEnabled } from './stores/network'
import { syncSystemBarsToPage } from './lib/systemBars'
import { setSecureScreen } from './lib/secureScreen'
import { clearSecretCopy } from './lib/clipboard'
import { isExtensionContext } from './lib/extensionSession'
import { startAutoLock } from './lib/autoLock'
import { autoLockThresholdMs, unlockMaxAgeMs } from './stores/settings'
import { recallPassword } from './lib/unlockCache'
import { isLocked, lockWallet, getNavioClient, walletName } from './stores/navio'
import LockScreen from './components/LockScreen.vue'
import PipTicker from './components/PipTicker.vue'
import { pipActive, pipSupported, pipMarketsOnScreen, setPipAutoEnter } from './lib/pip'
import { HL_SPOT_MARKETS } from './lib/hyperliquid/market'
import SpendConfirm from './components/SpendConfirm.vue'
import BottomNavbar from './components/BottomNavbar.vue'
import ProcessTray from './components/process/ProcessTray.vue'
import TxToasts from './components/TxToasts.vue'
import PwaInstallPrompt from './components/PwaInstallPrompt.vue'
import { evmAddress } from './stores/evm'
import { startFillNotifier, onFillNotificationTap } from './lib/hyperliquid/fillNotifier'
import i18n from './i18n'

// "Install as PWA" is meaningless from inside an already-installed browser
// extension (toolbar popup or approval window) — and its fixed bottom
// banner was sitting on top of the approval screen's buttons.
const isExtension = isExtensionContext()

const isIosNative = Capacitor.getPlatform() === 'ios'
const isIosPwa = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream && window.navigator.standalone === true
const isIos = isIosNative || isIosPwa

const route = useRoute()
const router = useRouter()
const scrollContainer = ref(null)
const showExitConfirm = ref(false)

// Android 12+: leaving the app from a screen that is about prices (a
// markets list, or a market itself) floats the price window by itself.
// Not from anywhere else — nobody sending NAV wants the wallet to shrink —
// and not over the lock screen. Settings has a switch to turn it off.
const pipAutoRows = computed(() => {
  if (!pipSupported.value || !settings.pipAutoEnter || !hlEnabled.value || isLocked.value) return 0
  const onPrices = pipMarketsOnScreen.value > 0 || route.path.startsWith('/market/hl/')
  return onPrices ? settings.pipPairs.filter((p) => HL_SPOT_MARKETS[p]).length : 0
})
watch(pipAutoRows, (rows) => setPipAutoEnter(rows), { immediate: true })

// A notification when a Hyperliquid order fills: listened for while the app
// is open and unlocked, caught up on when it comes back (fillNotifier.js).
const appActive = ref(true)
const fillWatchAddress = computed(() =>
  hlEnabled.value && !isLocked.value && appActive.value && !isExtension ? evmAddress.value || null : null
)
let stopFillNotifier = null
watch(fillWatchAddress, (addr) => {
  stopFillNotifier?.()
  stopFillNotifier = addr
    ? startFillNotifier(addr, {
        t: (key, params) => i18n.global.t(key, params),
        isVisible: () => appActive.value && document.visibilityState === 'visible',
      })
    : null
}, { immediate: true })

const showNavbar = computed(() => {
  return route.meta.showNavbar === true
})

watch(() => route.path, async () => {
  await nextTick()
  if (scrollContainer.value) {
    scrollContainer.value.scrollTop = 0
  }
  // Android: repaint the status/navigation bars to the new page's background.
  syncSystemBarsToPage()
})

// Android: no screenshots / screen recording / app-switcher preview on the
// screens that show or take the seed phrase (router meta.secureScreen).
watch(() => !!route.meta.secureScreen, (secure) => {
  setSecureScreen(secure)
  // Off a seed screen: a seed copied there has no business staying on the clipboard.
  if (!secure) clearSecretCopy()
}, { immediate: true })

// Merchant mode can be switched off from Settings while a POS route is
// still active (e.g. another tab, or navigated back to Settings without
// leaving /pos first). The route guard only fires on navigation, so this
// catches the "already there" case and pushes the user out immediately.
watch(() => settings.merchantMode, (enabled) => {
  if (!enabled && route.path.startsWith('/pos')) {
    router.replace('/wallet/balance')
  }
})

// DEX modu Settings'ten kapatılırsa ve kullanıcı hâlâ /dex'teyse aynı anda dışarı çıkar.
watch(() => settings.dexMode, (enabled) => {
  if (!enabled && route.path.startsWith('/dex')) {
    router.replace('/wallet/balance')
  }
})

// Hyperliquid (bridge, swap, markets) is mainnet only: leave its screens as
// soon as it is turned off or a wallet on another network is opened.
const HL_PATHS = ['/swap', '/hl/', '/market/hl/', '/bridge/']
watch(hlEnabled, (enabled) => {
  if (!enabled && HL_PATHS.some((p) => route.path.startsWith(p))) {
    router.replace('/wallet/balance')
  }
})

// Trade modu Settings'ten kapatılırsa ve kullanıcı hâlâ /trade'teyse aynı anda dışarı çıkar.
watch(() => settings.tradeMode, (enabled) => {
  if (!enabled && route.path.startsWith('/trade')) {
    router.replace('/wallet/balance')
  }
})

// Chat modu Settings'ten kapatılırsa ve kullanıcı hâlâ /chat'teyse aynı anda dışarı çıkar.
watch(() => settings.chatMode, (enabled) => {
  if (!enabled && route.path.startsWith('/chat')) {
    router.replace('/wallet/balance')
  }
})

function confirmExit() {
  CapApp.exitApp()
}

// Bu route'larda back basılınca çıkış onayı göster
const EXIT_ROUTES = ['/', '/welcome', '/wallet/home', '/wallet/balance']

let backButtonListener = null
let appStateListener = null
let removeFillTap = null
let stopAutoLock = null

onMounted(async () => {
  setTimeout(() => applyTheme(settings.theme), 100)

  stopAutoLock = startAutoLock({
    thresholdMs: autoLockThresholdMs,
    canLock: () => {
      const km = getNavioClient()?.getKeyManager()
      return !!km && km.isEncrypted() && km.isUnlocked()
    },
    isRemembered: async () => !!(await recallPassword(walletName.value, unlockMaxAgeMs())),
    lock: () => { lockWallet() },
    addAppStateListener: (cb) => CapApp.addListener('appStateChange', ({ isActive }) => cb(isActive)),
  })

  appStateListener = await CapApp.addListener('appStateChange', ({ isActive }) => { appActive.value = isActive })
  removeFillTap = await onFillNotificationTap((path) => router.push(path))

  backButtonListener = await CapApp.addListener('backButton', () => {
    if (showExitConfirm.value) {
      showExitConfirm.value = false
      return
    }
    // An open menu or sheet closes first; the page under it stays.
    if (handleBack()) return
    if (EXIT_ROUTES.includes(route.path)) {
      showExitConfirm.value = true
    } else {
      router.back()
    }
  })
})

onUnmounted(() => {
  backButtonListener?.remove()
  appStateListener?.remove()
  removeFillTap?.()
  stopFillNotifier?.()
  stopAutoLock?.()
})
</script>

<style>
html, body {
  margin: 0;
  padding: 0;
  width: 100%;
  height: 100%;
  overflow-x: hidden;
  background-color: #ffffff;
}



html.dark, html.dark body {
  background-color: #1f2630;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
}

/* #app stil artık template'te Tailwind ile */
</style>