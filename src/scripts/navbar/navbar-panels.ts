import { registerPageScript } from "../page-lifecycle.ts";

type NavbarPanelId = "art-style-setting";

async function togglePanel(panelId: NavbarPanelId) {
  const { panelManager } = await import("../../utils/panel-manager");
  await panelManager.togglePanel(panelId);
}

function wirePanelButton(
  buttonId: string,
  panelId: NavbarPanelId,
  cleanups: Array<() => void>,
) {
  const button = document.getElementById(buttonId);
  if (!(button instanceof HTMLElement)) return;

  const handleClick = async (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();

    try {
      await togglePanel(panelId);
    } catch (error) {
      console.error("Failed to load panel manager:", error);
      document.getElementById(panelId)?.classList.toggle("float-panel-closed");
    }
  };

  button.addEventListener("click", handleClick);
  cleanups.push(() => button.removeEventListener("click", handleClick));
}

registerPageScript("navbar-interactions", {
  shouldRun() {
    return document.getElementById("navbar") !== null;
  },
  init() {
    const cleanups: Array<() => void> = [];

    wirePanelButton("art-style-switch", "art-style-setting", cleanups);

    const searchBtn = document.getElementById("search-switch");
    if (searchBtn instanceof HTMLElement) {
      const handleSearchClick = (event: MouseEvent) => {
        event.preventDefault();
        event.stopPropagation();
        window.dispatchEvent(new CustomEvent("dionys:open-search"));
      };
      searchBtn.addEventListener("click", handleSearchClick);
      cleanups.push(() =>
        searchBtn.removeEventListener("click", handleSearchClick),
      );
    }

    const navbar = document.getElementById("navbar");
    if (navbar) {
      let lastScrolled: boolean | null = null;
      let rafId: number | null = null;

      const updateScrolledState = () => {
        const isScrolled = window.scrollY > 18;
        if (isScrolled === lastScrolled) return;
        lastScrolled = isScrolled;
        navbar.dataset.scrolled = isScrolled ? "true" : "false";
      };

      const scheduleScrolledUpdate = () => {
        if (rafId !== null) return;
        rafId = requestAnimationFrame(() => {
          rafId = null;
          updateScrolledState();
        });
      };

      updateScrolledState();
      window.addEventListener("scroll", scheduleScrolledUpdate, {
        passive: true,
      });
      cleanups.push(() => {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        window.removeEventListener("scroll", scheduleScrolledUpdate);
      });
    }

    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
  },
});
