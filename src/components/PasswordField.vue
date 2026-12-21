<template>
  <!-- A password input with an eye button that shows/hides what was typed.
       Same look as the toggle on LockScreen.vue. -->
  <div class="relative">
    <input
      :id="id"
      :value="modelValue"
      :type="visible ? 'text' : 'password'"
      :autocomplete="autocomplete"
      autocapitalize="off"
      autocorrect="off"
      spellcheck="false"
      class="w-full p-2 pr-10 rounded-lg border border-gray-300 dark:border-gh-600
      bg-white dark:bg-gh-800"
      @input="$emit('update:modelValue', $event.target.value)"
    />
    <button
      type="button"
      class="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
      :aria-label="$t(visible ? 'wizard.hidePassword' : 'wizard.showPassword')"
      :aria-pressed="visible"
      @click="visible = !visible"
    >
      <EyeOff v-if="visible" class="w-4 h-4" />
      <Eye v-else class="w-4 h-4" />
    </button>
  </div>
</template>

<script setup>
import { ref } from "vue";
import { Eye, EyeOff } from "lucide-vue-next";

defineProps({
  modelValue: { type: String, default: "" },
  id: { type: String, default: undefined },
  autocomplete: { type: String, default: "new-password" },
});
defineEmits(["update:modelValue"]);

const visible = ref(false);
</script>
