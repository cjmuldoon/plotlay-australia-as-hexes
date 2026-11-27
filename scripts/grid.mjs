// Australia as hexagons, step 1: the grid over the states and territories (ABS ASGS 2021, CC BY 4.0), filled from ABS
// tables by SA2 from Plotlay's public data library (Estimated Resident Population at 30 June 2025 shared out by area,
// people per km² of land; Data by Region's median employee income for 2023 weighted by its income earners), with Plotlay's own engine (core/hexatlas.js) exactly as the app and the connector run it.
// Writes work/project-1.json (a Plotlay project) and numbers to work/grid.json.
//   node scripts/grid.mjs [sizeKm=50]
import fs from 'node:fs';
import path from 'node:path';
const ENGINE = process.env.ENGINE || '<plotlay>/src';
const { newProject, frameOf } = await import(`${ENGINE}/core/agent.js`);
const D = await import(`${ENGINE}/core/datalayers.js`);
const HX = await import(`${ENGINE}/core/hexatlas.js`);
const { readFgb } = await import(`${ENGINE}/io/fgb.js`);
const here = path.dirname(new URL(import.meta.url).pathname), root = path.resolve(here, '..');
const raw = (f) => path.join(root, 'raw', f), work = (f) => path.join(root, 'work', f);
const SIZE = (+process.argv[2] || 50) * 1000;
const t0 = Date.now(), say = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);

const p = newProject({ name: 'Australia as hexagons', lat: -28, lng: 134 });
p.settings.origin = { lat: -28, lng: 134 };
const f = frameOf(p);
// Douglas-Peucker in plan metres
function simplify(pts, tol) {
    if (pts.length < 5) return pts;
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const st = [[0, pts.length - 1]];
    while (st.length) {
        const [a, b] = st.pop(); let md = 0, mi = -1;
        const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-9;
        for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / L; if (d > md) { md = d; mi = i; } }
        if (md > tol && mi > 0) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
    }
    return pts.filter((_, i) => keep[i]);
}
// a closed ring: split at the point farthest from the first, each half simplified (open ring out)
function simplifyRing(r, tol) {
    if (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r = r.slice(0, -1);
    if (r.length < 5) return r;
    let fi = 0, fd = -1; for (let i = 1; i < r.length; i++) { const d = Math.hypot(r[i][0] - r[0][0], r[i][1] - r[0][1]); if (d > fd) { fd = d; fi = i; } }
    const a = simplify(r.slice(0, fi + 1), tol), b = simplify([...r.slice(fi), r[0]], tol);
    return [...a, ...b.slice(1, -1)];
}
const ringArea = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; s += x1 * y2 - x2 * y1; } return Math.abs(s / 2); };
// a GeoJSON (Multi)Polygon to shapes in plan metres: parts smaller than minKm2 dropped, rings simplified
function partsOf(geom, { tol, minKm2 }) {
    const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
    const out = [];
    for (const poly of polys) {
        const rings = poly.map((r) => simplifyRing(r.map(([lng, lat]) => f.toM([lat, lng])), tol)).filter((r) => r.length >= 3);
        if (!rings.length || ringArea(rings[0]) < minKm2 * 1e6) continue;
        out.push({ ring: rings[0], holes: rings.slice(1).filter((h) => ringArea(h) > minKm2 * 1e6) });
    }
    return out;
}
// (a CSV line with quoted fields: names such as "Bathurst Surrounds, East" hold commas)
const split = (l) => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
const csv = (file) => { const [hd, ...rows] = fs.readFileSync(raw(file), 'utf8').trim().split('\n').map(split); return new Map(rows.map((r) => [r[0], Object.fromEntries(hd.map((h, i) => [h, i ? +r[i] : r[i]]))])); };

