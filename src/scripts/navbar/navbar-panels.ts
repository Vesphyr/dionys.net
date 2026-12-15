import { registerPageScript } from "../page-lifecycle.ts";

type NavbarPanelId = "display-setting" | "art-style-setting";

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
    wirePanelButton("display-settings-switch", "display-setting", cleanups);

    const navbar = document.getElementById("navbar");
    if (navbar) {
      const updateScrolledState = () => {
        navbar.dataset.scrolled = window.scrollY > 18 ? "true" : "false";
      };
      updateScrolledState();
      window.addEventListener("scroll", updateScrolledState, { passive: true });
      cleanups.push(() =>
        window.removeEventListener("scroll", updateScrolledState),
      );
    }

    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
  },
});
