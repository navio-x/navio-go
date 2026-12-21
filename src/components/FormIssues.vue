<template>
  <!-- Why the form's submit button is disabled: one line per unmet
       requirement (keys from lib/walletFormIssues.js). Hidden when none. -->
  <div
    v-if="issues.length"
    role="status"
    aria-live="polite"
    class="rounded-lg bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/50 px-3 py-2"
  >
    <p class="text-sm font-medium text-amber-800 dark:text-amber-300">
      {{ $t('wizard.toContinue') }}
    </p>
    <ul class="mt-1 space-y-0.5">
      <li
        v-for="key in issues"
        :key="key"
        class="text-sm text-amber-700 dark:text-amber-200/90 flex gap-2"
      >
        <span aria-hidden="true">•</span>
        <span>{{ $t('wizard.' + key) }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup>
defineProps({
  issues: { type: Array, default: () => [] },
});
</script>
