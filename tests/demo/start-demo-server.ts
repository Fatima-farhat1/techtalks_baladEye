/**
 * Starts the isolated demo server: the e2e harness (temporary in-memory MongoDB, fake Google
 * sign-in and fake DeepL, port 3417) with the REAL municipality client and the live Geoapify map.
 * Reads NEXT_PUBLIC_GEOAPIFY_KEY from .env.local when present. Never touches a real database.
 * Set E2E_SKIP_BUILD=1 to reuse the last build made with these same settings.
 */
process.env.E2E_MUNICIPALITY_REAL = "1";
process.env.E2E_MAPS_LIVE ??= "1";
void import("../e2e/start-server");
