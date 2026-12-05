export interface VerifiedCoordinates {
  latitude: number;
  longitude: number;
  displayName: string;
}

const KNOWN_VERIFIED_LANDMARKS: Array<{ pattern: RegExp; coords: VerifiedCoordinates }> = [
  {
    pattern: /salt\s*lake|sector\s*5|sector\s*v/i,
    coords: { latitude: 22.5735, longitude: 88.4331, displayName: "Salt Lake Sector V, Kolkata" },
  },
  {
    pattern: /howrah/i,
    coords: { latitude: 22.5839, longitude: 88.3426, displayName: "Howrah Station Area, Howrah" },
  },
  {
    pattern: /park\s*circus/i,
    coords: { latitude: 22.5432, longitude: 88.3663, displayName: "Park Circus 7-Point, Kolkata" },
  },
  {
    pattern: /park\s*street/i,
    coords: { latitude: 22.5535, longitude: 88.3522, displayName: "Park Street, Kolkata" },
  },
  {
    pattern: /dum\s*dum/i,
    coords: { latitude: 22.625, longitude: 88.42, displayName: "Dum Dum Park, Kolkata" },
  },
  {
    pattern: /sealdah/i,
    coords: { latitude: 22.5675, longitude: 88.3702, displayName: "Sealdah, Kolkata" },
  },
  {
    pattern: /jadavpur/i,
    coords: { latitude: 22.4989, longitude: 88.3714, displayName: "Jadavpur, Kolkata" },
  },
  {
    pattern: /ballygunge/i,
    coords: { latitude: 22.528, longitude: 88.3659, displayName: "Ballygunge, Kolkata" },
  },
  {
    pattern: /guwahati/i,
    coords: { latitude: 26.1445, longitude: 91.7362, displayName: "Guwahati, Assam" },
  },
  {
    pattern: /silchar/i,
    coords: { latitude: 24.8333, longitude: 92.7789, displayName: "Silchar, Assam" },
  },
  {
    pattern: /kaziranga/i,
    coords: { latitude: 26.5775, longitude: 93.1711, displayName: "Kaziranga, Assam" },
  },
  {
    pattern: /dibrugarh/i,
    coords: { latitude: 27.4728, longitude: 94.912, displayName: "Dibrugarh, Assam" },
  },
  {
    pattern: /barpeta/i,
    coords: { latitude: 26.3229, longitude: 91.0063, displayName: "Barpeta, Assam" },
  },
  {
    pattern: /assam/i,
    coords: { latitude: 26.2006, longitude: 92.9376, displayName: "Assam Region" },
  },
  {
    pattern: /patna/i,
    coords: { latitude: 25.5941, longitude: 85.1376, displayName: "Patna Central, Bihar" },
  },
];

/**
 * Resolves coordinates ONLY after a human operator confirms or edits a verified location.
 * Never auto-geocodes unverified citizen reports.
 */
export async function resolveVerifiedCoordinates(
  verifiedLocation: string
): Promise<VerifiedCoordinates | null> {
  const trimmed = verifiedLocation.trim();
  if (!trimmed) return null;

  for (const entry of KNOWN_VERIFIED_LANDMARKS) {
    if (entry.pattern.test(trimmed)) {
      return entry.coords;
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(trimmed)}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": process.env.GEOCODER_USER_AGENT ?? "CrisisSense-Prototype/1.0",
      },
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const data = (await res.json()) as Array<{ lat?: string; lon?: string; display_name?: string }>;
    const first = data[0];
    if (!first?.lat || !first?.lon) return null;

    const lat = Number(first.lat);
    const lon = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

    return {
      latitude: lat,
      longitude: lon,
      displayName: first.display_name ?? trimmed,
    };
  } catch {
    return null;
  }
}
