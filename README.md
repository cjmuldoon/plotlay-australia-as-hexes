# Australia as hexagons

Australia's land as 3,761 hexagons, each 50 km across, filled with the ABS Estimated Resident Population at 30 June 2025, median employee income and the land cover that covers most of each one. Then, at one shopping centre in Mount Druitt in western Sydney, a what-if: half of its surface car parks under trees, with an indicative surface heat layer before and after. Made with [Plotlay](https://www.getplotlay.com): the showcase page is [getplotlay.com/showcase/australia-as-hexes](https://www.getplotlay.com/showcase/australia-as-hexes/) and the project opens in the app at [app.plotlay.io/?example=australia-as-hexes](https://app.plotlay.io/?example=australia-as-hexes).

![People per km² in each hexagon, with the capital cities and the totals strip](visuals/app-people.jpg)

## What it shows

- **116 of the 3,761 hexagons (3.1%) hold 90% of the people.** 86.7% of the hexagons have fewer than one person per km² of land.
- **27.5 million people** in the grid (the SA2s on the mainland and in Tasmania total 27,608,641 at 30 June 2025; 0.28% fall on small islands and slivers outside the grid).
- **The busiest hexagon**, over inner Sydney, holds 4.36 million people, 2,309 per km².
- **Land cover:** grassland covers most of 1,682 hexagons and bare or sparse ground 1,195, together three quarters of the land, but they hold 9.2% of the people. The 565 hexagons where forest covers most hold 63.2%, because the east coast's towns and cities sit among forest at this scale. Three hexagons are mostly built up (two over Melbourne, one over Perth) and hold 20.5%; the busiest one, over Sydney, reads as forest because the national parks around the city fill most of it.
- **The range on the histogram:** dragging across 23 to 73 people per km² leaves 47 hexagons with 2.7 million people.
- **Mount Druitt:** with half of the shopping centre's 5.6 ha of surface car parks under tree canopy, the indicative surface heat falls by up to 2.8 °C in the hexagons over them (1.0 °C on average across the 20 that change). Where a whole block changed this way, the model gives -3.0 °C (95% interval of its coefficients -3.4 to -2.7 °C). This is land surface temperature, not air temperature, and not a forecast.

## Method

1. **The grid**: hexagons 50 km across over the ABS state and territory boundaries (ASGS Edition 3), kept where at least 1% is land; each carries its land in km², measured on the ellipsoid. Other Territories (Jervis Bay, Christmas, Cocos and Norfolk Islands) are left out.
2. **People**: the ABS Estimated Resident Population at 30 June 2025 by SA2 (2,450 SA2s), shared out over each SA2's area: a hexagon gets the share of an SA2 whose area falls in it. People per km² is that over the hexagon's land.
3. **Income**: Data by Region's median employee income for 2023 by SA2, averaged in each hexagon weighted by the SA2's income earners and the share of it in the hexagon. A weighted average of medians, not a median.
4. **Land cover**: Geoscience Australia's DEA Land Cover for 2025 (Landsat Collection 3, level 4), read from DEA's public web service at 0.02 degrees (about 2 km), roughly 500 samples a hexagon. Level 4 codes grouped into forest, open woodland, scrub, grassland, farmland, bare ground, built up, wetland and water by their lifeform and cover; the class covering most of a hexagon's land is its cover, and the share of every class is kept.
5. **Badges and totals**: the capital cities (Greater Capital City Statistical Areas, ERP 2025) as badges; the totals strip adds up the hexagons shown, so it follows the histogram's range.
6. **The heat what-if**: land cover around the shopping centre from OpenStreetMap (car parks paved, parks grass, woods trees, buildings roofs; land with nothing mapped counts as grass), hexagons 100 m across, and the published regression from CSIRO for Darwin (Meyers, Langston, Devereux and Lin 2020, Table 4): each percentage point of tree cover -0.023 °C of daytime land surface temperature (95% CI -0.027 to -0.020), each point of bare ground, roads and paths +0.038 °C (0.035 to 0.042). Half of each car park changed to trees is kept in the project as a design option beside the car parks as they are.

