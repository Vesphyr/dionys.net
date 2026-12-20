export type PanelId = "art-style-setting";

class PanelManager {
  private activePanels: Set<PanelId> = new Set();
  private timers: Map<PanelId, ReturnType<typeof setTimeout>> = new Map();
  private versions: Map<PanelId, number> = new Map();
  private readonly duration = 100;

  private clearPendingTimer(panelId: PanelId): void {
    const timer = this.timers.get(panelId);
    if (timer !== undefined) {
      clearTimeout(timer);
      this.timers.delete(panelId);
    }
  }

  private bumpVersion(panelId: PanelId): number {
    const next = (this.versions.get(panelId) ?? 0) + 1;
    this.versions.set(panelId, next);
    return next;
  }

  private syncAriaExpanded(panelId: PanelId, expanded: boolean): void {
    document
      .querySelectorAll<HTMLElement>(`[aria-controls="${panelId}"]`)
      .forEach((trigger) => {
        trigger.setAttribute("aria-expanded", String(expanded));
      });
  }

  private animateIn(panel: HTMLElement, panelId: PanelId): Promise<void> {
    this.clearPendingTimer(panelId);
    const version = this.bumpVersion(panelId);

    return new Promise((resolve) => {
      panel.classList.remove("float-panel-closed");
      panel.style.opacity = "0";
      panel.style.transform = "";
      panel.style.pointerEvents = "none";
      panel.offsetHeight;
      panel.style.transition = `opacity ${this.duration}ms ease-out`;
      requestAnimationFrame(() => {
        if (this.versions.get(panelId) !== version) {
          resolve();
          return;
        }
        panel.style.opacity = "1";
        panel.style.pointerEvents = "auto";
        const timer = setTimeout(() => {
          this.timers.delete(panelId);
          if (this.versions.get(panelId) === version) {
            panel.style.transition = "";
          }
          resolve();
        }, this.duration);
        this.timers.set(panelId, timer);
      });
    });
  }

  private animateOut(panel: HTMLElement, panelId: PanelId): Promise<void> {
    this.clearPendingTimer(panelId);
    const version = this.bumpVersion(panelId);

    return new Promise((resolve) => {
      panel.style.transition = `opacity ${this.duration}ms ease-out`;
      panel.style.pointerEvents = "none";
      panel.style.opacity = "0";
      const timer = setTimeout(() => {
        this.timers.delete(panelId);
        if (this.versions.get(panelId) === version) {
          panel.classList.add("float-panel-closed");
          panel.style.transition = "";
          panel.style.opacity = "";
          panel.style.pointerEvents = "";
        }
        resolve();
      }, this.duration);
      this.timers.set(panelId, timer);
    });
  }

  hasOpenPanel(): boolean {
    if (this.activePanels.size > 0) return true;
    const panel = document.getElementById("art-style-setting");
    return Boolean(panel && !panel.classList.contains("float-panel-closed"));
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
      window.dispatchEvent(
        new CustomEvent("dionys:overlay-open", {
          detail: { source: panelId },
        }),
      );
      this.activePanels.add(panelId);
      this.syncAriaExpanded(panelId, true);
      await this.animateIn(panel, panelId);
      return true;
    }
    await this.closePanel(panelId);
    return false;
  }

  async closePanel(panelId: PanelId): Promise<void> {
    const panel = document.getElementById(panelId);
    this.activePanels.delete(panelId);
    this.syncAriaExpanded(panelId, false);
    if (panel && !panel.classList.contains("float-panel-closed")) {
      await this.animateOut(panel, panelId);
    }
  }

  async closeAllPanelsExcept(exceptPanelId?: PanelId): Promise<void> {
    const closingPromises = Array.from(this.activePanels)
      .filter((panelId) => panelId !== exceptPanelId)
      .map((panelId) => this.closePanel(panelId));
    await Promise.all(closingPromises);
  }

  resetOnNavigation(): void {
    const panelId: PanelId = "art-style-setting";
    this.clearPendingTimer(panelId);
    this.bumpVersion(panelId);
    this.activePanels.clear();
    const panel = document.getElementById(panelId);
    if (panel) {
      panel.classList.add("float-panel-closed");
      panel.style.transition = "";
      panel.style.opacity = "";
      panel.style.pointerEvents = "";
    }
    this.syncAriaExpanded(panelId, false);
  }
}

export const panelManager = new PanelManager();
