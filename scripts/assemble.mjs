// Australia as hexagons, step 3: the capital cities as badges (ABS Estimated Resident Population 2025 by Greater Capital City, CC BY 4.0), the totals
// strip and histogram on the grid, and the heat what-if at Mount Druitt: OpenStreetMap land cover (ODbL) around the
// shopping centre's surface car parks, 100 m heat hexagons, half of the car parks under tree canopy kept as a design
// option, the indicative surface heat before and after from CSIRO's published coefficients (core/heatwhatif.js).
// Writes the example project (work/project.json), the numbers (numbers.json) and the tables for the repo (tables/).
//   node scripts/assemble.mjs
import fs from 'node:fs';
import path from 'node:path';
const ENGINE = process.env.ENGINE || '<plotlay>/src';
const { frameOf } = await import(`${ENGINE}/core/agent.js`);
const D = await import(`${ENGINE}/core/datalayers.js`);
const HX = await import(`${ENGINE}/core/hexatlas.js`);
const HW = await import(`${ENGINE}/core/heatwhatif.js`);
const S = await import(`${ENGINE}/core/datastyle.js`);
const here = path.dirname(new URL(import.meta.url).pathname), root = path.resolve(here, '..');
const work = (f) => path.join(root, 'work', f), raw = (f) => path.join(root, 'raw', f);
const p = JSON.parse(fs.readFileSync(work('project-2.json'), 'utf8')), info = JSON.parse(fs.readFileSync(work('grid.json'), 'utf8')), lc = JSON.parse(fs.readFileSync(work('landcover.json'), 'utf8'));
const f = frameOf(p), g = D.findDataLayer(p, info.grid_id);
g.name = 'Australia as hexagons';
p.name = 'Australia as hexagons';

// ── the capital cities ───────────────────────────────────────────────
const gc = new Map(fs.readFileSync(raw('pd_abs-erp_gccsa.csv'), 'utf8').trim().split('\n').slice(1).map((l) => l.split(',')).map((r) => [r[0], +r[2]]));
// (each badge at the city's centre: the GPO or its equivalent, so the badge sits on the city rather than the middle of its wide boundary)
const CAPS = [['1GSYD', 'Greater Sydney', -33.8688, 151.2093], ['2GMEL', 'Greater Melbourne', -37.8136, 144.9631], ['3GBRI', 'Greater Brisbane', -27.4698, 153.0251], ['5GPER', 'Greater Perth', -31.9523, 115.8613], ['4GADE', 'Greater Adelaide', -34.9285, 138.6007], ['8ACTE', 'Canberra', -35.2809, 149.13], ['6GHOB', 'Greater Hobart', -42.8821, 147.3272], ['7GDAR', 'Greater Darwin', -12.4634, 130.8456]];
const cl = D.createDataLayer(p, { name: 'Capital cities', prefix: 'C' });
D.addDataShapes(p, { layer: cl.id, order: 'as-is', src: { kind: 'given' }, shapes: CAPS.map(([code, name, la, ln]) => ({ point: f.toM([la, ln]), key: code, props: { name, persons: gc.get(code) } })) });
cl.credits = [{ attribution: 'Based on ABS data: Regional population, Estimated Resident Population by Greater Capital City Statistical Area (2025), Australian Bureau of Statistics', licence: 'CC BY 4.0' }];
HX.setBadges(p, { layer: cl.id, badges: { by: 'persons', top: 8, name: 'name' } });
// (the badge says the name: the points' own key labels off)
for (const a of D.shapesOf(p, cl)) { a.showLabel = false; a.label = ''; }

// ── the grid: coloured by people per km², the histogram, the strip ───
HX.setTotals(p, { layer: g.id, totals: [
    { field: 'people', agg: 'sum', label: 'people' },
    { field: 'land_km2', agg: 'sum', label: 'km² of land' },
    { field: 'employee_income', agg: 'wmean', weight: 'people', label: 'employee income (SA2 medians)', prefix: '$' },
    { agg: 'count', label: 'hexagons' },
] });
// (powers of ten: 87% of the hexagons have fewer than one person a km², so quantiles would put nearly every town in one class)
S.setDataStyle(p, { layer: g.id, by: 'field:people_per_km2', method: 'manual', breaks: [0.01, 0.1, 1, 10, 100, 1000], scale: 'log', palette: 'ylorrd', opacity: 0.88, labels: 'none' });
g.atlas = { ...(g.atlas || {}), histogram: true };
const terrainStyle = HX.terrainStyleArgs(g, Object.keys(lc.classes));

