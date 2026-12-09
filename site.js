const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const smallScreen = window.matchMedia("(max-width: 47.99rem)");
const revealTargets = document.querySelectorAll("[data-reveal]");
const revealInset = 32;
const reel = document.querySelector(".reel");
const reelFrames = Array.from(reel.querySelectorAll(".reel-frame"));
const scenes = Array.from(document.querySelectorAll("[data-motion-scene]"), (element) => ({
  element,
  vertical: Array.from(element.querySelectorAll("[data-depth]")),
  horizontal: element.querySelector("[data-drift]"),
  reelIndex: reelFrames.indexOf(element),
}));
let pendingFrame;

const revealObserver = "IntersectionObserver" in window
  ? new IntersectionObserver((entries, observer) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-revealed");
        observer.unobserve(entry.target);
      }
    }, { threshold: 0, rootMargin: `0px 0px -${revealInset}px 0px` })
  : null;

function renderMotion() {
  pendingFrame = undefined;
  if (motionPreference.matches) return;

  const height = window.innerHeight;
  const strength = smallScreen.matches ? 0.55 : 1;
  const reelTop = reel.getBoundingClientRect().top;
  const frameStarts = [];
  let frameStart = reelTop;
  for (const frame of reelFrames) {
    frameStarts.push(frameStart);
    frameStart += frame.getBoundingClientRect().height;
  }

  const updates = [];
  for (const scene of scenes) {
    const bounds = scene.element.getBoundingClientRect();
    if (bounds.bottom < -160 || bounds.top > height + 160) continue;

    const top = scene.reelIndex < 0 ? bounds.top : frameStarts[scene.reelIndex];
    const center = top + bounds.height / 2;
    const progress = Math.max(-0.5, Math.min(0.5, (height / 2 - center) / (height + bounds.height)));
    const heroProgress = Math.max(0, Math.min(1, -top / bounds.height));
    const phase = scene.element.classList.contains("hero-stage") ? heroProgress : progress;
    for (const layer of scene.vertical) {
      updates.push([layer, "--parallax-y", Number(layer.dataset.depth) * phase * strength]);
    }
    if (scene.horizontal) {
      updates.push([scene.horizontal, "--parallax-x", Number(scene.horizontal.dataset.drift) * phase]);
    }
  }

  for (const [element, property, value] of updates) {
    element.style.setProperty(property, `${value.toFixed(2)}px`);
  }
}

function scheduleMotion() {
  if (!motionPreference.matches && pendingFrame === undefined) {
    pendingFrame = requestAnimationFrame(renderMotion);
  }
}

function matchMotionPreference() {
  const enabled = !motionPreference.matches && Boolean(revealObserver);
  revealObserver?.disconnect();
  if (enabled) {
    const revealLine = window.innerHeight - revealInset;
    for (const target of revealTargets) {
      if (target.classList.contains("is-revealed")) continue;
      if (target.getBoundingClientRect().top <= revealLine) {
        target.classList.add("is-revealed");
      } else {
        revealObserver.observe(target);
      }
    }
  }
  document.documentElement.classList.toggle("motion-enabled", enabled);
  scheduleMotion();
}

window.addEventListener("scroll", scheduleMotion, { passive: true });
window.addEventListener("resize", scheduleMotion, { passive: true });
motionPreference.addEventListener("change", matchMotionPreference);
matchMotionPreference();

const lightbox = document.querySelector(".lightbox");
const lightboxImage = lightbox.querySelector("img");
const lightboxCaption = lightbox.querySelector("figcaption");
const portraitButtons = Array.from(document.querySelectorAll("[data-portrait]"));
let currentPortrait = 0;
let trigger;
let touchStart;

function showPortrait(index) {
  currentPortrait = (index + portraitButtons.length) % portraitButtons.length;
  const portrait = portraitButtons[currentPortrait];
  const image = portrait.querySelector("img");
  lightboxImage.src = image.currentSrc || image.src;
  lightboxImage.alt = image.alt;
  lightboxCaption.textContent = `${portrait.dataset.caption} · ${currentPortrait + 1} of ${portraitButtons.length}`;
}

if (typeof lightbox.showModal === "function") {
  portraitButtons.forEach((button, index) => {
    button.addEventListener("click", () => {
      trigger = button;
      showPortrait(index);
      lightbox.showModal();
    });
  });

  lightbox.querySelectorAll("[data-step]").forEach((button) => {
    button.addEventListener("click", () => showPortrait(currentPortrait + Number(button.dataset.step)));
  });

  lightbox.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    showPortrait(currentPortrait + (event.key === "ArrowRight" ? 1 : -1));
  });

  lightboxImage.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") touchStart = { x: event.clientX, y: event.clientY };
  });
  lightboxImage.addEventListener("pointercancel", () => { touchStart = undefined; });
  lightboxImage.addEventListener("pointerup", (event) => {
    if (!touchStart) return;
    const x = event.clientX - touchStart.x;
    const y = event.clientY - touchStart.y;
    touchStart = undefined;
    if (Math.abs(x) > 44 && Math.abs(x) > Math.abs(y) * 1.45) {
      showPortrait(currentPortrait + (x < 0 ? 1 : -1));
    }
  });

  lightbox.addEventListener("click", (event) => {
    if (event.target === lightbox) lightbox.close();
  });
  lightbox.addEventListener("close", () => {
    touchStart = undefined;
    trigger?.focus({ preventScroll: true });
  });
}