All of this ran on Plotlay's engine, the same code the app and its connector use (`hex_grid`, `hex_aggregate`, `hex_land_cover`, `map_badges`, `map_totals`, `data_histogram`, `land_cover_from_osm`, `cover_what_if`, `heat_what_if`).

## Read it carefully

- **People are spread evenly over each SA2.** A hexagon over the empty part of a large rural SA2 gets a share of its town's people, so remote hexagons read a little higher than where people actually live, and towns a little lower.
- **50 km is coarse.** Land cover is the class covering most of each hexagon; a city on the coast among forest reads as forest.
- **DEA Land Cover is a classification of satellite images**, with its own errors; the two hexagons over the Torres Strait islands have no cover.
- **The heat is indicative.** The coefficients come from residential Mesh Blocks in Darwin in the dry season (June to August 2018 and 2019, Landsat at about 10:20 am). No published coefficient pair for Sydney was found. It is land surface temperature, not the air temperature people feel; it is an association across many blocks, not a measured before and after; roofs, grass and water are not terms in it; and street trees and gardens are rarely mapped in OpenStreetMap.

## In this repository

- `data/australia/`: `australia_hexagons.csv` (each hexagon: land, people, people per km², employee income, cover and the share of every class), `australia_hexagons.geojson`, `capital_cities.csv` and `.geojson`; `powerbi/australia_hexagons_wkt.csv` (shapes as WKT for the Azure Maps visual) and `powerbi/australia_hexagons.topojson` (for the Shape Map, object `australia_as_hexagons`).
- `data/mount-druitt/`: `heat_hexagons.csv` (each hexagon: shares of trees, paving and mapped land, heat before, after and the change), `heat_hexagons.geojson`, `land_cover.geojson` (from OpenStreetMap, with the option), `powerbi/heat_hexagons_wkt.csv`.
- `data/numbers.json`: every number on the showcase page.
- `python/australia_as_hexes.ipynb`: a narrated notebook that checks the totals, works out how few hexagons hold most people, the histogram range, land cover, a map of the terrain, and the heat what-if afresh from the coefficients.
- `scripts/`: the build on Plotlay's engine (`grid.mjs`, `landcover.mjs`, `assemble.mjs`, `export_repo.mjs`), for reference; the engine is not in this repository.
- `visuals/`: screenshots of the project in Plotlay.

For Power BI: load `australia_hexagons.csv` as the table and `australia_hexagons.topojson` in a Shape Map keyed on `key`, or `australia_hexagons_wkt.csv` in Azure Maps.

## Sources and licences

- Based on ABS data: Regional population, Estimated Resident Population by SA2 and above (ASGS Edition 3), 2025, and Data by Region, 2011-2025, Australian Bureau of Statistics, CC BY 4.0. Boundaries: ASGS Edition 3 (2021), Australian Bureau of Statistics, CC BY 4.0. Read from Plotlay's public data library.
- © Commonwealth of Australia (Geoscience Australia), DEA Land Cover (Landsat) Collection 3, CC BY 4.0.
- © OpenStreetMap contributors, [Open Database Licence](https://www.openstreetmap.org/copyright), from the Overpass API on 28 November 2026.
- Heat coefficients: Meyers J, Langston A, Devereux D and Lin B (2020) *Mapping land surface temperatures and heat-health vulnerability in Darwin*. CSIRO, Australia. Table 4. The numbers are cited; no text is copied.

`data/australia/` and `data/numbers.json` are made from ABS and Geoscience Australia data and are CC BY 4.0 ([LICENSE-DATA](LICENSE-DATA)). `data/mount-druitt/` is made from OpenStreetMap, so it is under the Open Database Licence 1.0 ([LICENSE-DATA-ODbL](LICENSE-DATA-ODbL)). The visuals are CC BY 4.0 and the code is MIT ([LICENSE](LICENSE)). Details in [NOTICE](NOTICE).
