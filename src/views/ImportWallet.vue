<template>
  <div
    class="p-6 space-y-6 bg-white text-gray-900 dark:bg-gh-900 dark:text-white min-h-screen transition-colors duration-300"
  >
    <!-- LOADING OVERLAY -->
    <div
      v-if="loading"
      class="fixed inset-0 z-50 flex flex-col items-center justify-center
      bg-black/60 backdrop-blur-sm text-white space-y-4"
    >
      <div class="w-14 h-14 border-4 border-white/30 border-t-white rounded-full animate-spin"></div>
      <p class="text-sm tracking-wide">{{ $t('wizard.initializingWallet') }}</p>
    </div>

    <h2 class="text-xl font-bold">{{ $t('wizard.importWallet') }}</h2>

    <!-- Network -->
    <div>
      <label class="block mb-2 font-semibold">{{ $t('wizard.network') }}</label>
      <select
        v-model="network"
        class="border border-gray-300 dark:border-gh-600 rounded p-2 w-full
        bg-white dark:bg-gh-800 transition-colors"
      >
        <option value="mainnet">{{ $t('wizard.mainnet') }}</option>
        <option value="testnet">{{ $t('wizard.testnet') }}</option>
      </select>
    </div>

    <!-- Wallet Name -->
    <div>
      <label class="block mb-2 font-semibold">{{ $t('wizard.walletName') }}</label>
      <input
        v-model="walletName"
        type="text"
        :placeholder="$t('wizard.walletNamePlaceholder')"
        class="w-full p-2 rounded-lg border border-gray-300 dark:border-gh-600
        bg-white dark:bg-gh-800"
      />
      <p v-if="walletName && !hasValidName" class="text-sm text-red-500 mt-1">
        {{ $t('wizard.walletNameRequired') }}
      </p>
    </div>

    <!-- MNEMONIC -->
    <div>
      <label class="block mb-2 font-semibold">{{ $t('wizard.seedPhrase') }}</label>
      <textarea
        v-model="mnemonic"
        rows="5"
        :placeholder="$t('wizard.seedPhraseHint')"
        class="w-full p-3 rounded-lg border border-gray-300 dark:border-gh-600
        bg-white dark:bg-gh-800 resize-none"
      />
      <p class="text-sm text-gray-500 mt-1">
        {{ $t('wizard.seedPhraseHint') }}
      </p>
    </div>

    <!-- DERIVATION (import type): navio-sdk 0.5.0 changed how words become
         keys. Core is navio-core's way and the default; Legacy is how Navio GO
         0.1.15 and earlier made wallets. The wrong one opens an empty wallet
         without any error, hence the hint below. -->
    <div>
      <label class="block mb-2 font-semibold">{{ $t('wizard.derivation') }}</label>
      <div class="space-y-2">
        <label
          v-for="opt in derivationOptions"
          :key="opt.value"
          class="flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors"
          :class="[
            derivation === opt.value
              ? 'border-blue-600 bg-blue-50 dark:bg-blue-900/20'
              : 'border-gray-300 dark:border-gh-600 bg-white dark:bg-gh-800',
            opt.disabled ? 'opacity-50 cursor-not-allowed' : ''
          ]"
        >
          <input
            v-model="derivation"
            type="radio"
            name="derivation"
            :value="opt.value"
            :disabled="opt.disabled"
            class="mt-1"
          />
          <span>
            <span class="block font-medium">{{ $t(opt.title) }}</span>
            <span class="block text-sm text-gray-500 dark:text-gray-400">{{ $t(opt.desc) }}</span>
          </span>
        </label>
      </div>
      <p class="text-xs text-gray-500 dark:text-gray-400 mt-2">
        {{ $t('wizard.derivationHint') }}
      </p>
    </div>

    <!-- START HEIGHT -->
    <div>
      <label class="block mb-2 font-semibold">{{ $t('wizard.startHeight') }}</label>
      <input
        v-model.number="startHeight"
        type="number"
        min="0"
        class="w-full p-2 rounded-lg border border-gray-300 dark:border-gh-600
        bg-white dark:bg-gh-800"
      />
    </div>

    <!-- PASSWORD -->
    <div>
      <label class="block mb-2 font-semibold">{{ $t('wizard.password') }}</label>
      <PasswordField v-model="password" />
      <div class="mt-2 h-2 w-full rounded bg-gray-200 dark:bg-gh-700 overflow-hidden">
        <div
          class="h-full transition-all duration-300"
          :class="strengthColor"
          :style="{ width: strengthPercent + '%' }"
        ></div>
      </div>
      <p class="text-xs mt-1 text-gray-500">
        {{ $t('wizard.passwordHint') }}
      </p>
      <p v-if="passwordProblem" class="text-sm text-red-500 mt-1">
        {{ $t(passwordProblem === 'name' ? 'wizard.passwordIsName' : 'wizard.passwordCommon') }}
      </p>
    </div>

    <!-- VERIFY PASSWORD -->
    <div>
      <label class="block mb-2 font-semibold">{{ $t('wizard.verifyPassword') }}</label>
      <PasswordField v-model="passwordVerify" />
      <p v-if="passwordVerify && !passwordsMatch" class="text-sm text-red-500 mt-1">
        {{ $t('wizard.passwordsDontMatch') }}
      </p>
    </div>

    <!-- BUTTON -->
    <button
      class="w-full text-white font-medium rounded-lg text-sm px-5 py-2.5 mb-2
      transition disabled:bg-gray-400 disabled:cursor-not-allowed
      bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-700"
      :disabled="!canImport"
      @click="doImport"
    >
      {{ $t('wizard.import') }}
    </button>
    <FormIssues :issues="issues" />

    <WizardNav :showBack="true" :showNext="false" />

    <!-- Connection error modal -->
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

        <!-- Error detail -->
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
            @click="retryImport"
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
import { passwordProblem as checkPassword } from "@/lib/passwordPolicy";
import { ref, computed, watch } from "vue";
import { useRouter } from "vue-router";
import WizardNav from "@/components/WizardNav.vue";
import PasswordField from "@/components/PasswordField.vue";
import FormIssues from "@/components/FormIssues.vue";
import { walletFormIssues, hasSpecialChar as specialChar } from "@/lib/walletFormIssues";
import { restoreWallet } from "@/stores/navio";