// ── the heat what-if at Mount Druitt ─────────────────────────────────
const osm = JSON.parse(fs.readFileSync(raw('osm_cover_mtdruitt.json'), 'utf8'));
const covers = HW.coversOf(osm.elements);
const cv = HW.addCoverShapes(p, { name: 'Land cover, Mount Druitt', covers });
const parks = D.shapesOf(p, D.findDataLayer(p, cv.id)).filter((a) => [581264835, 266274064].includes(+a.data.props.osm_id));
if (parks.length !== 2) throw new Error(`car parks found: ${parks.length}`);
const site = parks.map((a) => a.coords[0]).flat();
const la = site.map((q) => q[0]), ln = site.map((q) => q[1]), mid = [(Math.min(...la) + Math.max(...la)) / 2, (Math.min(...ln) + Math.max(...ln)) / 2];
const half = 0.0072; // about 800 m each way
const hg = HX.hexGrid(p, { bounds: [[mid[0] - half * 0.83, mid[1] - half], [mid[0] + half * 0.83, mid[1] + half]], size: 100, name: 'Surface heat, Mount Druitt' });
HW.heatHexes(p, { cover: cv.id, grid: hg.id });
const wi = HW.coverWhatIf(p, { layer: cv.id, keys: parks.map((a) => a.data.key), to: 'trees', share: 0.5, name: 'What if: half the car parks under trees' });
const cmp = HW.heatWhatIf(p, { cover: cv.id, grid: hg.id, set: wi.set_id });
S.setDataStyle(p, HW.heatStyleArgs(D.findDataLayer(p, hg.id)));
const hgl = D.findDataLayer(p, hg.id);
{ // the cover shapes in their own colours, faint under the heat (sorted labels, as the categorical palette takes them)
    const CC = { bare: '#d9c3a0', grass: '#a9c47f', paved: '#8d8d8d', roof: '#b7aea3', trees: '#4e6b3c', water: '#8db1c8' };
    const present = [...new Set(D.shapesOf(p, D.findDataLayer(p, cv.id)).map((a) => a.data.props.cover))].sort();
    S.setDataStyle(p, { layer: cv.id, by: 'field:cover', palette: 'custom', custom: { type: 'cat', colours: [...present.map((k) => CC[k] || '#999999'), ...(present.length < 2 ? ['#999999'] : [])] }, opacity: 0.55, labels: 'none' });
}

// ── saved views: Australia, and the car park ─────────────────────────
p.views = [
    { id: 'v_aus', name: 'Australia', center: [-27.5, 134], zoom: 4.3 },
    { id: 'v_mtd', name: 'Mount Druitt car parks', center: mid, zoom: 16 },
];
p.view = { center: [-27.5, 134], zoom: 4.3 };
// the SA2s and the states did their work: the example keeps the grid (it carries their credits), the capitals and the heat
for (const id of [info.sa2_id, info.land_id]) { const dl = D.findDataLayer(p, id); p.annotations = p.annotations.filter((a) => a.data?.layer !== dl.id); p.layers = p.layers.filter((l) => l.id !== dl.layerId); p.dataLayers = p.dataLayers.filter((d) => d.id !== dl.id); }
fs.writeFileSync(work('project.json'), JSON.stringify(p));

