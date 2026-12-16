const drawings = {
  dispatches:
    '<rect x="17" y="5" width="32" height="42" rx="5" fill="#9cc9ff"/><rect x="11" y="11" width="32" height="40" rx="4" fill="#246bcf"/><path d="M19 19h16m-16 6h11" stroke="#fff" stroke-width="3"/><rect x="4" y="29" width="32" height="22" rx="4" fill="#114996"/><path d="M5 32l15 10 15-10" stroke="#9ddcff" stroke-width="2.5"/>',
  storage:
    '<path fill="#da8716" d="M3 15q0-5 5-5h13l6 6h19q5 0 5 5v22H3Z"/><rect x="8" y="19" width="38" height="25" rx="2" fill="#fff1c7"/><path fill="#ffbf38" d="M8 25h43q4 0 3 5l-4 15q-1 3-5 3H7q-5 0-4-5l2-14q1-4 3-4"/><path d="M12 33h15" stroke="#fff0be" stroke-width="3"/>',
  mdsdv:
    '<rect x="8" y="6" width="35" height="44" rx="5" fill="#138b76"/><path stroke="#baf3df" stroke-width="3" d="M16 16h19m-19 8h13m-13 8h6"/><path stroke="#084d4a" stroke-width="6" d="M43 42l8 9"/><circle cx="36" cy="35" r="11" stroke="#095f56" stroke-width="4" fill="#dafbf4"/><path stroke="#5cc3ad" stroke-width="2" d="M31 35h10"/>',
  "card-policies":
    '<g transform="rotate(-13 28 26)"><rect x="6" y="9" width="43" height="29" rx="5" fill="#96c8fb"/><path stroke="#3d70ac" stroke-width="6" d="M6 18h43"/></g><rect x="6" y="20" width="47" height="30" rx="5" fill="#214eb4"/><rect x="12" y="27" width="9" height="7" rx="1.5" fill="#ffd974"/><path stroke="#c3dbff" stroke-width="2.5" d="M13 41h14m6 0h3m5 0h4"/>',
  "service-fees":
    '<rect x="16" y="8" width="33" height="39" rx="5" fill="#a5e5c7"/><path fill="#208158" d="M8 6h31v45l-5-3-5 3-5-3-5 3-5-3-6 3Z"/><path stroke="#e2fff1" stroke-width="3" d="M15 16h17M15 24h13m-13 8h6"/><circle cx="40" cy="37" r="12" fill="#ffbd4c"/><path stroke="#905111" stroke-width="2.5" d="M36 42l8-10m-8 1h.1m7.9 8h.1"/>',
  blog: '<rect x="7" y="8" width="44" height="39" rx="5" fill="#9ad6ee"/><path fill="#13638d" d="M7 6h37v38q0 5 5 5H11q-6 0-6-6V8q0-2 2-2"/><rect x="12" y="14" width="14" height="12" rx="2" fill="#85dcf2"/><path stroke="#fff" stroke-width="2.5" d="M32 16h5m-5 8h5M13 33h24m-24 7h16"/>',
  "rate-quote":
    '<path d="M3 27 23 7h20q6 0 6 6v20L29 53z" fill="#ffcd89"/><path d="M5 29 23 11h16q5 0 5 5v16L26 50q-3 3-6 0L5 35q-3-3 0-6" fill="#d97123"/><circle cx="36" cy="19" r="3" fill="#fff1da"/><path stroke="white" stroke-width="3" d="M15 31h16"/><circle cx="20" cy="25" r="2" fill="white"/><circle cx="26" cy="37" r="2" fill="white"/>',
  cof: '<rect x="6" y="31" width="11" height="17" rx="2" fill="#92caff"/><rect x="22" y="24" width="11" height="24" rx="2" fill="#3986de"/><rect x="38" y="18" width="11" height="30" rx="2" fill="#184e9e"/><path d="M6 24 20 14l10 2L47 5m-9 0h9v7" stroke="#136d65" stroke-width="3.5"/>',
  "quiz-bank":
    '<path d="M3 13q14-4 25 3 11-7 25-3v35q-14-4-25 2-11-6-25-2Z" fill="#164a8a"/><path d="M7 8q12-3 21 4v33q-9-7-21-4Z" fill="#508ddd"/><path d="M49 8q-12-3-21 4v33q9-7 21-4Z" fill="#bcdcff"/><path d="M13 17l9 2m-9 6 9 2m-9 6 6 1" stroke="white" stroke-width="2.6"/><path d="m33 25 4 4 7-10" stroke="#135798" stroke-width="3"/>',
};
export function artwork(id) {
  return (
    '<svg class="art" viewBox="0 0 56 56" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    drawings[id] +
    "</svg>"
  );
}
