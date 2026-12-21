<template>
  <!-- A wallet is being opened automatically (auto-open last wallet, or an
       extension session): show a full-screen loader instead of flashing the
       wallet list the user isn't going to use. It is the same screen the SDK
       init route showed, and the unlock form below takes it over in place. -->
  <StartupScreen
    v-if="showLoader"
    busy
    :title="autoOpenName"
    :subtitle="$t('walletList.loading')"
  />

  <div v-else class="p-5 space-y-5 bg-white text-gray-900 dark:bg-gh-900 dark:text-white transition-colors duration-300">

    <!-- Header: the title gets its own row; the actions sit below it as two
         equal buttons, so long translations never crowd the title. -->
    <div class="space-y-4">
      <div class="flex items-baseline gap-2">
        <h2 class="text-2xl font-bold tracking-tight">{{ $t('walletList.title') }}</h2>
        <span v-if="wallets.length > 0" class="text-sm font-medium text-gray-400 dark:text-gray-500">
          {{ wallets.length }}
        </span>
      </div>
      <div v-if="wallets.length > 0" class="grid grid-cols-2 gap-2">
        <button
          @click="router.push('/wallet/create')"
          class="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-semibold transition
          bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
        >
          <Plus class="w-4 h-4 shrink-0" :stroke-width="2.25" />
          <span class="truncate">{{ $t('walletList.createNew') }}</span>
        </button>
        <button
          @click="router.push('/wallet/import')"
          class="inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-medium transition
          bg-gray-100 hover:bg-gray-200 text-gray-700
          dark:bg-gh-800 dark:hover:bg-gh-700 dark:text-gray-300"
        >
          <Download class="w-4 h-4 shrink-0" :stroke-width="2.25" />
          <span class="truncate">{{ $t('walletList.import') }}</span>
        </button>
      </div>
    </div>

    <!-- Empty state -->
    <div
      v-if="wallets.length === 0"
      class="flex flex-col items-center justify-center py-20 space-y-6"
    >
      <WalletAvatar size="lg" />
      <div class="text-center space-y-1">
        <p class="font-semibold text-gray-700 dark:text-gray-200">{{ $t('walletList.empty') }}</p>
        <p class="text-sm text-gray-400 dark:text-gray-500">{{ $t('walletList.getStarted') }}</p>
      </div>
      <div class="flex flex-col w-full gap-2">
        <button
          @click="router.push('/wallet/create')"
          class="w-full py-3 rounded-xl text-sm font-semibold transition
          bg-blue-600 hover:bg-blue-700 text-white shadow-sm
          inline-flex items-center justify-center gap-2"
        >
          <Plus class="w-4 h-4" :stroke-width="2.25" />
          {{ $t('walletList.createNew') }}
        </button>
        <button
          @click="router.push('/wallet/import')"
          class="w-full py-3 rounded-xl text-sm font-medium transition
          bg-gray-100 hover:bg-gray-200 text-gray-700
          dark:bg-gh-800 dark:hover:bg-gh-700 dark:text-gray-300
          inline-flex items-center justify-center gap-2"
        >
          <Download class="w-4 h-4" :stroke-width="2.25" />
          {{ $t('walletList.import') }}
        </button>
      </div>
    </div>

    <!-- Wallet cards -->
    <ul v-else class="space-y-3">
      <li
        v-for="wallet in wallets"
        :key="wallet.id"
        class="rounded-2xl border border-gray-200 dark:border-gh-700
        bg-white dark:bg-gh-800
        overflow-hidden transition-colors duration-200"
      >
        <!-- Card top: avatar + info -->
        <div class="flex items-center gap-4 px-4 pt-4 pb-3">
          <WalletAvatar :seed="wallet.id" />
          <div class="min-w-0 flex-1">
            <p class="font-semibold truncate leading-tight">{{ wallet.name }}</p>
            <div class="flex items-center gap-2 mt-0.5">
              <span class="text-xs text-gray-400 dark:text-gray-500">{{ formatDate(wallet.createdAt) }}</span>
              <span
                v-if="wallet.network"
                class="text-xs font-medium px-1.5 py-0.5 rounded"
                :class="wallet.network === 'mainnet'
                  ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                  : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'"
              >
                {{ wallet.network }}
              </span>
              <span
                v-if="wallet.encrypted"
                class="inline-flex items-center gap-1 text-xs text-yellow-500 font-medium"
              >
                <svg xmlns="http://www.w3.org/2000/svg" class="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                  <path fill-rule="evenodd" d="M12 1a5 5 0 00-5 5v3H6a2 2 0 00-2 2v9a2 2 0 002 2h12a2 2 0 002-2v-9a2 2 0 00-2-2h-1V6a5 5 0 00-5-5zm3 8V6a3 3 0 10-6 0v3h6z" clip-rule="evenodd" />
                </svg>
                {{ $t('walletList.encrypted') }}
              </span>
            </div>
          </div>
        </div>

        <!-- Card bottom: divider + actions -->
        <div class="border-t border-gray-200 dark:border-gh-700 flex">
          <button
            @click="load(wallet)"
            :disabled="loadingId === wallet.id"
            class="flex-1 py-2.5 text-sm font-medium transition
            text-blue-600 dark:text-blue-400
            hover:bg-blue-50 dark:hover:bg-blue-900/20
            disabled:opacity-50 disabled:cursor-not-allowed
            inline-flex items-center justify-center gap-2"
          >
            <svg
              v-if="loadingId === wallet.id"
              class="w-3.5 h-3.5 animate-spin"
              xmlns="http://www.w3.org/2000/svg"
              fill="none" viewBox="0 0 24 24"
            >
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
            </svg>
            {{ loadingId === wallet.id ? $t('walletList.loading') : $t('walletList.load') }}
          </button>

          <div class="w-px bg-gray-200 dark:bg-gh-700" />

          <button
            @click="confirmDelete(wallet)"
            :disabled="loadingId === wallet.id"
            class="flex-1 py-2.5 text-sm font-medium transition
            text-red-500 dark:text-red-400
            hover:bg-red-50 dark:hover:bg-red-900/20
            disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {{ $t('walletList.delete') }}
          </button>
        </div>
      </li>
    </ul>

    <!-- Unlock password: a modal over the list when a wallet was picked by
         hand; when auto-open stopped for the password, the loader screen
         itself instead (spinner → lock, form below), with no list showing. -->
    <component
      :is="inlineUnlock ? StartupScreen : 'div'"
      v-if="walletToUnlock"
      v-bind="inlineUnlock
        ? { title: walletToUnlock.name, subtitle: $t('walletList.unlockTitle') }
        : { class: 'fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-6' }"
    >
      <div
        class="space-y-4"
        :class="inlineUnlock ? '' : 'bg-white dark:bg-gh-900 border border-gray-100 dark:border-gh-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl'"
      >
        <template v-if="!inlineUnlock">
          <h3 class="text-base font-bold">{{ $t('walletList.unlockTitle') }}</h3>
          <p class="text-sm text-gray-500 dark:text-gray-400">
            {{ $t('walletList.unlockDesc', { name: walletToUnlock.name }) }}
          </p>
        </template>
        <div class="relative">
          <input
            ref="passwordInputEl"
            v-model="passwordInput"
            :type="showPassword ? 'text' : 'password'"
            :placeholder="$t('walletList.unlockPlaceholder')"
            @keyup.enter="doUnlock"
            class="w-full border border-gray-200 dark:border-gh-700 rounded-xl p-2.5 pr-10 text-sm
            bg-white dark:bg-gh-800 text-gray-900 dark:text-white
            focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <button
            type="button"
            @click="showPassword = !showPassword"
            class="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <EyeOff v-if="showPassword" class="w-4 h-4" />
            <Eye v-else class="w-4 h-4" />
          </button>
        </div>
        <p v-if="passwordError" class="text-sm text-red-500 dark:text-red-400">
          {{ passwordError }}
        </p>
        <button
          v-if="biometricReady"
          @click="unlockWithBiometric(walletToUnlock)"
          :disabled="loadingId === walletToUnlock.id"
          class="w-full py-2 rounded-xl text-sm font-medium transition
          bg-gray-100 hover:bg-gray-200 text-gray-700
          dark:bg-gh-800 dark:hover:bg-gh-700 dark:text-gray-300
          disabled:opacity-60 disabled:cursor-not-allowed
          inline-flex items-center justify-center gap-2"
        >
          <Fingerprint class="w-4 h-4" />
          {{ $t('biometric.useButton') }}
        </button>
        <div>
          <label class="block mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-400 dark:text-gray-500">
            {{ $t('settings.unlockDuration') }}
          </label>
          <select
            v-model="settings.unlockDuration"
            class="w-full px-3 py-2 rounded-lg text-sm
            bg-gray-100 dark:bg-gh-800
            text-gray-900 dark:text-white
            border border-gray-200 dark:border-gh-700
            transition-colors outline-none cursor-pointer"
          >
            <option v-for="opt in UNLOCK_DURATION_OPTIONS" :key="opt" :value="opt">
              {{ $t('settings.unlockDurationOptions.' + opt) }}
            </option>
          </select>
        </div>
        <div class="flex items-center justify-between gap-3">
          <span class="text-sm text-gray-700 dark:text-gray-300">{{ $t('settings.autoOpenLastWallet') }}</span>
          <button
            type="button"
            role="switch"
            :aria-checked="settings.autoOpenLastWallet"
            :aria-label="$t('settings.autoOpenLastWallet')"
            @click="settings.autoOpenLastWallet = !settings.autoOpenLastWallet"
            class="relative inline-flex h-6 w-11 items-center rounded-full transition-colors shrink-0"
            :class="settings.autoOpenLastWallet ? 'bg-blue-500' : 'bg-gray-300 dark:bg-gh-600'"
          >
            <span
              class="inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform"
              :class="settings.autoOpenLastWallet ? 'translate-x-6' : 'translate-x-1'"
            />
          </button>
        </div>
        <div class="flex gap-2 pt-1">
          <button
            @click="cancelUnlock"
            class="flex-1 py-2 rounded-xl text-sm font-medium transition
            bg-gray-100 hover:bg-gray-200 text-gray-700
            dark:bg-gh-800 dark:hover:bg-gh-700 dark:text-gray-300"
          >
            {{ $t('walletList.cancel') }}
          </button>
          <button
            @click="doUnlock"
            :disabled="!passwordInput || loadingId === walletToUnlock.id"
            class="flex-1 py-2 rounded-xl text-sm font-medium transition
            bg-blue-600 hover:bg-blue-700 text-white
            disabled:opacity-60 disabled:cursor-not-allowed
            inline-flex items-center justify-center gap-2"
          >
            <svg
              v-if="loadingId === walletToUnlock.id"
              class="w-3.5 h-3.5 animate-spin"
              xmlns="http://www.w3.org/2000/svg"
              fill="none" viewBox="0 0 24 24"
            >
              <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4" />
              <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
            </svg>
            {{ $t('walletList.unlockBtn') }}
          </button>
        </div>
      </div>
    </component>

    <!-- Delete confirmation modal -->
    <div
      v-if="walletToDelete"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-6"
    >
      <div class="bg-white dark:bg-gh-900 border border-gray-100 dark:border-gh-800 rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
        <h3 class="text-base font-bold">{{ $t('walletList.deleteTitle') }}</h3>
        <p class="text-sm text-gray-500 dark:text-gray-400">
          {{ $t('walletList.deleteConfirm', { name: walletToDelete.name }) }}
        </p>
        <div class="flex gap-2 pt-1">
          <button
            @click="walletToDelete = null"
            class="flex-1 py-2 rounded-xl text-sm font-medium transition
            bg-gray-100 hover:bg-gray-200 text-gray-700
            dark:bg-gh-800 dark:hover:bg-gh-700 dark:text-gray-300"
          >
            {{ $t('walletList.cancel') }}
          </button>
          <button
            @click="doDelete"
            class="flex-1 py-2 rounded-xl text-sm font-medium transition
            bg-red-600 hover:bg-red-700 text-white"
          >
            {{ $t('walletList.deleteConfirmBtn') }}
          </button>
        </div>
      </div>
    </div>

    <!-- ❌ Connection error modal -->
    <div
      v-if="connectionError"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-6"
    >
      <div class="bg-white dark:bg-gh-900 border border-gray-100 dark:border-gh-800 rounded-2xl p-6 w-full max-w-sm space-y-4 shadow-2xl">
        <!-- Icon -->
        <div class="flex items-center justify-center w-12 h-12 rounded-full bg-red-100 dark:bg-red-900/30 mx-auto">
          <svg xmlns="http://www.w3.org/2000/svg" class="w-6 h-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M18.364 5.636a9 9 0 010 12.728M15.536 8.464a5 5 0 010 7.072M6.343 6.343a9 9 0 000 12.728M9.172 9.172a5 5 0 000 7.071M12 12h.01" />
          </svg>
        </div>

        <!-- Title -->
        <div class="text-center space-y-1">
          <h3 class="text-base font-bold text-gray-900 dark:text-white">
            {{ $t('walletList.connectionErrorTitle') }}
          </h3>
          <p class="text-sm text-gray-500 dark:text-gray-400">
            {{ $t('walletList.connectionErrorDesc') }}
          </p>
        </div>

        <!-- Error detail (collapsible) -->
        <div v-if="connectionError.message" class="rounded-lg bg-gray-50 dark:bg-gh-800 px-3 py-2">
          <p class="text-xs font-mono text-red-500 dark:text-red-400 break-all">
            {{ connectionError.message }}
          </p>
        </div>

        <!-- Actions -->
        <div class="flex gap-2 pt-1">
          <button
            @click="connectionError = null"
            class="flex-1 py-2 rounded-xl text-sm font-medium transition
            bg-gray-100 hover:bg-gray-200 text-gray-700
            dark:bg-gh-800 dark:hover:bg-gh-700 dark:text-gray-300"
          >
            {{ $t('walletList.cancel') }}
          </button>
          <button
            @click="retryLoad"
            class="flex-1 py-2 rounded-xl text-sm font-medium transition
            bg-blue-600 hover:bg-blue-700 text-white"
          >
            {{ $t('walletList.retry') }}
          </button>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { useBackClose } from '@/composables/useBackClose'
