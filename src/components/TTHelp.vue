<script setup lang="ts">
// What a TT (tap-toggle) key does, for people who have never met one. It shows
// while the button is hovered or focused, which is also what a tap does.
import HelpCircleOutlineIcon from "icons/HelpCircleOutline.vue";

const blur = (e: KeyboardEvent) => (e.currentTarget as HTMLElement).blur();
</script>

<template>
  <!-- On phones the panel takes the width of the box around the TT controls. -->
  <span class="tt-help sm:relative">
    <button
      type="button"
      class="flex h-7 w-7 cursor-help items-center justify-center rounded-full text-ink-muted hover:bg-fill hover:text-ink"
      :aria-label="$t('ttHelp.title')"
      aria-describedby="tt-help"
      @keydown.esc="blur"
    >
      <help-circle-outline-icon :size="18" />
    </button>
    <!-- The padding bridges the gap, so the pointer can move onto the panel. -->
    <span
      id="tt-help"
      role="tooltip"
      class="tt-help-panel absolute inset-x-0 top-9 z-40 block pt-2 sm:left-0 sm:right-auto sm:top-full sm:w-96"
    >
      <span class="menu glass-solid block space-y-3 p-4">
        <strong class="break-phrases block text-base font-semibold">
          {{ $t("ttHelp.title") }}
        </strong>
        <span
          v-for="use in ['hold', 'double']"
          :key="use"
          class="flex items-center gap-3"
        >
          <!-- The TT key is pressed, and the layout in use follows. -->
          <span class="demo" :class="`demo-${use}`" aria-hidden="true">
            <span class="demo-key">TT</span>
            <span class="demo-layouts">
              <span class="demo-current"></span>
              <span>0</span>
              <span>1</span>
            </span>
          </span>
          <span class="min-w-0">
            <strong class="block font-medium">
              {{ $t(`ttHelp.${use}.name`) }}
            </strong>
            <span class="text-ink-soft">{{ $t(`ttHelp.${use}.use`) }}</span>
          </span>
        </span>
        <span class="block">
          <strong class="block font-medium">{{ $t("ttHelp.how") }}</strong>
          <span class="block text-ink-soft"> 1. {{ $t("ttHelp.step1") }} </span>
          <span class="block text-ink-soft">
            2. {{ $t("ttHelp.step2", { target: $t("ttLayout") }) }}
          </span>
          <span class="block text-ink-soft">
            3. {{ $t("ttHelp.step3", { assign: $t("assignTTKey") }) }}
          </span>
        </span>
        <span class="block text-ink-soft">
          {{ $t("ttHelp.global", { global: $t("isGlobalTTKey") }) }}
        </span>
      </span>
    </span>
  </span>
</template>

<style scoped lang="scss">
.tt-help-panel {
  visibility: hidden;
  opacity: 0;
  transition:
    opacity var(--ui-duration-fast),
    visibility 0s var(--ui-duration-fast);

  .tt-help:hover &,
  .tt-help:focus-within & {
    visibility: visible;
    opacity: 1;
    transition-delay: 0s;
  }
}

.demo {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.5rem;
  border-radius: var(--ui-radius-control);
  background-color: var(--sk-tray);
  padding: 0.5rem;
  font-size: 0.75rem;
  font-weight: 500;
  line-height: 1;
}

.demo-key {
  display: flex;
  width: 2rem;
  height: 2rem;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--sk-key-edge);
  border-radius: var(--ui-radius-thumb);
  background-color: var(--sk-key);
  box-shadow: 0 2px 0 var(--sk-key-edge);
}

.demo-layouts {
  position: relative;
  display: flex;
  border-radius: var(--ui-radius-thumb);
  background-color: var(--ui-fill);
  padding: 0.125rem;

  > span {
    position: relative;
    display: flex;
    width: 1.5rem;
    height: 1.5rem;
    align-items: center;
    justify-content: center;
  }
  > .demo-current {
    position: absolute;
    border-radius: var(--ui-radius-kbd);
    background-color: var(--ui-segment);
    box-shadow: 0 1px 2px rgb(0 0 0 / 0.15);
  }
}

// They run only while the panel is open, so they start from the beginning.
@media (prefers-reduced-motion: no-preference) {
  .tt-help:hover,
  .tt-help:focus-within {
    // Not the shorthand: without a name the build turns it into "none".
    .demo-key,
    .demo-current {
      animation-duration: 3.6s;
      animation-timing-function: ease-out;
    }
    .demo-hold .demo-key {
      animation-name: hold-key;
      animation-iteration-count: infinite;
    }
    .demo-hold .demo-current {
      animation-name: hold-layout;
      animation-iteration-count: infinite;
    }
    .demo-double .demo-key,
    .demo-double .demo-current {
      animation-duration: 6s;
      animation-iteration-count: infinite;
    }
    .demo-double .demo-key {
      animation-name: double-key;
    }
    .demo-double .demo-current {
      animation-name: double-layout;
    }
  }
}

// In full: what a keyframe leaves out blends into the next one that has it.
@mixin released {
  border-color: var(--sk-key-edge);
  background-color: var(--sk-key);
  box-shadow: 0 2px 0 var(--sk-key-edge);
  color: inherit;
  transform: none;
}

@mixin pressed {
  border-color: var(--ui-accent);
  background-color: var(--ui-accent);
  box-shadow: 0 0 0 var(--ui-accent);
  color: var(--ui-on-accent);
  transform: translateY(2px);
}

@keyframes hold-key {
  0%,
  20%,
  70%,
  100% {
    @include released;
  }
  23%,
  67% {
    @include pressed;
  }
}

@keyframes hold-layout {
  0%,
  22%,
  73%,
  100% {
    transform: none;
  }
  27%,
  68% {
    transform: translateX(100%);
  }
}

// Twice to the other layout, twice back.
@keyframes double-key {
  0%,
  10%,
  13%,
  15%,
  18%,
  60%,
  63%,
  65%,
  68%,
  100% {
    @include released;
  }
  11%,
  12%,
  16%,
  17%,
  61%,
  62%,
  66%,
  67% {
    @include pressed;
  }
}

@keyframes double-layout {
  0%,
  16%,
  69%,
  100% {
    transform: none;
  }
  19%,
  66% {
    transform: translateX(100%);
  }
}

// Just the outcome.
@media (prefers-reduced-motion: reduce) {
  .demo-hold .demo-key {
    @include pressed;
  }
  .demo-current {
    transform: translateX(100%);
  }
}
</style>
