import { describe, expect, it } from "vitest";
import {
  computeVisibleTiles,
  getNasaBackupTileUrl,
  getTileUrl,
  latLonToWorldPx,
  metersPerPixel,
  worldPxToLatLon,
} from "@/lib/geo";

describe("Web-Mercator Geo Projections & Map Tile Builders", () => {
  it("projects coordinates and round-trips back accurately", () => {
    const lat = 22.5735;
    const lon = 88.4331;
    const px = latLonToWorldPx(lat, lon, 14);
    const roundTrip = worldPxToLatLon(px.x, px.y, 14);

    expect(roundTrip.lat).toBeCloseTo(lat, 4);
    expect(roundTrip.lon).toBeCloseTo(lon, 4);
  });

  it("decreases metersPerPixel monotonically with higher zoom", () => {
    const z8 = metersPerPixel(22.5, 8);
    const z14 = metersPerPixel(22.5, 14);
    expect(z8).toBeGreaterThan(z14);
    expect(z14).toBeGreaterThan(5);
    expect(z14).toBeLessThan(15);
  });

  it("builds OSM, Esri Satellite, NASA MODIS default, and VIIRS backup URLs", () => {
    expect(getTileUrl("street", 10, 763, 444)).toBe("https://tile.openstreetmap.org/10/763/444.png");
    expect(getTileUrl("satellite", 10, 763, 444)).toBe(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/10/444/763"
    );
    expect(getTileUrl("nasa_daily", 7, 95, 55)).toContain(
      "MODIS_Terra_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/7/55/95.jpg"
    );
    expect(getNasaBackupTileUrl(7, 95, 55)).toContain(
      "VIIRS_SNPP_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/7/55/95.jpg"
    );
  });

  it("computes bounded visible tiles covering the viewport", () => {
    const tiles = computeVisibleTiles({
      centerLat: 22.5735,
      centerLon: 88.4331,
      zoom: 12,
      width: 720,
      height: 440,
    });
    expect(tiles.length).toBeGreaterThanOrEqual(6);
    for (const tile of tiles) {
      expect(tile.tx).toBeGreaterThanOrEqual(0);
      expect(tile.ty).toBeGreaterThanOrEqual(0);
    }
  });
});
