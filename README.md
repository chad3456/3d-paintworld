# United Hexes

A strategy-game map of the United States, in 3D, built entirely from public data. The lower 48 states plus nearby Canada and Mexico are cut into 31,310 hexes, each 14 km across. Every hex's terrain, forest, hills, rivers, city, resource and power plant comes from a real dataset, not from a person placing it by hand.

- **Terrain** comes from elevation, rainfall and temperature: desert where it rains under 280 mm a year, plains under 620 mm, tundra below 1.5 °C, mountains where the relief inside a hex passes 900 m.
- **Features** come from MODIS land cover: forest, subtropical forest, marsh, floodplains and glaciers.
- **Cities** are Census places with at least 40,000 people, plus every state capital. City size is √(population ÷ 10,000), so New York is 30 and Denver is 10.
- **Resources** are real deposits and production sites:
  - coal mines, oil and gas plays
  - USGS gold, silver, copper, iron and uranium deposits
  - cropland (corn, wheat, cotton, citrus), rangeland cattle, shelf fisheries
- **Improvements** are actual power plants (nuclear, hydro, wind, solar, geothermal, coal, gas), refineries and ethanol plants.
- **Natural wonders** are the national parks and the 14,000-foot peaks.

Click any hex to see its real values and where they came from.

## Data sources

| What | Source |
| --- | --- |
| Elevation and bathymetry | AWS Terrain Tiles (Mapzen terrarium: SRTM, GMTED2010, ETOPO1, NED) |
| Land cover | NASA GIBS, MODIS Combined L3 IGBP Land Cover Type (annual) |
| Rainfall and temperature | PRISM Climate Group, Oregon State University, 1991–2020 normals at 4 km |
| Cities | US Census Bureau Vintage 2024 population estimates and the 2024 Gazetteer |
| Counties and states | US Census Bureau 2024 estimates; us-atlas (Census cartographic boundaries) |
| Land, lakes, rivers, parks, regions, peaks | Natural Earth 1:10m |
| Coal, power plants, refineries, ethanol, shale plays | US Energy Information Administration map layers |
| Minerals | USGS Mineral Resources Data System (MRDS) |

The game rules are invented: yields, resource thresholds and city sizes.

## Running it

```bash
npm install
npm run dev
```

The generated map is committed at `public/map/map.json` (1.7 MB, 0.4 MB gzipped). To rebuild it from the raw sources:

```bash
npm run data:fetch   # downloads ~350 MB into data/raw (needs curl and unzip)
npm run data:build   # rasterises and samples everything into public/map/map.json
```

## Controls

| Action | Control |
| --- | --- |
| Pan | Drag |
| Rotate | Right-drag, or two-finger drag |
| Zoom | Wheel, or pinch |
| Inspect a hex | Click it |
| Fly in | Double-click |
| Search | `/` |
| Switch lens | Lens buttons on the left: terrain, states, population density, rainfall, temperature, elevation, land cover |

Built with three.js and Vite.