import { passwordWaitMs, recordPasswordFailure, recordPasswordSuccess, waitSeconds } from "@/lib/passwordThrottle";
import { ref, computed, onMounted, watch, nextTick } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { Eye, EyeOff, Fingerprint, Plus, Download } from "lucide-vue-next";
import StartupScreen from "@/components/StartupScreen.vue";
import WalletAvatar from "@/components/WalletAvatar.vue";
import { nextPaint } from "@/lib/nextPaint";
import { getAllWallets, deleteWalletFull } from "@/stores/wallet_management";
import { loadWallet, getNavioClient, LAST_WALLET_KEY } from "@/stores/navio";
import { settings, unlockMaxAgeMs } from "@/stores/settings";
import { readWalletSession, isExtensionContext } from "@/lib/extensionSession";
import { UNLOCK_DURATIONS, rememberPassword, recallPassword, forgetPassword } from "@/lib/unlockCache";
import { biometricSupported, hasBiometricPassword, readBiometricPassword, storeBiometricPassword, forgetBiometricPassword } from "@/lib/biometric";

const UNLOCK_DURATION_OPTIONS = ["off", ...Object.keys(UNLOCK_DURATIONS)];

const { t: $t }        = useI18n();
const router           = useRouter();
const wallets          = ref([]);
const walletToDelete   = ref(null);
const walletToUnlock   = ref(null);
const passwordInput    = ref("");
const passwordError    = ref("");
const passwordInputEl  = ref(null);
const showPassword     = ref(false);
// The wallet in the unlock dialog has a biometric-protected password.
const biometricReady   = ref(false);

