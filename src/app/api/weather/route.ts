import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  lat: z.coerce.number().finite().min(-90).max(90),
  lon: z.coerce.number().finite().min(-180).max(180),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const parsed = querySchema.safeParse({
    lat: url.searchParams.get("lat"),
    lon: url.searchParams.get("lon"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, message: "Koordinat tidak valid." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { lat, lon } = parsed.data;
  const openMeteoUrl = new URL("https://api.open-meteo.com/v1/forecast");
  openMeteoUrl.searchParams.set("latitude", lat.toFixed(4));
  openMeteoUrl.searchParams.set("longitude", lon.toFixed(4));
  openMeteoUrl.searchParams.set(
    "current",
    "temperature_2m,weather_code,is_day"
  );
  openMeteoUrl.searchParams.set("timezone", "Asia/Jakarta");

  try {
    const response = await fetch(openMeteoUrl.toString(), {
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      return NextResponse.json(
        { ok: false },
        { status: 200, headers: { "Cache-Control": "private, max-age=300" } }
      );
    }

    const data = (await response.json()) as {
      current?: {
        temperature_2m?: number;
        weather_code?: number;
        is_day?: number;
      };
    };

    const temp = data.current?.temperature_2m;
    const code = data.current?.weather_code;
    if (typeof temp !== "number" || typeof code !== "number") {
      return NextResponse.json(
        { ok: false },
        { status: 200, headers: { "Cache-Control": "private, max-age=300" } }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        temperatureC: Math.round(temp),
        weatherCode: code,
        isDay: data.current?.is_day === 1,
        fetchedAt: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { "Cache-Control": "private, max-age=1800" },
      }
    );
  } catch (err) {
    console.error("[weather] Open-Meteo error", {
      name: err instanceof Error ? err.name : "UnknownError",
    });
    return NextResponse.json(
      { ok: false },
      { status: 200, headers: { "Cache-Control": "private, max-age=300" } }
    );
  }
}
