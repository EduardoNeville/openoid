# Free Alternatives: Property / Auto / Weather / Census

Generated: 2026-12-12T14:50:01.394290Z

## Summary
- **12 providers** analyzed
- **12 providers** have at least one verified keyless alternative
- **0 providers** have no keyless alternative (all require keys or are blocked)

## Verdict Distribution
- **keyed_free**: 2
- **none**: 10

## Provider Alternatives

| Provider | Capability | Verdict | Keyless Alternatives |
|----------|------------|---------|---------------------|
| zillow | Residential property search, details, Zestimate valuations, rental listings, age... | none | [Nominatim (OpenStreetMap)](https://nominatim.openstreetmap.org/search), [Census Geocoder](https://geocoding.geo.census.gov/geocoder/locations/onelineaddress), [Eurostat Housing Statistics](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ilc_lvho02) |
| homes.com | Residential property search (sale/rent), property details, agent profiles | none | [Nominatim (OpenStreetMap)](https://nominatim.openstreetmap.org/search), [Census Geocoder](https://geocoding.geo.census.gov/geocoder/locations/onelineaddress) |
| loopnet | Commercial real estate listings, broker profiles, property details | none | [Nominatim (OpenStreetMap)](https://nominatim.openstreetmap.org/search), [Census Geocoder](https://geocoding.geo.census.gov/geocoder/locations/onelineaddress) |
| cars.com | Vehicle listings search, dealer inventory, listing details, comparison tool | none | [NHTSA Vehicle Makes API](https://vpic.nhtsa.dot.gov/api/vehicles/GetMakesForVehicleType/car), [NHTSA VIN Decoder](https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVin/), [NHTSA Recalls API](https://api.nhtsa.gov/recalls/recallsByVehicle) |
| carfax | Vehicle history reports, VIN-based listings, pricing, accident/ownership/service... | none | [NHTSA VIN Decoder](https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVin/), [NHTSA Recalls API](https://api.nhtsa.gov/recalls/recallsByVehicle) |
| bid.cars | Auction vehicle listings, lot details, sales history, VIN/make/model search | none | [NHTSA VIN Decoder](https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVin/), [NHTSA Vehicle Makes API](https://vpic.nhtsa.dot.gov/api/vehicles/GetMakesForVehicleType/car) |
| edmunds | Vehicle specs, inventory search, pricing, makes/models/trims | none | [NHTSA Vehicle Makes API](https://vpic.nhtsa.dot.gov/api/vehicles/GetMakesForVehicleType/car), [NHTSA VIN Decoder](https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVin/) |
| aaa-gas-prices | National/state/metro gas prices (all grades), EV charging prices, historical tre... | keyed_free | [AAA Gas Prices WordPress API](https://gasprices.aaa.com/wp-json/wp/v2/posts) |
| weather-underground | Current conditions, forecasts, historical airport/PWS data, air quality | none | [National Weather Service API](https://api.weather.gov/points/{lat},{lon}), [Open-Meteo Weather API](https://api.open-meteo.com/v1/forecast), [Open-Meteo Historical Weather](https://archive-api.open-meteo.com/v1/archive) |
| accuweather | Current conditions, daily/hourly forecasts, alerts, allergens, radar, location s... | none | [National Weather Service API](https://api.weather.gov/points/{lat},{lon}), [Open-Meteo Weather API](https://api.open-meteo.com/v1/forecast) |
| iqair | City air quality (AQI, pollutants), rankings, forecasts, pollen, health recommen... | none | [Open-Meteo Air Quality API](https://air-quality-api.open-meteo.com/v1/air-quality), [World Air Quality Index (WAQI)](https://api.waqi.info/feed/{city}/) |
| censusdata.xyz | US Census/ACS data query (28k+ variables), variable discovery, multi-geography c... | keyed_free | [Census Geocoder](https://geocoding.geo.census.gov/geocoder/locations/onelineaddress), [Eurostat Statistics API](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/) |

## Detailed Alternatives

### zillow
**Capability**: Residential property search, details, Zestimate valuations, rental listings, agent profiles
**Verdict**: none
**Reason**: All Zillow endpoints require authenticated API access; public pages blocked by PerimeterX bot protection. No keyless structured API exists.

**Alternatives**:
- **Nominatim (OpenStreetMap)** (keyless)
  - URL: `https://nominatim.openstreetmap.org/search`
  - Method: GET
  - Verified: HTTP 200, 515 bytes
  - Params: q, format, limit
  - Notes: Geocoding only; no property valuations or listings. Rate limited to 1 req/sec. Requires valid User-Agent.

- **Census Geocoder** (keyless)
  - URL: `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress`
  - Method: GET
  - Verified: HTTP 200, 672 bytes
  - Params: address, benchmark, format
  - Notes: Official US Census address geocoder. No API key required. Returns TIGER/Line coordinates and address components.

- **Eurostat Housing Statistics** (keyless)
  - URL: `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ilc_lvho02`
  - Method: GET
  - Verified: HTTP 200, 8130 bytes
  - Params: format, lang, time, geo
  - Notes: European housing tenure/distribution stats. Not US property listings but provides macro housing indicators. JSON and TSV formats.

### homes.com
**Capability**: Residential property search (sale/rent), property details, agent profiles
**Verdict**: none
**Reason**: Public pages return 403 Access Denied. No public API.

**Alternatives**:
- **Nominatim (OpenStreetMap)** (keyless)
  - URL: `https://nominatim.openstreetmap.org/search`
  - Method: GET
  - Verified: HTTP 200, 515 bytes
  - Params: q, format, limit
  - Notes: Geocoding only. Rate limited to 1 req/sec.

- **Census Geocoder** (keyless)
  - URL: `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress`
  - Method: GET
  - Verified: HTTP 200, 672 bytes
  - Params: address, benchmark, format
  - Notes: US address geocoding with TIGER/Line data.

### loopnet
**Capability**: Commercial real estate listings, broker profiles, property details
**Verdict**: none
**Reason**: Public pages return 403/redirect. No public API.

**Alternatives**:
- **Nominatim (OpenStreetMap)** (keyless)
  - URL: `https://nominatim.openstreetmap.org/search`
  - Method: GET
  - Verified: HTTP 200, 515 bytes
  - Params: q, format, limit
  - Notes: Geocoding for commercial addresses. Can query amenity=office, amenity=commercial via Overpass (intermittent).

- **Census Geocoder** (keyless)
  - URL: `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress`
  - Method: GET
  - Verified: HTTP 200, 672 bytes
  - Params: address, benchmark, format
  - Notes: US commercial address geocoding.

### cars.com
**Capability**: Vehicle listings search, dealer inventory, listing details, comparison tool
**Verdict**: none
**Reason**: Cloudflare bot protection (403). No public API.

**Alternatives**:
- **NHTSA Vehicle Makes API** (keyless)
  - URL: `https://vpic.nhtsa.dot.gov/api/vehicles/GetMakesForVehicleType/car`
  - Method: GET
  - Verified: HTTP 200, 18152 bytes
  - Params: format
  - Notes: Complete list of vehicle makes. No auth required. Supports JSON/XML.

- **NHTSA VIN Decoder** (keyless)
  - URL: `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVin/`
  - Method: GET
  - Verified: HTTP 200, 11831 bytes
  - Params: vin, format
  - Notes: Decode any 17-char VIN to 140+ variables (make, model, year, engine, safety, plant). No auth.

- **NHTSA Recalls API** (keyless)
  - URL: `https://api.nhtsa.gov/recalls/recallsByVehicle`
  - Method: GET
  - Verified: HTTP 200, 4962 bytes
  - Params: make, model, modelYear
  - Notes: Official recall data by make/model/year. No auth required.

### carfax
**Capability**: Vehicle history reports, VIN-based listings, pricing, accident/ownership/service records
**Verdict**: none
**Reason**: Requires paid subscription. No public API.

**Alternatives**:
- **NHTSA VIN Decoder** (keyless)
  - URL: `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVin/`
  - Method: GET
  - Verified: HTTP 200, 11831 bytes
  - Params: vin, format
  - Notes: Decodes VIN to specs. No accident/ownership history but provides manufacturer specs.

- **NHTSA Recalls API** (keyless)
  - URL: `https://api.nhtsa.gov/recalls/recallsByVehicle`
  - Method: GET
  - Verified: HTTP 200, 4962 bytes
  - Params: make, model, modelYear
  - Notes: Recall history for make/model/year. Partial substitute for safety history.

### bid.cars
**Capability**: Auction vehicle listings, lot details, sales history, VIN/make/model search
**Verdict**: none
**Reason**: No public API. Site requires registration for full access.

**Alternatives**:
- **NHTSA VIN Decoder** (keyless)
  - URL: `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVin/`
  - Method: GET
  - Verified: HTTP 200, 11831 bytes
  - Params: vin, format
  - Notes: Decode auction VINs to verify specs. No auction pricing history.

- **NHTSA Vehicle Makes API** (keyless)
  - URL: `https://vpic.nhtsa.dot.gov/api/vehicles/GetMakesForVehicleType/car`
  - Method: GET
  - Verified: HTTP 200, 18152 bytes
  - Params: format
  - Notes: Validate make names from auction listings.

### edmunds
**Capability**: Vehicle specs, inventory search, pricing, makes/models/trims
**Verdict**: none
**Reason**: Edmunds API requires partnership. Public inventory search blocked.

**Alternatives**:
- **NHTSA Vehicle Makes API** (keyless)
  - URL: `https://vpic.nhtsa.dot.gov/api/vehicles/GetMakesForVehicleType/car`
  - Method: GET
  - Verified: HTTP 200, 18152 bytes
  - Params: format
  - Notes: Authoritative make list (195 makes).

- **NHTSA VIN Decoder** (keyless)
  - URL: `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVin/`
  - Method: GET
  - Verified: HTTP 200, 11831 bytes
  - Params: vin, format
  - Notes: Decode VIN to model/trim/engine. No pricing.

### aaa-gas-prices
**Capability**: National/state/metro gas prices (all grades), EV charging prices, historical trends, news
**Verdict**: keyed_free

**Alternatives**:
- **AAA Gas Prices WordPress API** (keyless)
  - URL: `https://gasprices.aaa.com/wp-json/wp/v2/posts`
  - Method: GET
  - Verified: HTTP 200, 7436 bytes
  - Params: search, per_page
  - Notes: Public WP REST API. Gas prices embedded in HTML content of news posts. Requires parsing. Structured state averages page also scrapeable at /state-gas-price-averages/.

- **AAA State Gas Price Averages Page** (derived)
  - URL: `https://gasprices.aaa.com/state-gas-price-averages/`
  - Method: GET
  - Verified: HTTP 200, 96614 bytes
  - Params: 
  - Notes: HTML table with all 50 states + DC current averages. Scrapeable but fragile. No CORS/API.

### weather-underground
**Capability**: Current conditions, forecasts, historical airport/PWS data, air quality
**Verdict**: none
**Reason**: Requires API key (IBM). No keyless tier.

**Alternatives**:
- **National Weather Service API** (keyless)
  - URL: `https://api.weather.gov/points/{lat},{lon}`
  - Method: GET
  - Verified: HTTP 200, 3894 bytes
  - Params: lat, lon
  - Notes: Official US government weather. Requires descriptive User-Agent (e.g., 'OpenoidBot/0.1 +contact'). Returns forecast/observation URLs. No key.

- **Open-Meteo Weather API** (keyless)
  - URL: `https://api.open-meteo.com/v1/forecast`
  - Method: GET
  - Verified: HTTP 200, 931 bytes
  - Params: latitude, longitude, current, daily, timezone
  - Notes: Global weather forecasts (GFS, ECMWF, etc.). Current + 7-day daily + hourly. No key. Generous rate limits.

- **Open-Meteo Historical Weather** (keyless)
  - URL: `https://archive-api.open-meteo.com/v1/archive`
  - Method: GET
  - Verified: HTTP 200, 1024 bytes
  - Params: latitude, longitude, start_date, end_date, daily
  - Notes: Historical reanalysis data (ERA5). Up to 40 years back. No key.

### accuweather
**Capability**: Current conditions, daily/hourly forecasts, alerts, allergens, radar, location search
**Verdict**: none
**Reason**: Requires API key. No keyless tier.

**Alternatives**:
- **National Weather Service API** (keyless)
  - URL: `https://api.weather.gov/points/{lat},{lon}`
  - Method: GET
  - Verified: HTTP 200, 3894 bytes
  - Params: lat, lon
  - Notes: US forecasts/alerts/observations. Requires descriptive UA. No key.

- **Open-Meteo Weather API** (keyless)
  - URL: `https://api.open-meteo.com/v1/forecast`
  - Method: GET
  - Verified: HTTP 200, 931 bytes
  - Params: latitude, longitude, current, daily, hourly, timezone
  - Notes: Global forecasts. Includes alerts via partner (MeteoAlarm). No key.

### iqair
**Capability**: City air quality (AQI, pollutants), rankings, forecasts, pollen, health recommendations, map clusters
**Verdict**: none
**Reason**: Requires API key (incorrect_api_key error on keyless calls).

**Alternatives**:
- **Open-Meteo Air Quality API** (keyless)
  - URL: `https://air-quality-api.open-meteo.com/v1/air-quality`
  - Method: GET
  - Verified: HTTP 200, 684 bytes
  - Params: latitude, longitude, current, hourly, timezone
  - Notes: CAMS/EEA data. PM10, PM2.5, CO, NO2, SO2, O3, dust, UV. Global. No key. Hourly + daily forecast.

- **World Air Quality Index (WAQI)** (keyless)
  - URL: `https://api.waqi.info/feed/{city}/`
  - Method: GET
  - Verified: HTTP 200, 2268 bytes
  - Params: token
  - Notes: Demo token 'demo' works for limited calls. Real-time AQI for 10000+ stations. Requires token param (demo works).

### censusdata.xyz
**Capability**: US Census/ACS data query (28k+ variables), variable discovery, multi-geography comparisons
**Verdict**: keyed_free

**Alternatives**:
- **Census Geocoder** (keyless)
  - URL: `https://geocoding.geo.census.gov/geocoder/locations/onelineaddress`
  - Method: GET
  - Verified: HTTP 200, 672 bytes
  - Params: address, benchmark, format
  - Notes: Geocode addresses to Census geography (state, county, tract, block). No key.

- **US Census Bureau API** (keyed_free)
  - URL: `https://api.census.gov/data/`
  - Method: GET
  - Verified: HTTP 200, 8764 bytes
  - Params: get, for, in, key
  - Notes: Requires free API key (instant signup). Access to all ACS/Decennial datasets. 500 req/day default. Key in query param.

- **Eurostat Statistics API** (keyless)
  - URL: `https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/`
  - Method: GET
  - Verified: HTTP 200, 8130 bytes
  - Params: format, lang, time, geo
  - Notes: EU equivalent of Census. Housing, population, income, employment. No key. JSON/TSV/SDMX.
