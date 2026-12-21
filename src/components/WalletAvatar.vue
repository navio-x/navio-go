<template>
  <!-- A wallet's tile on the wallet list: a gradient picked from the wallet's
       id (so each wallet keeps its colour and several are easy to tell
       apart) with a white wallet glyph. -->
  <div
    class="relative shrink-0 flex items-center justify-center rounded-2xl bg-gradient-to-br shadow-sm ring-1 ring-inset ring-white/15"
    :class="[gradient, sizeClass]"
    aria-hidden="true"
  >
    <!-- soft top highlight for depth -->
    <span class="absolute inset-0 rounded-2xl bg-gradient-to-b from-white/20 to-transparent" />
    <Wallet class="relative text-white drop-shadow-sm" :class="iconClass" :stroke-width="1.75" />
  </div>
</template>

<script setup>
import { computed } from "vue";
import { Wallet } from "lucide-vue-next";

const props = defineProps({
  /** Anything stable per wallet (its id); the same seed always gets the same colour. */
  seed: { type: String, default: "" },
  size: { type: String, default: "md" }, // "md" (list) | "lg" (empty state)
});

// Full class strings so Tailwind keeps them. The first one is the app's own
// blue→violet and is what an empty seed gets.
const GRADIENTS = [
  "from-blue-500 to-violet-600",
  "from-cyan-500 to-blue-600",
  "from-emerald-500 to-teal-600",
  "from-amber-500 to-orange-600",
  "from-rose-500 to-pink-600",
  "from-indigo-500 to-purple-600",
  "from-sky-500 to-indigo-600",
  "from-fuchsia-500 to-violet-600",
];

function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

const gradient = computed(() => (props.seed ? GRADIENTS[hash(props.seed) % GRADIENTS.length] : GRADIENTS[0]));
const sizeClass = computed(() => (props.size === "lg" ? "w-16 h-16" : "w-11 h-11"));
const iconClass = computed(() => (props.size === "lg" ? "w-8 h-8" : "w-5 h-5"));
</script>