watch(walletToUnlock, async (val) => {
  if (!val) showPassword.value = false
  if (val) {
    await nextTick();
    passwordInputEl.value?.focus();
  }
});
const loadingId        = ref(null);
const connectionError  = ref(null); // { message, wallet }

// Optional: skip the list and go straight into the last-opened wallet. Only
// on a cold start — if a wallet is already live the user came back here on
// purpose (e.g. to switch wallets).
function findAutoOpenWallet() {
  if (!settings.autoOpenLastWallet || getNavioClient()) return null;
  return getAllWallets().find((w) => w.name === localStorage.getItem(LAST_WALLET_KEY)) ?? null;
}

// Decided synchronously so the list never renders first. An extension popup
// can't know until its session read returns, so it starts on the loader too.
const autoOpenName = ref(findAutoOpenWallet()?.name ?? "");
const autoOpening  = ref(!!autoOpenName.value || isExtensionContext());
// Auto-open stopped for a password: the unlock form takes over the loader
// screen rather than dropping to the list with a modal on top. Cleared when
// the user cancels to the list; after a successful unlock it keeps the
// loader up (walletToUnlock is gone by then) until the route changes.
const inlineUnlock = ref(false);
const showLoader   = computed(() => autoOpening.value || (inlineUnlock.value && !walletToUnlock.value));

