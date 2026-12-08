import { VERSION, keepOffline, lockPage, stored } from "./shell.ts";
import { BEST, SAMPLES, bestLine } from "./best.ts";

lockPage();
keepOffline("./");
const version = document.getElementById("version");
if (version) version.textContent = `Game Hub ${VERSION}`;

// `?sample` fills every card from built-in sample records (for pictures), never touching localStorage.
const sample = new URLSearchParams(location.search).has("sample");

function storedText(id: string): string | null {
  if (sample) return Object.prototype.hasOwnProperty.call(SAMPLES, id) ? SAMPLES[id]! : null;
  if (!Object.prototype.hasOwnProperty.call(BEST, id)) return null;
  const key = BEST[id]!.key;
  return key === null ? null : stored.get(key);
}

/** Puts each game's best line in its card. Only reads saved data, never writes it. */
function fillBest(): void {
  for (const card of document.querySelectorAll<HTMLElement>("[data-best]")) {
    const slot = card.querySelector(".best");
    if (!slot) continue;
    let line: string | null = null;
    try {
      line = bestLine(card.dataset.best ?? "", storedText(card.dataset.best ?? ""));
    } catch {
      line = null;
    }
    slot.textContent = line ?? "";
  }
}

fillBest();
addEventListener("pageshow", fillBest);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") fillBest();
});
