# United Hexes

> **Archived.** This project is no longer deployed. To run it, work inside this folder:
>
> ```bash
> cd archive/hex-map
> npm install
> npm run dev
> ```

Strategy-game maps of **India** and the **United States**, in 3D, built entirely from public data. Switch between them in the top bar (`?map=india`, the default, or `?map=us`).

## India

India and its borderlands are cut into 36,120 hexes, each 19 km across; 10,939 of them are Indian. Borders are shown as officially depicted by India.

- **Terrain:**
  - rainfall and temperature from WorldClim 2.1, giving the Thar desert, the dry Deccan plains and the wet Ghats and Northeast
  - Himalayan mountains, glaciers and Ladakh tundra from elevation data
- **Population:** NASA SEDAC GPWv4 2020 density is summed over every hex, district and state. It gives 1.39 billion.
- **Cities:**
  - every town of 100,000 or more, plus every state and union-territory capital
  - big cities use Natural Earth's urban-agglomeration figures; smaller towns use GeoNames, mostly from the 2011 Census
- **Resources:**
  - USGS deposits: manganese, bauxite, chromite, iron, copper and more
  - GeoNames tea and rubber estates and oil fields
  - coalfields where big pithead power stations cluster in the coal belt
  - crops from satellite cropland plus climate: rice, wheat, cotton, jute, sugarcane, and coffee and spices in the Western Ghats
- **Improvements:** WRI power plants: nuclear, hydro, solar, wind, coal and gas.
- **Wonders:** national parks and 7,000-metre peaks (K2, Kanchenjunga, Nanda Devi and others).

| What | Source |
| --- | --- |
| Elevation | AWS Terrain Tiles, zoom 7 |
| Land cover | NASA GIBS, MODIS IGBP land cover (2023) |
| Rainfall and temperature | WorldClim 2.1 bioclimatic normals, 1970–2000 |
| Population density | NASA SEDAC GPWv4 2020, via NASA GIBS |
| States, union territories, districts | datta07/INDIAN-SHAPEFILES (official boundaries); Natural Earth India point of view for neighbours |
| Cities, estates, parks, peaks | Natural Earth populated places; GeoNames (CC BY 4.0) |
| Power plants | WRI Global Power Plant Database v1.3 |
| Minerals | USGS Mineral Resources Data System |
| State statistics | Economic Survey 2025-26, Statistical Appendix (Ministry of Finance) |

### Economic Survey lens

The 📊 **Survey** lens maps state-wise figures from the Statistical Appendix of the [Economic Survey 2025-26](https://www.indiabudget.gov.in/economicsurvey/).

- Each state is coloured by its value, from red (worse) to teal (better). Measures with no "better" direction, such as fertility, use purple.
- Each state has a pillar whose height shows the value.
- A ranked list compares the states, with the all-India figure marked where the survey prints one.
- Clicking a state opens a scorecard of every indicator, with its rank.
- Links can be shared, e.g. `?lens=es&stat=imr`.

The 29 indicators:

| Group | Indicators (table) |
| --- | --- |
| Economy | per capita NSDP and NSDP 2024-25 (1.10A, 1.11A); NSDP and per capita growth 2023-24 (1.10B, 1.11B); multidimensional poverty 2022-23; rural and urban MPCE 2023-24 (8.9A) |
| Money | bank deposits, credit and credit–deposit ratio, March 2025 (3.3) |
| Jobs | LFPR, WPR and unemployment, July–September 2025 (8.10–8.12) |
| Health | life expectancy 2019-23 and TFR 2023 (8.1); birth, death and infant mortality rates 2023 (8.2); under-five mortality, maternal mortality, sex ratio at birth and the NITI Health Index (8.9A) |
| Nutrition | stunting, wasting and underweight, NFHS-5 (8.15–8.17) |
| Education and living | literacy 2011 (8.5); School Education Quality Index and secondary drop-out (8.9A); safe drinking water 2011 (8.6) |

`tools/build-es.mjs` reads the PDF tables with `pdftotext -layout`. It places each figure by its position under the table's numbered columns, so blank cells don't shift values. It writes the result to `public/map/india-es.json`.

Some tables cover only the larger states, so smaller states show as "not reported" there.

```bash
npm run data:fetch:india
npm run data:build:india   # also builds the Economic Survey statistics (needs pdftotext)
```

## United States

The US map is built entirely from public data. The lower 48 states plus nearby Canada and Mexico are cut into 31,310 hexes, each 24 km across. Every hex's terrain, forest, hills, rivers, city, resource and power plant comes from a real dataset, not from a person placing it by hand.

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
| Switch lens | Lens buttons on the left: terrain, states, Economic Survey statistics (India), population density, rainfall, temperature, elevation, land cover |

Built with three.js and Vite.