const router = useRouter();

const network        = ref("mainnet");
const walletName     = ref("");
const mnemonic       = ref("");
const startHeight    = ref(0);
const password       = ref("");
const passwordVerify = ref("");
const loading        = ref(false);
const connectionError = ref(null);
// "core" | "legacy". Core by default; phrases that are not 24/26 words can
// only be legacy and switch to it (see the watch below).
const derivation     = ref("core");

// navio-core's derivation needs 24 words (or a 26-word birthday phrase);
// any other length can only be an older Navio GO wallet.
const wordCount = computed(() => mnemonic.value.trim().split(/\s+/).filter(Boolean).length);
const coreAllowed = computed(() => wordCount.value === 0 || wordCount.value === 24 || wordCount.value === 26);

const derivationOptions = computed(() => [
  { value: "core",   title: "wizard.derivationCore",   desc: "wizard.derivationCoreDesc",   disabled: !coreAllowed.value },
  { value: "legacy", title: "wizard.derivationLegacy", desc: "wizard.derivationLegacyDesc", disabled: false },
]);

// A 12-word phrase can only be legacy: switch to it, and back to the core
// default once the phrase is 24/26 words again (only if the user had not
// picked legacy themselves).
let autoLegacy = false;
watch(coreAllowed, (ok) => {
  if (!ok && derivation.value === "core") { derivation.value = "legacy"; autoLegacy = true; }
  else if (ok && autoLegacy && derivation.value === "legacy") { derivation.value = "core"; autoLegacy = false; }
});
watch(derivation, (v, old) => { if (old !== undefined && v === "legacy" && coreAllowed.value) autoLegacy = false; });

const hasValidName   = computed(() => walletName.value.trim().length > 0);
const hasSpecialChar = computed(() => specialChar(password.value));
const passwordsMatch = computed(() => password.value === passwordVerify.value);
const passwordProblem = computed(() => checkPassword(password.value, walletName.value));

const strengthScore = computed(() => {
  let score = 0;
  if (password.value.length >= 6)    score++;
  if (password.value.length >= 10)   score++;
  if (/[A-Z]/.test(password.value))  score++;
  if (/[0-9]/.test(password.value))  score++;
  if (hasSpecialChar.value)           score++;
  return score;
});

const strengthPercent = computed(() => (strengthScore.value / 5) * 100);

const strengthColor = computed(() => {
  if (strengthScore.value <= 2) return "bg-red-500";
  if (strengthScore.value <= 4) return "bg-yellow-500";
  return "bg-green-500";
});

// The button is enabled exactly when nothing is listed. A derivation is
// always chosen (core by default), so it never needs listing.
const issues = computed(() => walletFormIssues({
  walletName:     walletName.value,
  mnemonic:       mnemonic.value,
  password:       password.value,
  passwordVerify: passwordVerify.value,
}));
const canImport = computed(() => issues.value.length === 0 && !!derivation.value);

async function doImport() {
  try {
    connectionError.value = null;
    loading.value = true;

    const result = await restoreWallet({
      wallet_name:  walletName.value.trim(),
      network:      network.value,
      mnemonic:     mnemonic.value.trim(),
      password:     password.value,
      startHeight:  startHeight.value,
      derivation:   derivation.value,
    });

    if (result && result.client) {
      sessionStorage.setItem("network", network.value);
      router.push("/wallet/balance");
    }
  } catch (err) {
    console.error("Import failed:", err);
    connectionError.value = { message: err?.message ?? String(err) };
  } finally {
    loading.value = false;
  }
}

function retryImport() {
  connectionError.value = null;
  doImport();
}

// Hardware back closes what is open here instead of leaving the page.
useBackClose(() => !!connectionError.value, () => { connectionError.value = null })
</script>