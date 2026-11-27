// Australia as hexagons, step 2: land cover in each hexagon from Geoscience Australia's DEA Land Cover (Landsat
// Collection 3, level 4, CC BY 4.0), read from its public web service in 3 degree pieces at about 2 km a sample, kept
// in raw/dea/ so a rerun reads nothing again; each hexagon's class is the one covering most of its land
// (core/hexatlas.js hexLandCover, the same as the app's "Land cover as terrain" and the connector's hex_land_cover).
//   node scripts/landcover.mjs [year=2025] [step=0.02]
import fs from 'node:fs';
import path from 'node:path';
const ENGINE = process.env.ENGINE || '<plotlay>/src';
const D = await import(`${ENGINE}/core/datalayers.js`);
const HX = await import(`${ENGINE}/core/hexatlas.js`);
const S = await import(`${ENGINE}/core/datastyle.js`);
const T = await import(`${ENGINE}/core/geotiff.js`);
const here = path.dirname(new URL(import.meta.url).pathname), root = path.resolve(here, '..');
const work = (f) => path.join(root, 'work', f), cache = path.join(root, 'raw', 'dea'); fs.mkdirSync(cache, { recursive: true });
const YEAR = +process.argv[2] || 2025, STEP = +process.argv[3] || 0.02;
const p = JSON.parse(fs.readFileSync(work('project-1.json'), 'utf8')), info = JSON.parse(fs.readFileSync(work('grid.json'), 'utf8'));
const g = D.findDataLayer(p, info.grid_id);
// the pieces that hold a hexagon's middle or corner (the open sea skipped)
const box = [[-44.2, 112.5], [-9.9, 154]];
const pts = D.shapesOf(p, g).flatMap((a) => a.coords[0]);
const reqs = HX.deaCoverRequests(box, { step: STEP, year: YEAR }).filter((q) => pts.some(([la, ln]) => la >= q.box[0] - 0.3 && la <= q.box[2] + 0.3 && ln >= q.box[1] - 0.3 && ln <= q.box[3] + 0.3));
console.log(reqs.length, 'pieces');
let counts = new Map(), done = 0, failed = [], pieces = [];
async function one(q) {
    const file = path.join(cache, `${YEAR}_${STEP}_${q.box.map((v) => v.toFixed(2)).join('_')}.tif`);
    let bytes = fs.existsSync(file) ? new Uint8Array(fs.readFileSync(file)) : null;
    for (let tries = 0; !bytes && tries < 4; tries++) {
        try {
            const r = await fetch(q.url);
            const b = new Uint8Array(await r.arrayBuffer());
            // (refused as too big: its quarters go back on the queue, as the app and the connector do)
            if (b[0] === 0x3c && HX.deaTooMuch(new TextDecoder().decode(b))) { const sub = HX.splitCoverRequest(q); if (sub.length) { queue.push(...sub); reqs.push(...sub); return; } }
            if (r.ok && b[0] !== 0x3c) { bytes = b; fs.writeFileSync(file, b); } else await new Promise((res) => setTimeout(res, 3000 * (tries + 1)));
        } catch { await new Promise((res) => setTimeout(res, 3000 * (tries + 1))); }
    }
    if (!bytes) { failed.push(q.box); return; }
    pieces.push(q.box);
    const r = await T.readGeoTiff(bytes, { band: 0 });
    counts = HX.coverCounts(p, { grid: g.id, raster: { ...r, crs: null }, scheme: 'dea-l4', counts });
    if (++done % 20 === 0) console.log(done, 'of', reqs.length);
}
const queue = [...reqs];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.shift()); }));
if (failed.length) { console.log('FAILED pieces', JSON.stringify(failed)); process.exit(1); }
const res = HX.hexLandCover(p, { grid: g.id, counts, scheme: 'dea-l4', year: YEAR });
S.setDataStyle(p, res.style);
console.log(res.cells, 'cells', JSON.stringify(res.classes), res.source);
fs.writeFileSync(work('project-2.json'), JSON.stringify(p));
fs.writeFileSync(work('landcover.json'), JSON.stringify({ year: YEAR, step: STEP, pieces: pieces.length, classes: res.classes, source: res.source, attribution: res.attribution }, null, 1));
