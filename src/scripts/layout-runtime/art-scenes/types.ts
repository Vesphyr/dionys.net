export type SceneRenderer = {
  resize: (width: number, height: number) => void;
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
