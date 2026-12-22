import type { ObjectDirective } from "vue";

// v-slide, on a .segmented control: the highlight glides to the newly chosen
// option instead of jumping. The option is found by its aria-pressed state; its
// box goes to CSS variables and the track draws the highlight itself. Until it
// is measured there is no [data-sliding] and the option's own background shows.

const place = (track: HTMLElement) => {
  const options = (Array.from(track.children) as HTMLElement[]).filter(
    (el) => el.offsetWidth > 0
  );
  const chosen = options.find((el) => el.getAttribute("aria-pressed") === "true");
  if (!chosen) {
    delete track.dataset.sliding;
    return;
  }
  const width = Math.max(...options.map((el) => el.offsetLeft + el.offsetWidth));
  const height = Math.max(...options.map((el) => el.offsetTop + el.offsetHeight));
  const box = {
    width,
    height,
    top: chosen.offsetTop,
    right: width - chosen.offsetLeft - chosen.offsetWidth,
    bottom: height - chosen.offsetTop - chosen.offsetHeight,
    left: chosen.offsetLeft,
  };
  for (const [name, px] of Object.entries(box)) {
    track.style.setProperty(`--slide-${name}`, `${px}px`);
  }
  track.dataset.sliding = "";
};

const cleanups = new WeakMap<HTMLElement, () => void>();

export const slide: ObjectDirective<HTMLElement> = {
  mounted(track) {
    // Sizes change with the window, the language and the font loading.
    const sizes = new ResizeObserver(() => place(track));
    [track, ...Array.from(track.children)].forEach((el) => sizes.observe(el));
    const choice = new MutationObserver(() => place(track));
    choice.observe(track, { subtree: true, attributeFilter: ["aria-pressed"] });
    place(track);
    cleanups.set(track, () => {
      sizes.disconnect();
      choice.disconnect();
    });
  },
  beforeUnmount(track) {
    cleanups.get(track)?.();
    cleanups.delete(track);
  },
};
