export type SceneRenderer = {
  resize: (width: number, height: number) => void;
  prewarmStep?: (width: number, height: number, dpr: number) => boolean;
  render: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    now: number,
    dt: number,
    advance: boolean,
  ) => void;
  isSettled?: () => boolean;
};
