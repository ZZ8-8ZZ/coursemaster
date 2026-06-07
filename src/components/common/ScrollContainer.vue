<template>
  <div 
    class="scroll-container overflow-auto custom-scrollbar" 
    :class="[
      horizontal ? 'overflow-x-auto' : 'overflow-x-hidden',
      vertical ? 'overflow-y-auto' : 'overflow-y-hidden'
    ]"
    :style="containerStyle"
  >
    <slot></slot>
  </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
  height: {
    type: [String, Number],
    default: 'auto'
  },
  maxHeight: {
    type: [String, Number],
    default: 'none'
  },
  horizontal: {
    type: Boolean,
    default: true
  },
  vertical: {
    type: Boolean,
    default: true
  }
});

const formatValue = (val) => {
  if (typeof val === 'number') return `${val}px`;
  return val;
};

const containerStyle = computed(() => ({
  height: formatValue(props.height),
  maxHeight: formatValue(props.maxHeight)
}));
</script>

<style scoped>
.scroll-container {
  scrollbar-width: thin;
  scrollbar-color: rgba(203, 213, 225, 0.4) transparent;
}

.scroll-container::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.scroll-container::-webkit-scrollbar-track {
  background: transparent;
}

.scroll-container::-webkit-scrollbar-thumb {
  background-color: rgba(203, 213, 225, 0.4);
  border-radius: 20px;
}

.scroll-container::-webkit-scrollbar-thumb:hover {
  background-color: rgba(148, 163, 184, 0.6);
}

/* 兼容深色模式（如果以后有的话） */
@media (prefers-color-scheme: dark) {
  .scroll-container {
    scrollbar-color: rgba(71, 85, 105, 0.4) transparent;
  }
  .scroll-container::-webkit-scrollbar-thumb {
    background-color: rgba(71, 85, 105, 0.4);
  }
}
</style>
