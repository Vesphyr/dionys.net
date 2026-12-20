import type { PanelId } from "../utils/panel-manager";

let panelManagerInitialization: Promise<unknown> | null = null;

export async function initializePanelManager(): Promise<unknown> {
  if (!panelManagerInitialization) {
    panelManagerInitialization = (async () => {
      try {
        const { panelManager } = await import("../utils/panel-manager");
        const layoutWindow = window as Window & {
          __panelManagerOutsideClickBound?: boolean;
        };

        function setClickOutsideToClose(
          panel: string,
          ignores: string[],
        ): void {
          document.addEventListener("click", async (event) => {
            const target = event.target;
            if (!(target instanceof Node)) return;

            for (const ignoreId of ignores) {
              const ignoreElement = document.getElementById(ignoreId);
              if (ignoreElement === target || ignoreElement?.contains(target)) {
                return;
              }
            }

            await panelManager.closePanel(panel as PanelId);
          });
        }

        if (!layoutWindow.__panelManagerOutsideClickBound) {
          layoutWindow.__panelManagerOutsideClickBound = true;

          setClickOutsideToClose("art-style-setting", [
            "art-style-setting",
            "art-style-switch",
          ]);

          document.addEventListener("keydown", async (event) => {
            if (event.key !== "Escape" || !panelManager.hasOpenPanel()) return;
            const panel = document.getElementById("art-style-setting");
            const active = document.activeElement;
            const focusInsidePanel = Boolean(
              panel && active instanceof Node && panel.contains(active),
            );
            await panelManager.closePanel("art-style-setting");
            if (focusInsidePanel) {
              document.getElementById("art-style-switch")?.focus();
            }
          });

          document.addEventListener("astro:after-swap", () => {
            panelManager.resetOnNavigation();
          });

          window.addEventListener("dionys:overlay-open", (event) => {
            const source = (event as CustomEvent<{ source?: string }>).detail
              ?.source;
            if (source !== "art-style-setting") {
              void panelManager.closePanel("art-style-setting");
            }
          });
        }

        return panelManager;
      } catch (error) {
        console.error("Failed to initialize panel manager:", error);
        return null;
      }
    })();
  }

  return panelManagerInitialization;
}
