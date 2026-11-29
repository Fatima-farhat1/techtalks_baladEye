import type { Municipality } from "@/features/admin/types";

export const MUNICIPALITIES: Municipality[] = [
  { id: "m-beirut", name: "Beirut Municipality", cities: ["Beirut"] },
  { id: "m-baabda", name: "Baabda Municipality", cities: ["Baabda"] },
  { id: "m-metn", name: "Metn Municipality", cities: ["Metn"] },
  { id: "m-tripoli", name: "Tripoli Municipality", cities: ["Tripoli"] },
  { id: "m-sidon", name: "Sidon Municipality", cities: ["Sidon"] },
  { id: "m-tyre", name: "Tyre Municipality", cities: ["Tyre"] },
  { id: "m-zahle", name: "Zahle Municipality", cities: ["Zahle"] },
  { id: "m-nabatieh", name: "Nabatieh Municipality", cities: ["Nabatieh"] },
  { id: "m-mopwt", name: "Ministry of Public Works and Transport", cities: [] },
];

export const findMunicipality = (id: string) => MUNICIPALITIES.find((m) => m.id === id);