onMounted(async () => {
  // Stay on the loader only if we're actually navigating into the wallet;
  // anything else (password needed, error, nothing to open) needs the list.
  const status = await autoOpen();
  if (status !== "ok") {
    inlineUnlock.value = status === "password_required";
    autoOpening.value = false;
    // The unlock dialog (if that's why we stopped) only exists now that the
    // loader is gone, so its own focus-on-open watcher ran too early.
    await nextTick();
    passwordInputEl.value?.focus();
  }
});

async function autoOpen() {
  localStorage.setItem('user_agreement_accepted', true);
  console.log("Listing wallets...");
  wallets.value = getAllWallets();
  console.log(JSON.stringify(wallets.value, null, 2));

  // In an extension popup, every open is a fresh page load, so the wallet
  // is never actually still in memory here — but if it was unlocked
  // elsewhere this browser session (extension only; no-op on mobile/web),
  // reuse the cached credentials instead of asking again.
  const session = await readWalletSession();
  if (session?.walletName) {
    const match = wallets.value.find((w) => w.name === session.walletName);
    if (match) {
      autoOpenName.value = match.name;
      let status;
      if (!match.encrypted) {
        status = await _doLoad(match, undefined);
      } else if (session.password) {
        status = await _doLoad(match, session.password, { silent: true });
      }
      if (status === "ok") return status;
    }
  }

  const last = findAutoOpenWallet();
  if (!last) return "none";
  autoOpenName.value = last.name;
  return load(last);
}

