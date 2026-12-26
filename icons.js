'use strict';
const ICON_PATHS = {
  today: 'M3 18h18M6 18a6 6 0 0 1 12 0M12 5v3M4.5 10.5l2 1.5M19.5 10.5l-2 1.5',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  focus: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l3 2M9 2h6',
  log: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7',
  mistakes: 'M5 4h13v16H7a2 2 0 0 1-2-2zM5 17h13M9.5 8l4 4M13.5 8l-4 4',
  tube: 'M3 6h18v12H3zM10 9.5l5 2.5-5 2.5z',
  tools: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4v6M8 14v6',
  more: 'M4 6h16M4 12h16M4 18h16',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5',
  theme: 'M20 14A8 8 0 1 1 10 4a6.5 6.5 0 0 0 10 10z',
  plus: 'M12 5v14M5 12h14',
  play: 'M8 5l11 7-11 7z',
  cards: 'M7 7h13v12H7zM4 16V4h13',
  blurt: 'M4 20l4-1L19 8l-3-3L5 16zM13 8l3 3',
  routine: 'M4 6h16M4 12h10M4 18h13',
  notes: 'M5 4h14v16H5zM9 4v16',
  formulas: 'M17 5H7l6 7-6 7h10',
  review: 'M4 20V10M10 20V4M16 20v-7M2 20h20'
};
const icon = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON_PATHS[n] || ICON_PATHS.more}"/></svg>`;
