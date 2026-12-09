/*
 * Иконки (inline SVG) и «блины» — круглые плашки разделов в цветах спортивных дисков.
 */
window.FC = window.FC || {};

FC.icons = (function () {
  const P = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
    dumbbell: '<path d="M6 7v10M3 9.5v5M18 7v10M21 9.5v5M6 12h12"/>',
    bowl: '<path d="M3 11h18a9 9 0 0 1-18 0z"/><path d="M12 11V7"/><path d="M12 7c0-2.2 1.6-3.5 4-3.5C16 5.7 14.4 7 12 7z"/>',
    chart: '<path d="M3 20h18"/><path d="M5 16l4-5 4 3 6-8"/>',
    stretch: '<circle cx="13" cy="4" r="2"/><path d="M13 7.5l-2 5.5 4 3 1 5"/><path d="M11 13l-5 2"/><path d="M13 9l5-3"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    play: '<path d="M7 4.5l12.5 7.5L7 19.5z" fill="currentColor"/>',
    pause: '<path d="M7 5v14M17 5v14" stroke-width="4"/>',
    upload: '<path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 16v4h16v-4"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V4H4v12h4"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14a6 6 0 0 1 3.5 6"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="M8.5 12h7M8.5 16h5"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
    inbox: '<path d="M3 13l3-8h12l3 8v6H3z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
    logout: '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4"/><path d="M6 12h10"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    send: '<path d="M4 12l16-8-6 16-2-7z"/>',
    film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    xcircle: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1"/><path d="M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>'
  };

  function icon(name, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || P.layers) + '</svg>';
  }

  /* Цвета соревновательных дисков */
  const PLATES = {
    red: { fill: '#e2342a', ink: '#ffffff' },
    blue: { fill: '#1c3fc6', ink: '#ffffff' },
    yellow: { fill: '#ffbf1f', ink: '#2a2200' },
    green: { fill: '#1f9d55', ink: '#ffffff' },
    black: { fill: '#26292f', ink: '#ffffff' },
    white: { fill: '#ecebe6', ink: '#26292f' },
    grey: { fill: '#b9bec9', ink: '#4a505e' }
  };
  const SECTION_ICON = { workouts: 'dumbbell', nutrition: 'bowl', progress: 'chart', mobility: 'stretch', recovery: 'moon', consult: 'video' };

  function plateColor(name) { return (PLATES[name] || PLATES.blue).fill; }

  /** Блин 100×100: диск, рёбра, ступица с иконкой, блик сверху-слева */
  function plate(colorName, iconName, locked) {
    const c = locked ? PLATES.grey : (PLATES[colorName] || PLATES.blue);
    const rim = colorName === 'white' && !locked ? 'rgba(0,0,0,.22)' : 'rgba(0,0,0,.22)';
    const ic = locked ? P.lock : (P[iconName] || P.layers);
    return '<svg class="plate" viewBox="0 0 100 100" aria-hidden="true">' +
      '<circle cx="50" cy="50" r="47" fill="' + c.fill + '"/>' +
      '<circle cx="50" cy="50" r="47" fill="none" stroke="' + rim + '" stroke-width="1.5"/>' +
      '<circle cx="50" cy="50" r="41" fill="none" stroke="' + rim + '" stroke-width="1.2"/>' +
      '<circle cx="50" cy="50" r="27" fill="#fff" fill-opacity=".13" stroke="' + rim + '" stroke-width="1.2"/>' +
      '<path d="M14 38 A38 38 0 0 1 38 13" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="3.5" stroke-linecap="round"/>' +
      '<path d="M86 62 A38 38 0 0 1 62 87" fill="none" stroke="#000" stroke-opacity=".14" stroke-width="3.5" stroke-linecap="round"/>' +
      '<circle cx="50" cy="50" r="17" fill="#e4e7ee" stroke="#8d95a5" stroke-width="1.5"/>' +
      '<circle cx="50" cy="50" r="13" fill="none" stroke="#c1c7d2" stroke-width="1"/>' +
      '<g transform="translate(40.5 40.5) scale(.79)" fill="none" stroke="#2a2f3a" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round">' + ic + '</g>' +
      '</svg>';
  }

  function sectionPlate(section, locked) {
    return plate(section.color, SECTION_ICON[section.id] || section.icon || 'layers', locked);
  }
  function sectionIcon(section) { return SECTION_ICON[section.id] || section.icon || 'layers'; }

  /** Логотип: штанга с блинами */
  const brandMark = '<svg class="brand-mark" viewBox="0 0 40 40" aria-hidden="true">' +
    '<circle cx="20" cy="20" r="19" fill="#e2342a"/><circle cx="20" cy="20" r="15" fill="none" stroke="rgba(0,0,0,.25)"/>' +
    '<circle cx="20" cy="20" r="7" fill="#e4e7ee"/><circle cx="20" cy="20" r="3" fill="#26292f"/>' +
    '<path d="M6 15 A15 15 0 0 1 15 6" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/></svg>';

  return { icon, plate, sectionPlate, sectionIcon, plateColor, PLATES, brandMark };
})();
