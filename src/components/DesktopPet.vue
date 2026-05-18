<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";

type PetAction = "idle" | "wave" | "jump" | "happy" | "snack" | "balloon" | "pout" | "sleep";

type PetFrame = {
  action: PetAction;
  label: string;
  image: string;
  duration: number;
};

const idleFrame: PetFrame = {
  action: "idle",
  label: "待机中",
  image: "/pet/idle.jpg",
  duration: 0,
};

const actionFrames: PetFrame[] = [
  { action: "wave", label: "你好呀", image: "/pet/wave.jpg", duration: 2600 },
  { action: "jump", label: "蹦一下", image: "/pet/jump.jpg", duration: 2500 },
  { action: "happy", label: "抱抱猫", image: "/pet/happy-cat.jpg", duration: 2800 },
  { action: "snack", label: "补充能量", image: "/pet/snack.jpg", duration: 2800 },
  { action: "balloon", label: "一起飞", image: "/pet/balloon.jpg", duration: 3000 },
  { action: "pout", label: "再点一下嘛", image: "/pet/pout.jpg", duration: 2200 },
];

const idleActions: PetFrame[] = [
  { action: "wave", label: "路过打招呼", image: "/pet/wave.jpg", duration: 2600 },
  { action: "sleep", label: "呼噜...", image: "/pet/idle.jpg", duration: 4600 },
];

const POSITION_KEY = "zxz-ai-search-pet-position";
const PET_SIZE = 118;
const EDGE_PADDING = 16;

const frame = ref<PetFrame>(idleFrame);
const actionIndex = ref(0);
const position = ref({ x: 0, y: 0 });
const isDragging = ref(false);
const dragOffset = ref({ x: 0, y: 0 });
const movedDuringDrag = ref(false);
let resetTimer: number | undefined;
let idleTimer: number | undefined;

const petClass = computed(() => `pet-${frame.value.action}`);
const altText = computed(() => `桌宠形象：${frame.value.label}`);
const petPositionStyle = computed(() => ({
  left: `${position.value.x}px`,
  top: `${position.value.y}px`,
}));

function interact() {
  if (isDragging.value || movedDuringDrag.value) return;

  window.clearTimeout(resetTimer);
  window.clearTimeout(idleTimer);
  const nextFrame = actionFrames[actionIndex.value % actionFrames.length];
  frame.value = nextFrame;
  actionIndex.value += 1;
  resetTimer = window.setTimeout(() => {
    frame.value = idleFrame;
  }, nextFrame.duration);
}

function playIdleAction() {
  if (frame.value.action !== "idle" || isDragging.value) {
    scheduleIdleAction();
    return;
  }

  const nextFrame = idleActions[Math.floor(Math.random() * idleActions.length)];
  frame.value = nextFrame;
  resetTimer = window.setTimeout(() => {
    frame.value = idleFrame;
    scheduleIdleAction();
  }, nextFrame.duration);
}

function scheduleIdleAction() {
  window.clearTimeout(idleTimer);
  const delay = 4500 + Math.random() * 4500;
  idleTimer = window.setTimeout(playIdleAction, delay);
}

function clampPosition(x: number, y: number) {
  const maxX = Math.max(EDGE_PADDING, window.innerWidth - PET_SIZE - EDGE_PADDING);
  const maxY = Math.max(EDGE_PADDING, window.innerHeight - PET_SIZE - EDGE_PADDING);
  return {
    x: Math.min(Math.max(EDGE_PADDING, x), maxX),
    y: Math.min(Math.max(EDGE_PADDING, y), maxY),
  };
}

function savePosition() {
  localStorage.setItem(POSITION_KEY, JSON.stringify(position.value));
}

function setDefaultPosition() {
  const saved = localStorage.getItem(POSITION_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (typeof parsed.x === "number" && typeof parsed.y === "number") {
        position.value = clampPosition(parsed.x, parsed.y);
        return;
      }
    } catch {
      localStorage.removeItem(POSITION_KEY);
    }
  }
  position.value = clampPosition(window.innerWidth - PET_SIZE - 18, window.innerHeight - PET_SIZE - 18);
}

function startDrag(event: PointerEvent) {
  if (event.button !== 0) return;

  window.clearTimeout(idleTimer);
  isDragging.value = true;
  movedDuringDrag.value = false;
  dragOffset.value = {
    x: event.clientX - position.value.x,
    y: event.clientY - position.value.y,
  };
  (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
}

function dragPet(event: PointerEvent) {
  if (!isDragging.value) return;

  const nextPosition = clampPosition(
    event.clientX - dragOffset.value.x,
    event.clientY - dragOffset.value.y,
  );
  if (
    Math.abs(nextPosition.x - position.value.x) > 2 ||
    Math.abs(nextPosition.y - position.value.y) > 2
  ) {
    movedDuringDrag.value = true;
  }
  position.value = nextPosition;
}

function stopDrag(event: PointerEvent) {
  if (!isDragging.value) return;

  isDragging.value = false;
  savePosition();
  (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
  window.setTimeout(() => {
    movedDuringDrag.value = false;
  }, 0);
  scheduleIdleAction();
}

function handleResize() {
  position.value = clampPosition(position.value.x, position.value.y);
  savePosition();
}

onMounted(() => {
  setDefaultPosition();
  window.addEventListener("resize", handleResize);
  scheduleIdleAction();
});

onBeforeUnmount(() => {
  window.clearTimeout(resetTimer);
  window.clearTimeout(idleTimer);
  window.removeEventListener("resize", handleResize);
});
</script>

<template>
  <div class="desktop-pet-wrap" :class="{ dragging: isDragging }" :style="petPositionStyle">
    <div class="pet-bubble" aria-hidden="true">{{ frame.label }}</div>
    <button
      class="desktop-pet"
      :class="petClass"
      aria-label="拖动或点击桌宠互动"
      type="button"
      @click="interact"
      @pointerdown="startDrag"
      @pointermove="dragPet"
      @pointerup="stopDrag"
      @pointercancel="stopDrag"
    >
      <img class="pet-photo" :src="frame.image" :alt="altText" draggable="false" />
      <span class="pet-snore" aria-hidden="true">Zzz</span>
      <span class="pet-spark pet-spark-one" aria-hidden="true"></span>
      <span class="pet-spark pet-spark-two" aria-hidden="true"></span>
    </button>
  </div>
</template>
