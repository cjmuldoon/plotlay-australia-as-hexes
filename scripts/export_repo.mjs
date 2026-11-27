// The public repository's data, from the example project with Plotlay's own exports (core/dataexport.js, as the app's
// Share tab and the connector's export_data_layer write them): GeoJSON, TopoJSON for Power BI's Shape Map, CSV with
// WKT for Azure Maps, and the plain tables. data/australia/ is made from ABS and Geoscience Australia data (CC BY 4.0);
// data/mount-druitt/ from OpenStreetMap (ODbL).
//   node scripts/export_repo.mjs <repo dir>
import fs from 'node:fs';
import path from 'node:path';
const ENGINE = process.env.ENGINE || '<plotlay>/src';
const E = await import(`${ENGINE}/core/dataexport.js`);
const here = path.dirname(new URL(import.meta.url).pathname), root = path.resolve(here, '..');
const repo = path.resolve(process.argv[2]);
const p = JSON.parse(fs.readFileSync(path.join(root, 'work', 'project.json'), 'utf8'));
const byName = (n) => p.dataLayers.find((d) => d.name === n).id;
const put = (rel, bytes) => { const f = path.join(repo, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, bytes); console.log(rel, (bytes.length / 1024).toFixed(0), 'KB'); };
const exp = (layer, format, as) => { const r = E.exportDataLayer(p, { layer: byName(layer), format }); put(as, r.bytes); return r; };
exp('Australia as hexagons', 'geojson', 'data/australia/australia_hexagons.geojson');
exp('Australia as hexagons', 'topojson', 'data/australia/powerbi/australia_hexagons.topojson');
exp('Australia as hexagons', 'csv_wkt', 'data/australia/powerbi/australia_hexagons_wkt.csv');
exp('Capital cities', 'geojson', 'data/australia/capital_cities.geojson');
exp('Surface heat, Mount Druitt', 'geojson', 'data/mount-druitt/heat_hexagons.geojson');
exp('Surface heat, Mount Druitt', 'csv_wkt', 'data/mount-druitt/powerbi/heat_hexagons_wkt.csv');
exp('Land cover, Mount Druitt', 'geojson', 'data/mount-druitt/land_cover.geojson');
for (const [from, to] of [['australia_hexagons.csv', 'data/australia/australia_hexagons.csv'], ['capital_cities.csv', 'data/australia/capital_cities.csv'], ['mount_druitt_heat_hexagons.csv', 'data/mount-druitt/heat_hexagons.csv']]) put(to, fs.readFileSync(path.join(root, 'tables', from)));
put('data/numbers.json', fs.readFileSync(path.join(root, 'numbers.json')));
for (const s of ['grid.mjs', 'landcover.mjs', 'assemble.mjs', 'export_repo.mjs']) put(`scripts/${s}`, fs.readFileSync(path.join(here, s), 'utf8').replace(/\/Users\/[^'"`\s]+\/src/g, '<plotlay>/src'));
