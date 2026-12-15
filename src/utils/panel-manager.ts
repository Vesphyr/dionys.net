export type PanelId = "display-setting" | "art-style-setting";

class PanelManager {
  private activePanels: Set<PanelId> = new Set();
  private readonly duration = 100;

  private animateIn(panel: HTMLElement): Promise<void> {
    return new Promise((resolve) => {
      panel.classList.remove("float-panel-closed");
      panel.style.opacity = "0";
      panel.style.transform = "";
      panel.style.pointerEvents = "none";
      panel.offsetHeight;
      panel.style.transition = `opacity ${this.duration}ms ease-out`;
      requestAnimationFrame(() => {
        panel.style.opacity = "1";
        panel.style.pointerEvents = "auto";
        setTimeout(() => {
          panel.style.transition = "";
          resolve();
        }, this.duration);
      });
    });
  }

  private animateOut(panel: HTMLElement): Promise<void> {
    return new Promise((resolve) => {
      panel.style.transition = `opacity ${this.duration}ms ease-out`;
      panel.style.pointerEvents = "none";
      panel.style.opacity = "0";
      setTimeout(() => {
        panel.classList.add("float-panel-closed");
        panel.style.transition = "";
        panel.style.opacity = "";
        panel.style.pointerEvents = "";
        resolve();
      }, this.duration);
    });
  }

  async togglePanel(panelId: PanelId, forceState?: boolean): Promise<boolean> {
    const panel = document.getElementById(panelId);
    if (!panel) {
      return false;
    }
    const isClosed = panel.classList.contains("float-panel-closed");
    const shouldOpen = forceState !== undefined ? forceState : isClosed;
    if (shouldOpen) {
      await this.closeAllPanelsExcept(panelId);
      await this.animateIn(panel);
      this.activePanels.add(panelId);
      return true;
    }
    await this.closePanel(panelId);
    return false;
  }

  async closePanel(panelId: PanelId): Promise<void> {
    const panel = document.getElementById(panelId);
    if (panel && !panel.classList.contains("float-panel-closed")) {
      await this.animateOut(panel);
      this.activePanels.delete(panelId);
    }
  }

  async closeAllPanelsExcept(exceptPanelId?: PanelId): Promise<void> {
    const closingPromises = Array.from(this.activePanels)
      .filter((panelId) => panelId !== exceptPanelId)
      .map((panelId) => this.closePanel(panelId));
    await Promise.all(closingPromises);
  }
}

export const panelManager = new PanelManager();
