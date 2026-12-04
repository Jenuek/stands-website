/* Projects map (MapLibre GL, OpenFreeMap tiles): list beside the map, clustered pins, summary card per pin */
(function () {
  var el = document.getElementById('pmap');
  if (!el || !window.maplibregl) return;
  var data = JSON.parse(document.getElementById('pmap-data').textContent);
  var t = JSON.parse(document.getElementById('pmap-i18n').textContent);
  var ko = t.lang !== 'en';
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var list = document.querySelector('.pmap-list');
  var visibleNote = document.querySelector('.pmap-visible');
  var filter = 'all';
  var tag = '';  // location tag chip; combines with the place type, click again to clear
  var panel = null;  // summary card: a side panel on the map, not a popup on the pin
  var mobile = window.matchMedia ? matchMedia('(max-width: 860px)') : { matches: false };

  function esc(s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function shown() { return data.filter(function (d) { return (filter === 'all' || d.group === filter) && (!tag || (d.tags || []).indexOf(tag) > -1); }); }
  function geo(items) {
    return { type: 'FeatureCollection', features: items.map(function (d) {
      return { type: 'Feature', geometry: { type: 'Point', coordinates: [d.lng, d.lat] },
        properties: { id: d.id, case: d.case ? 1 : 0, label: d.case ? d.title : '' } };
    }) };
  }
  // a case study is named by its building, other entries by the work
  function head(d) { return d.case ? d.title : (d.work || d.title); }
  function track(name, p) { if (window.gtag) gtag('event', name, p || {}); }

  var map = new maplibregl.Map({
    container: el,
    style: 'https://tiles.openfreemap.org/styles/positron',
    bounds: bounds(data), fitBoundsOptions: { padding: 60, maxZoom: 13 },
    attributionControl: { compact: true },
    cooperativeGestures: true,
    localIdeographFontFamily: '"Pretendard", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif'
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');

  function bounds(items) {
    var b = new maplibregl.LngLatBounds();
    items.forEach(function (d) { b.extend([d.lng, d.lat]); });
    return b;
  }

  map.on('load', function () {
    // quieter base: grey everything, Korean place names on the Korean site
    map.getStyle().layers.forEach(function (l) {
      if (l.type === 'symbol' && map.getLayoutProperty(l.id, 'text-field')) {
        map.setLayoutProperty(l.id, 'text-field', ko ? ['coalesce', ['get', 'name:ko'], ['get', 'name']] : ['coalesce', ['get', 'name:latin'], ['get', 'name_en'], ['get', 'name']]);
      }
      if (/shield|poi|airport/.test(l.id)) map.setLayoutProperty(l.id, 'visibility', 'none');
    });
    map.addSource('p', { type: 'geojson', data: geo(shown()), cluster: true, clusterRadius: 44, clusterMaxZoom: 12 });
    map.addLayer({ id: 'cl', type: 'circle', source: 'p', filter: ['has', 'point_count'],
      paint: { 'circle-color': '#000', 'circle-radius': ['step', ['get', 'point_count'], 17, 5, 21, 20, 26], 'circle-stroke-width': 3, 'circle-stroke-color': '#F0F0EE' } });
    map.addLayer({ id: 'cl-n', type: 'symbol', source: 'p', filter: ['has', 'point_count'],
      layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true },
      paint: { 'text-color': '#F0F0EE' } });
    map.addLayer({ id: 'pt', type: 'circle', source: 'p', filter: ['!', ['has', 'point_count']],
      paint: { 'circle-color': ['case', ['==', ['get', 'case'], 1], '#000', '#7D7889'],
        'circle-radius': ['case', ['==', ['get', 'case'], 1], 9, 7], 'circle-stroke-width': 2.5, 'circle-stroke-color': '#F0F0EE' } });
    map.addLayer({ id: 'pt-label', type: 'symbol', source: 'p', filter: ['all', ['!', ['has', 'point_count']], ['==', ['get', 'case'], 1]],
      layout: { 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Bold'], 'text-size': 12, 'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-max-width': 12 },
      paint: { 'text-color': '#000', 'text-halo-color': '#F0F0EE', 'text-halo-width': 1.6 } });

    map.on('click', 'cl', function (e) {
      var f = e.features[0];
      map.getSource('p').getClusterExpansionZoom(f.properties.cluster_id).then(function (z) {
        map[reduce ? 'jumpTo' : 'easeTo']({ center: f.geometry.coordinates, zoom: z, duration: 450 });
      });
    });
    map.on('click', 'pt', function (e) { open(e.features[0].properties.id, false); });
    ['cl', 'pt'].forEach(function (id) {
      map.on('mouseenter', id, function () { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', id, function () { map.getCanvas().style.cursor = ''; });
    });
    renderList();
  });

  // summary card, laid out like a listing: building and use, the site facts, location tags, then the work, then the source
  function card(d) {
    var site = [[t.use, d.use], [t.scale, d.scale], [t.context, d.context], [t.station, d.station], [t.completed, d.completed]].filter(function (r) { return r[1]; });
    var workLine = [d.work ? (t.lang === 'en' ? d.work : '「' + d.work + '」') : '', d.artist, d.year].filter(Boolean).join(' · ');
    function dl(rows) { return rows.length ? '<dl>' + rows.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('') + '</dl>' : ''; }
    // the work's own notes: install date, size, material, then the description
    var notes = [[t.installed, d.installed], [t.size, d.size], [t.material, d.material]].filter(function (r) { return r[1]; });
    var desc = d.desc && d.desc.length ? '<div class="pmap-desc">' + d.desc.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '</div>' : '';
    return '<div class="pmap-card">' + (d.img ? '<img src="' + esc(d.img) + '" alt=""' + (d.focus ? ' style="object-position:' + esc(d.focus) + '"' : '') + '>' : '') +
      '<div class="pmap-card-txt">' + (d.case ? '<span class="case-label">' + esc(t.case) + '</span>' : '') +
      '<h3>' + esc(d.building || head(d)) + '</h3><span class="meta">' + esc(d.location) + '</span>' +
      (d.tags && d.tags.length ? '<ul class="pmap-tags">' + d.tags.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      dl(site) + (workLine ? '<p class="pmap-work"><span>' + esc(t.work) + '</span>' + esc(workLine) + '</p>' : '') +
      dl(notes) + desc +
      (d.source ? '<p class="pmap-src">' + esc(t.source) + ' · ' + esc(d.source) + '</p>' : '') +
      (d.url ? '<a class="more" href="' + esc(d.url) + '">' + esc(t.view) + '</a>' : '') + '</div></div>';
  }

  function showPanel(d) {
    if (!panel) {
      panel = document.createElement('div'); panel.className = 'pmap-panel'; panel.setAttribute('role', 'dialog'); el.appendChild(panel);
      panel.addEventListener('click', function (e) { if (e.target.closest('.pmap-close')) hidePanel(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hidePanel(); });
    }
    panel.innerHTML = '<button type="button" class="pmap-close" aria-label="' + esc(ko ? '닫기' : 'Close') + '">×</button>' + card(d);
    panel.scrollTop = 0; panel.hidden = false;
  }
  function hidePanel() { if (panel) { panel.hidden = true; panel.innerHTML = ''; } }

  function open(id, fly) {
    var d = data.filter(function (x) { return x.id === id; })[0];
    if (!d) return;
    showPanel(d);
    // centre the pin in the part of the map the panel leaves free (beside it on desktop, above it on phones)
    var off = mobile.matches ? [0, -(el.clientHeight * 0.5 - 8) / 2] : [-(Math.min(320, el.clientWidth - 24) + 12) / 2, 0];
    var cam = { center: [d.lng, d.lat], zoom: fly ? Math.max(map.getZoom(), 14) : map.getZoom(), offset: off };
    if (reduce) map.jumpTo(cam);
    else map[fly ? 'flyTo' : 'easeTo'](Object.assign(cam, { duration: fly ? 800 : 450, essential: true }));
    // the page itself never jumps; only on phones, where the list sits under the map and the map is out of view, scroll back up to it
    var r = el.getBoundingClientRect();
    if (fly && list.getBoundingClientRect().top >= r.bottom - 1 && r.top < -40) window.scrollBy({ top: r.top - 16, behavior: reduce ? 'auto' : 'smooth' });
    [].forEach.call(list.children, function (li) {
      var on = li.dataset.id === id;
      li.classList.toggle('on', on);
      // scroll inside the list only (scrollIntoView would move the whole page too)
      if (on && !fly) {
        var top = li.offsetTop - list.offsetTop, bot = top + li.offsetHeight;
        if (top < list.scrollTop || bot > list.scrollTop + list.clientHeight) list.scrollTo({ top: top - 8, behavior: reduce ? 'auto' : 'smooth' });
      }
    });
    track('map_pin_click', { project: id });
  }

  function renderList() {
    // the whole (filtered) list stays put; moving or zooming the map never hides entries
    var items = shown();
    items.sort(function (a, c) { return (c.case - a.case) || (c.year > a.year ? 1 : -1); });
    list.innerHTML = items.map(function (d) {
      return '<li data-id="' + esc(d.id) + '"><button type="button">' + (d.img ? '<img src="' + esc(d.img) + '" alt="" loading="lazy">' : '<span class="ph"></span>') +
        '<span class="txt">' + (d.case ? '<span class="case-label">' + esc(t.case) + '</span>' : '<span class="meta">' + esc(d.groupLabel) + '</span>') +
        '<b>' + esc(head(d)) + '</b><span class="meta">' + esc([d.case ? '' : d.building, d.location, d.artist].filter(Boolean).join(' · ')) + '</span></span></button></li>';
    }).join('');
    visibleNote.textContent = t.count.replace('{n}', items.length);
    [].forEach.call(list.querySelectorAll('li'), function (li) {
      li.querySelector('button').addEventListener('click', function () { open(li.dataset.id, true); });
    });
  }

  function apply() {
    hidePanel();
    var src = map.getSource('p');
    if (src) src.setData(geo(shown()));
    var s = shown();
    if (s.length) map.fitBounds(bounds(s), { padding: 60, maxZoom: 13, animate: !reduce, duration: 700 });
    renderList();
  }
  [].forEach.call(document.querySelectorAll('[data-mfilter]'), function (b) {
    b.addEventListener('click', function () {
      filter = b.dataset.mfilter;
      [].forEach.call(document.querySelectorAll('[data-mfilter]'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      apply();
      track('map_filter', { group: filter });
    });
  });
  [].forEach.call(document.querySelectorAll('[data-mtag]'), function (b) {
    b.addEventListener('click', function () {
      tag = tag === b.dataset.mtag ? '' : b.dataset.mtag;
      [].forEach.call(document.querySelectorAll('[data-mtag]'), function (x) { x.setAttribute('aria-pressed', x.dataset.mtag === tag ? 'true' : 'false'); });
      apply();
      track('map_filter', { tag: tag || 'none' });
    });
  });
})();