function formatDate(ts) {
  return new Date(ts).toLocaleDateString(undefined, {
    year: "numeric", month: "short", day: "numeric",
  });
}

async function load(wallet) {
  if (wallet.encrypted) {
    // Still inside the "keep unlocked" window from an earlier password
    // entry? Then open without asking. A stale entry (wrong_password) is
    // dropped inside _doLoad and we fall through to the prompt.
    const cached = await recallPassword(wallet.name, unlockMaxAgeMs());
    if (cached) {
      const status = await _doLoad(wallet, cached, { cached: true });
      if (status !== "wrong_password") return status;
    }
    // Biometric unlock (Android, opt-in): the password sits in the Keystore
    // behind a fingerprint / face prompt. A cancel falls through to typing it.
    biometricReady.value = settings.biometricUnlock && (await hasBiometricPassword(wallet.name));
    let biometricStatus = null;
    if (biometricReady.value) {
      biometricStatus = await unlockWithBiometric(wallet);
      if (biometricStatus === "ok") return biometricStatus;
    }
    walletToUnlock.value = wallet;
    passwordInput.value  = "";
    // Keep the "stored password is stale" hint from the biometric attempt.
    if (biometricStatus !== "wrong_password") passwordError.value = "";
    return "password_required";
  }
  return _doLoad(wallet, undefined);
}

async function unlockWithBiometric(wallet) {
  const r = await readBiometricPassword(wallet.name, {
    title: $t("biometric.promptTitle"),
    subtitle: $t("biometric.promptSubtitle", { name: wallet.name }),
    negativeButtonText: $t("walletList.cancel"),
  });
  if (r.status === "ok") {
    const status = await _doLoad(wallet, r.password, { cached: true });
    if (status === "wrong_password") {
      // Stored password is stale — forget it so the button disappears.
      await forgetBiometricPassword(wallet.name);
      biometricReady.value = false;
      passwordError.value = $t("biometric.staleStored");
    }
    return status;
  }
  if (r.status === "none") biometricReady.value = false;
  else if (r.status === "error") passwordError.value = r.message;
  return "cancelled";
}

