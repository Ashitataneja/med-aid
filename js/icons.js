// Simple line icons (consistent on every phone, unlike emoji).
const svg = (path, size = 24) => `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

export const I = {
  mic: (s) => svg('<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8"/>', s),
  stop: (s) => svg('<rect x="6" y="6" width="12" height="12" rx="2"/>', s),
  clock: (s) => svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', s),
  bell: (s) => svg('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0"/>', s),
  ask: (s) => svg('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.2 2.4c-.5.2-.7.6-.7 1.1M12 16h.01"/>', s),
  folder: (s) => svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', s),
  play: (s) => svg('<path d="M7 5v14l11-7z"/>', s),
  check: (s) => svg('<path d="M5 12.5l4.5 4.5L19 7"/>', s),
  back: (s) => svg('<path d="M15 5l-7 7 7 7"/>', s),
  edit: (s) => svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>', s),
  pill: (s) => svg('<rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-35 12 12)"/><path d="M9.2 8.1l5.6 7.8" />', s),
  shield: (s) => svg('<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M9 12l2 2 4-4"/>', s),
  steth: (s) => svg('<path d="M6 3v5a5 5 0 0 0 10 0V3M11 13v2a5 5 0 0 0 10 0v-2"/><circle cx="21" cy="11" r="2"/>', s),
  chevron: (s) => svg('<path d="M9 5l7 7-7 7"/>', s),
  x: (s) => svg('<path d="M6 6l12 12M18 6L6 18"/>', s),
  snooze: (s) => svg('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M5 3L2 6M19 3l3 3"/>', s),
  sun: (s) => svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>', s),
  noon: (s) => svg('<circle cx="12" cy="12" r="5"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>', s),
  moon: (s) => svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>', s),
  type: (s) => svg('<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>', s),
};
