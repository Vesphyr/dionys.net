export interface IconDef {
  body: string;
  width: number;
  height: number;
}

export const PLAYER_ICONS: Record<string, IconDef> = {
  "material-symbols:album-outline": {
    body: '<path fill="currentColor" d="M12 16.5q1.875 0 3.188-1.312T16.5 12t-1.312-3.187T12 7.5T8.813 8.813T7.5 12t1.313 3.188T12 16.5m-.712-3.787Q11 12.425 11 12t.288-.712T12 11t.713.288T13 12t-.288.713T12 13t-.712-.288M12 22q-2.075 0-3.9-.788t-3.175-2.137T2.788 15.9T2 12t.788-3.9t2.137-3.175T8.1 2.788T12 2t3.9.788t3.175 2.137T21.213 8.1T22 12t-.788 3.9t-2.137 3.175t-3.175 2.138T12 22m0-2q3.35 0 5.675-2.325T20 12t-2.325-5.675T12 4T6.325 6.325T4 12t2.325 5.675T12 20m0-8"/>',
    width: 24,
    height: 24,
  },
  "material-symbols:block": {
    body: '<path fill="currentColor" d="M8.1 21.213q-1.825-.788-3.175-2.138T2.788 15.9T2 12t.788-3.9t2.137-3.175T8.1 2.788T12 2t3.9.788t3.175 2.137T21.213 8.1T22 12t-.788 3.9t-2.137 3.175t-3.175 2.138T12 22t-3.9-.788m8.825-2.887q.4-.3.75-.65t.65-.75L7.075 5.675q-.4.3-.75.65t-.65.75z"/>',
    width: 24,
    height: 24,
  },
  "material-symbols:close": {
    body: '<path fill="currentColor" d="M6.4 19L5 17.6l5.6-5.6L5 6.4L6.4 5l5.6 5.6L17.6 5L19 6.4L13.4 12l5.6 5.6l-1.4 1.4l-5.6-5.6z"/>',
    width: 24,
    height: 24,
  },
  "material-symbols:error": {
    body: '<path fill="currentColor" d="M12.713 16.713Q13 16.425 13 16t-.288-.712T12 15t-.712.288T11 16t.288.713T12 17t.713-.288M11 13h2V7h-2zm1 9q-2.075 0-3.9-.788t-3.175-2.137T2.788 15.9T2 12t.788-3.9t2.137-3.175T8.1 2.788T12 2t3.9.788t3.175 2.137T21.213 8.1T22 12t-.788 3.9t-2.137 3.175t-3.175 2.138T12 22"/>',
    width: 24,
    height: 24,
  },
  "material-symbols:keyboard-arrow-down-rounded": {
    body: '<path fill="currentColor" d="M11.625 14.913q-.175-.063-.325-.213l-4.6-4.6q-.275-.275-.275-.7t.275-.7t.7-.275t.7.275l3.9 3.9l3.9-3.9q.275-.275.7-.275t.7.275t.275.7t-.275.7l-4.6 4.6q-.15.15-.325.213t-.375.062t-.375-.062"/>',
    width: 24,
    height: 24,
  },
  "material-symbols:pause": {
    body: '<path fill="currentColor" d="M14 19V5h4v14zm-8 0V5h4v14z"/>',
    width: 24,
    height: 24,
  },
  "material-symbols:play-arrow": {
    body: '<path fill="currentColor" d="M8 19V5l11 7z"/>',
    width: 24,
    height: 24,
  },
  "material-symbols:progress-activity": {
    body: '<path fill="currentColor" d="M8.125 21.213q-1.825-.788-3.187-2.15t-2.15-3.188T2 11.988t.788-3.875t2.15-3.175t3.187-2.15T12 2q.425 0 .713.288T13 3t-.288.713T12 4Q8.675 4 6.337 6.338T4 12t2.338 5.663T12 20t5.663-2.337T20 12q0-.425.288-.712T21 11t.713.288T22 12q0 2.05-.788 3.875t-2.15 3.188t-3.175 2.15t-3.875.787t-3.887-.787"/>',
    width: 24,
    height: 24,
  },
  "material-symbols:queue-music": {
    body: '<path fill="currentColor" d="M16 20q-1.25 0-2.125-.875T13 17t.875-2.125T16 14q.275 0 .525.038T17 14.2V6h5v2h-3v9q0 1.25-.875 2.125T16 20M3 16v-2h8v2zm0-4v-2h12v2zm0-4V6h12v2z"/>',
    width: 24,
    height: 24,
  },
  "material-symbols:repeat": {
    body: '<path fill="currentColor" d="m7 22l-4-4l4-4l1.4 1.45L6.85 17H17v-4h2v6H6.85l1.55 1.55zM5 11V5h12.15L15.6 3.45L17 2l4 4l-4 4l-1.4-1.45L17.15 7H7v4z"/>',
    width: 24,
    height: 24,
  },
  "material-symbols:repeat-one": {
    body: '<path fill="currentColor" d="M11.5 15v-4.5H10V9h3v6zM7 22l-4-4l4-4l1.4 1.45L6.85 17H17v-4h2v6H6.85l1.55 1.55zM5 11V5h12.15L15.6 3.45L17 2l4 4l-4 4l-1.4-1.45L17.15 7H7v4z"/>',
    width: 24,
    height: 24,
  },
  "material-symbols:shuffle": {
    body: '<path fill="currentColor" d="M14 20v-2h2.6l-3.175-3.175L14.85 13.4L18 16.55V14h2v6zm-8.6 0L4 18.6L16.6 6H14V4h6v6h-2V7.4zm3.775-9.425L4 5.4L5.4 4l5.175 5.175z"/>',
    width: 24,
    height: 24,
  },
  "material-symbols:skip-next": {
    body: '<path fill="currentColor" d="M16.5 18V6h2v12zm-11 0V6l9 6z"/>',
    width: 24,
    height: 24,
  },
  "material-symbols:skip-previous": {
    body: '<path fill="currentColor" d="M5.5 18V6h2v12zm13 0l-9-6l9-6z"/>',
    width: 24,
    height: 24,
  },
};