// the states and territories (Other Territories left out: Christmas, Cocos, Norfolk and Jervis Bay sit apart)
const ste = readFgb(new Uint8Array(fs.readFileSync(raw('asgs3_ste.fgb')))).features.filter((x) => x.properties.code !== '9');
const land = D.createDataLayer(p, { name: 'States and territories', prefix: 'S' });
D.addDataShapes(p, { layer: land.id, shareKeys: true, src: { kind: 'abs_asgs3', set: 'au-asgs3-ste' }, shapes: ste.flatMap((x) => partsOf(x.geometry, { tol: 1500, minKm2: 20 }).map((s) => ({ ...s, key: x.properties.state, props: { name: x.properties.name } }))) });
land.credits = [{ attribution: 'Australian Bureau of Statistics, ASGS Edition 3 (2021)', licence: 'CC BY 4.0' }];
say('states', D.shapesOf(p, land).length, 'parts');

// SA2s with persons and income from the 2021 Census (place of usual residence)
const census = csv('pd_abs-erp_sa2.csv'), income = csv('pd_abs-income_sa2.csv');
const sa2 = readFgb(new Uint8Array(fs.readFileSync(raw('asgs3_sa2.fgb')))).features.filter((x) => x.properties.ste_code !== '9');
const sl = D.createDataLayer(p, { name: 'SA2 areas', prefix: 'A' });
let shapes = [], noPeople = 0;
for (const x of sa2) {
    const c = census.get(x.properties.code);
    if (!c) { noPeople++; continue; }
    const parts = partsOf(x.geometry, { tol: 150, minKm2: 0.05 });
    shapes.push(...parts.map((s) => ({ ...s, key: x.properties.code, props: { name: x.properties.name, persons: c.population, income: income.get(x.properties.code)?.median_employee_income > 0 ? income.get(x.properties.code).median_employee_income : null, earners: income.get(x.properties.code)?.employee_income_earners || 0, gccsa: x.properties.gccsa_code } })));
}
// (a layer holds 5,000 shapes: the smallest island parts go first if there are more)
if (shapes.length > 5000) { shapes.sort((a, b) => ringArea(b.ring) - ringArea(a.ring)); shapes = shapes.slice(0, 5000); }
D.addDataShapes(p, { layer: sl.id, shareKeys: true, order: 'as-is', src: { kind: 'abs_asgs3', set: 'au-asgs3-sa2' }, shapes });
sl.credits = [{ attribution: 'Based on ABS data: Regional population, Estimated Resident Population by SA2 (2025), Australian Bureau of Statistics', licence: 'CC BY 4.0' }, { attribution: 'Based on ABS data: Data by Region, 2011-2025 (ASGS Edition 3), Australian Bureau of Statistics', licence: 'CC BY 4.0' }];
const keys = new Set(D.shapesOf(p, sl).map((a) => a.data.key));
const personsIn = [...keys].reduce((t, k) => t + (Number.isFinite(census.get(k).population) ? census.get(k).population : 0), 0);
say('SA2s', keys.size, 'with', shapes.length, 'parts;', personsIn.toLocaleString(), 'persons;', noPeople, 'without a census row');

// the grid, and its columns
const g = HX.hexGrid(p, { area: land.id, size: SIZE, name: 'Australia as hexagons', minPct: 1 });
say('grid', g.cells, 'cells', g.words, Math.round(g.land_km2), 'km² of land');
const sum = HX.hexAggregate(p, { grid: g.id, from: sl.id, field: 'persons', how: 'sum', column: 'people' });
const den = HX.hexAggregate(p, { grid: g.id, from: sl.id, field: 'persons', how: 'density', column: 'people_per_km2' });
const inc = HX.hexAggregate(p, { grid: g.id, from: sl.id, field: 'income', how: 'mean', weight: 'earners', column: 'employee_income' });
say('people', sum.total, '|', den.words, '|', inc.words);
fs.writeFileSync(work('project-1.json'), JSON.stringify(p));
fs.writeFileSync(work('grid.json'), JSON.stringify({ size_m: SIZE, cells: g.cells, land_km2: g.land_km2, words: g.words, people_total: sum.total, persons_in_sa2s: personsIn, sa2s: keys.size, sa2_parts: shapes.length, grid_id: g.id, land_id: land.id, sa2_id: sl.id }, null, 1));
say('written');