async function doUnlock() {
  if (!walletToUnlock.value || !passwordInput.value) return;
  const wait = passwordWaitMs(walletToUnlock.value.name);
  if (wait) { passwordError.value = $t('password.wait', { seconds: waitSeconds(wait) }); return; }
  await _doLoad(walletToUnlock.value, passwordInput.value);
}

function cancelUnlock() {
  inlineUnlock.value   = false;
  walletToUnlock.value = null;
  passwordInput.value  = "";
  passwordError.value  = "";
}

// `cached`: password came from the unlock cache rather than the user — a
// wrong one is forgotten quietly, and a right one doesn't restart the timer.
async function _doLoad(wallet, password, { silent = false, cached = false } = {}) {
  console.log("Trying to load wallet : " + wallet.name);
  try {
    loadingId.value = wallet.id;
    passwordError.value = "";
    const walletNetwork = wallet.network ?? "testnet";
    // Let the spinner reach the screen before the SDK ties up the thread.
    await nextPaint();
    await loadWallet({
      wallet_id: wallet.name,
      network:   walletNetwork,
      password,
    });
    sessionStorage.setItem("walletId",   wallet.id);
    sessionStorage.setItem("walletName", wallet.name);
    sessionStorage.setItem("network",    walletNetwork);
    walletToUnlock.value = null;
    if (password && !silent && !cached) recordPasswordSuccess(wallet.name);
    if (password && !silent && !cached && unlockMaxAgeMs()) {
      await rememberPassword(wallet.name, password);
    }
    // Biometric unlock is on but this wallet was not enrolled yet (it was
    // turned on while another wallet was open): the password just typed is
    // the right one, so offer the prompt now and keep it for next time.
    if (password && !silent && !cached && settings.biometricUnlock && biometricSupported()
        && !(await hasBiometricPassword(wallet.name))) {
      await storeBiometricPassword(wallet.name, password, {
        title: $t("biometric.enrollPromptTitle"),
        negativeButtonText: $t("walletList.cancel"),
      });
    }
    router.push("/wallet/balance");
    return "ok";
  } catch (err) {
    if (err?.message === "wrong_password") {
      // Cached password is stale (silent auto-unlock attempt) — just leave
      // the wallet list showing so the user can unlock manually instead of
      // surfacing an error they didn't cause.
      if (cached) await forgetPassword(wallet.name);
      else if (!silent) {
        const wait = recordPasswordFailure(wallet.name);
        passwordError.value = wait
          ? $t('password.wait', { seconds: waitSeconds(wait) })
          : $t('walletList.wrongPassword');
      }
      return "wrong_password";
    }
    console.error("Wallet Load failed:", err);
    if (!silent) connectionError.value = { message: err?.message ?? String(err), wallet };
    return "error";
  } finally {
    loadingId.value = null;
  }
}

async function retryLoad() {
  const wallet = connectionError.value?.wallet;
  connectionError.value = null;
  if (wallet) await load(wallet);
}

function confirmDelete(wallet) {
  walletToDelete.value = wallet;
}

async function doDelete() {
  if (!walletToDelete.value) return;
  await deleteWalletFull(walletToDelete.value.id);
  await forgetPassword(walletToDelete.value.name);
  await forgetBiometricPassword(walletToDelete.value.name);
  if (localStorage.getItem(LAST_WALLET_KEY) === walletToDelete.value.name) {
    localStorage.removeItem(LAST_WALLET_KEY);
  }
  wallets.value = getAllWallets();
  walletToDelete.value = null;
}

// Hardware back closes what is open here instead of leaving the page.
useBackClose(() => !!walletToUnlock.value, () => { cancelUnlock() })
useBackClose(() => !!walletToDelete.value, () => { walletToDelete.value = null })
useBackClose(() => !!connectionError.value, () => { connectionError.value = null })
</script>