// ── numbers and tables ───────────────────────────────────────────────
const cells = D.shapesOf(p, g).map((a) => ({ key: a.data.key, lat: a.coords[0].reduce((t, q) => t + q[0], 0) / a.coords[0].length, lng: a.coords[0].reduce((t, q) => t + q[1], 0) / a.coords[0].length, ...a.data.props }));
const t = HX.layerTotals(p, g, {});
const dens = cells.map((c) => c.people_per_km2).sort((a, b) => a - b);
const pop = cells.slice().sort((a, b) => b.people - a.people);
let acc = 0, n90 = 0; const tot = pop.reduce((s, c) => s + c.people, 0); for (const c of pop) { acc += c.people; n90++; if (acc >= 0.9 * tot) break; }
const under1 = cells.filter((c) => c.people_per_km2 < 1).length;
const range = [23, 73], inR = cells.filter((c) => c.people_per_km2 >= range[0] && c.people_per_km2 <= range[1]);
const nums = {
    grid: { size_km: info.size_m / 1000, cells: cells.length, land_km2: Math.round(info.land_km2), words: info.words },
    people: { in_grid: Math.round(tot), erp_2025_mainland_tas: info.persons_in_sa2s, sa2s: info.sa2s },
    totals_strip: t.items.map((x) => ({ label: x.label, text: x.text, value: x.value })),
    cells_holding_90pct_of_people: n90, share_of_cells_pct: +(100 * n90 / cells.length).toFixed(1),
    // (their land: hexagons on the coast are part sea, so the share of the land differs from the share of hexagons)
    land_of_those_km2: Math.round(pop.slice(0, n90).reduce((s, c) => s + c.land_km2, 0)), land_of_those_pct: +(100 * pop.slice(0, n90).reduce((s, c) => s + c.land_km2, 0) / cells.reduce((s, c) => s + c.land_km2, 0)).toFixed(1),
    cells_under_1_per_km2: under1, cells_under_1_pct: +(100 * under1 / cells.length).toFixed(1),
    median_density_per_km2: dens[Math.floor(dens.length / 2)],
    range_example: { range, cells: inR.length, people: Math.round(inR.reduce((s, c) => s + c.people, 0)), words: HX.rangeWords(range, '/km²') },
    busiest_cell: { key: pop[0].key, people: Math.round(pop[0].people), per_km2: pop[0].people_per_km2, lat: +pop[0].lat.toFixed(3), lng: +pop[0].lng.toFixed(3) },
    land_cover: lc,
    capitals: CAPS.map(([code, name]) => ({ code, name, persons: gc.get(code), text: HX.compactNumber(gc.get(code)) })),
    heat: { site: 'Surface car parks of the Mount Druitt shopping centre (OpenStreetMap ways 581264835 and 266274064)', car_park_m2: Math.round(wi.area_m2), share_to_trees: 0.5, grid_cells: hg.cells, change: cmp.change, where_changed_fully: cmp.where_changed_fully, words: cmp.words, note: cmp.note, source: HW.HEAT_SOURCE.cite, limits: HW.HEAT_SOURCE.limits, osm_covers: cv.added, osm_by: cv.by },
    terrain_style: terrainStyle,
};
fs.writeFileSync(path.join(root, 'numbers.json'), JSON.stringify(nums, null, 1));
const csvOf = (rows, cols) => [cols.join(','), ...rows.map((r) => cols.map((c) => { const v = r[c]; return v == null ? '' : typeof v === 'string' && /[",]/.test(v) ? `"${v.replace(/"/g, '""')}"` : typeof v === 'number' ? +v.toFixed(4) : v; }).join(','))].join('\n') + '\n';
const pct = Object.keys(cells[0]).filter((k) => k.startsWith('pct_'));
fs.writeFileSync(path.join(root, 'tables', 'australia_hexagons.csv'), csvOf(cells, ['key', 'lat', 'lng', 'land_km2', 'land_pct', 'people', 'people_per_km2', 'employee_income', 'cover', 'cover_pct', ...pct]));
const hcells = D.shapesOf(p, hgl).map((a) => ({ key: a.data.key, lat: a.coords[0].reduce((t2, q) => t2 + q[0], 0) / a.coords[0].length, lng: a.coords[0].reduce((t2, q) => t2 + q[1], 0) / a.coords[0].length, ...a.data.props }));
fs.writeFileSync(path.join(root, 'tables', 'mount_druitt_heat_hexagons.csv'), csvOf(hcells, ['key', 'lat', 'lng', 'pct_trees', 'pct_paved', 'pct_mapped', 'heat_before', 'heat_after', 'heat_change']));
fs.writeFileSync(path.join(root, 'tables', 'capital_cities.csv'), csvOf(nums.capitals, ['code', 'name', 'persons']));
console.log(JSON.stringify({ totals: nums.totals_strip, n90: nums.cells_holding_90pct_of_people, pct: nums.share_of_cells_pct, under1: nums.cells_under_1_pct, range: nums.range_example, heat: { change: cmp.change, full: cmp.where_changed_fully, words: cmp.words, m2: wi.area_m2, covers: cv.by } }, null, 1));
console.log('project bytes', fs.statSync(work('project.json')).size);
