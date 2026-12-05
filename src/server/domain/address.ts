/** The address without its trailing ", City" (lists show the city separately). */
export function withoutCity(address: string, city: string) {
  const suffix = `, ${city}`;
  return address.endsWith(suffix) ? address.slice(0, -suffix.length) : address;
}
