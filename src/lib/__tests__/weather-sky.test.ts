import { describe, expect, it } from "vitest";
import { getWibSkyPhase, mapWmoWeatherCode } from "@/lib/weather-sky";
import { normalizeWeatherLocation } from "@/lib/lab-flags";

describe("getWibSkyPhase", () => {
  it("maps WIB hours accurately into dawn, day, dusk, and night", () => {
    // 06:00 WIB = 23:00 UTC previous day
    expect(getWibSkyPhase(new Date("2027-01-01T23:00:00Z")).phase).toBe("dawn");
    // 12:00 WIB = 05:00 UTC
    expect(getWibSkyPhase(new Date("2027-01-02T05:00:00Z")).phase).toBe("day");
    // 17:00 WIB = 10:00 UTC
    expect(getWibSkyPhase(new Date("2027-01-02T10:00:00Z")).phase).toBe("dusk");
    // 22:00 WIB = 15:00 UTC
    expect(getWibSkyPhase(new Date("2027-01-02T15:00:00Z")).phase).toBe("night");
    // 03:00 WIB = 20:00 UTC previous day
    expect(getWibSkyPhase(new Date("2027-01-01T20:00:00Z")).phase).toBe("night");
  });
});

describe("mapWmoWeatherCode", () => {
  it("maps clear, cloudy, fog, rain, storm, and unknown codes cleanly", () => {
    expect(mapWmoWeatherCode(0).group).toBe("clear");
    expect(mapWmoWeatherCode(2).group).toBe("cloudy");
    expect(mapWmoWeatherCode(45).group).toBe("fog");
    expect(mapWmoWeatherCode(61).group).toBe("rain");
    expect(mapWmoWeatherCode(61).suggestRainAudio).toBe(true);
    expect(mapWmoWeatherCode(95).group).toBe("storm");
    expect(mapWmoWeatherCode(95).suggestRainAudio).toBe(true);
    expect(mapWmoWeatherCode(999).group).toBe("cloudy");
    expect(mapWmoWeatherCode(Number.NaN).group).toBe("cloudy");
  });
});

describe("normalizeWeatherLocation (geolocation-only)", () => {
  it("returns null for missing, corrupt, or legacy preset-city objects", () => {
    expect(normalizeWeatherLocation(null)).toBeNull();
    expect(normalizeWeatherLocation(undefined)).toBeNull();
    expect(normalizeWeatherLocation("jakarta")).toBeNull();
    // Legacy schema used `name` without `label` -> reset safely to null
    expect(
      normalizeWeatherLocation({
        name: "Yogyakarta",
        lat: -7.7956,
        lon: 110.3695,
      })
    ).toBeNull();
    expect(
      normalizeWeatherLocation({ label: "Lokasi Saat Ini", lat: Number.NaN, lon: 110 })
    ).toBeNull();
  });

  it("clamps valid geolocation coordinates and preserves label", () => {
    expect(
      normalizeWeatherLocation({
        label: "  Lokasi Saat Ini  ",
        lat: -7.7956,
        lon: 110.3695,
      })
    ).toEqual({
      label: "Lokasi Saat Ini",
      lat: -7.7956,
      lon: 110.3695,
    });
    expect(
      normalizeWeatherLocation({
        label: "Uji Clamp",
        lat: 120,
        lon: -250,
      })
    ).toEqual({
      label: "Uji Clamp",
      lat: 90,
      lon: -180,
    });
  });
});
