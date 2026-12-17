/** Fictional demonstration data. Nothing here is a real person, address or credential. */
export const DEMO_ACCOUNTS = {
  resident: { email: "rana.haddad@demo.test", fullName: "Rana Haddad", role: "resident" as const },
  admin: { email: "karim.admin@demo.test", fullName: "Karim Nasr", role: "admin" as const },
  municipality: {
    email: "beirut.crew@demo.test",
    fullName: "Beirut Works Crew",
    role: "municipality" as const,
    municipalityId: "m-beirut",
  },
} as const;

export type DemoRole = keyof typeof DEMO_ACCOUNTS;

export const DEMO_REPORT = {
  /** The category card label shown on the form. */
  categoryLabel: /Potholes/i,
  description:
    "A large pothole has developed on this road, creating difficulties for drivers and increasing the risk of vehicle damage. Municipal maintenance is requested.",
  /** Where the pin lands on the offline picker (Beirut). The live map clicks this fraction of the map box. */
  mapClick: { x: 0.48, y: 0.5 },
  municipalityName: "Beirut",
  placeQuery: "Hamra, Beirut",
  progressNote: "Crew scheduled and on site. Asphalt patching has started.",
  evidenceComment:
    "The reported road damage has been repaired by the municipal maintenance team. The affected area is now accessible to vehicles.",
} as const;
