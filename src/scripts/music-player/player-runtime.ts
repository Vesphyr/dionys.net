type BindPlayerDocumentEventsOptions = {
  getPlayerRoot: () => HTMLElement | null;
  getPlaylistPanel: () => HTMLElement | null;
  isPlaylistOpen: () => boolean;
  closePlaylist: () => void;
};

export function bindPlayerDocumentEvents(
  options: BindPlayerDocumentEventsOptions,
): () => void {
  const { getPlayerRoot, getPlaylistPanel, isPlaylistOpen, closePlaylist } =
    options;

  const handleDocumentClick = (event: MouseEvent) => {
    const target = event.target;
    if (!isPlaylistOpen()) return;
    if (!(target instanceof Node)) return;

    const playerRoot = getPlayerRoot();
    const playlistPanel = getPlaylistPanel();
    if (playlistPanel?.contains(target) || playerRoot?.contains(target)) return;
    closePlaylist();
  };

  const handleDocumentKeydown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && isPlaylistOpen()) {
      closePlaylist();
    }
  };

  document.addEventListener("click", handleDocumentClick);
  document.addEventListener("keydown", handleDocumentKeydown);

  return () => {
    document.removeEventListener("click", handleDocumentClick);
    document.removeEventListener("keydown", handleDocumentKeydown);
  };
}
