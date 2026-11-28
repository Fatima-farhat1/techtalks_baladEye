/**
 * Google Maps styling that matches the BaladEye designs: warm paper-beige land,
 * light-blue sea, pale-green parks, white streets and yellow main roads, with
 * no business clutter.
 *
 * NOTE: JSON styles only apply when the map has NO Map ID, which is why this
 * project uses classic markers (see ReportMarkers in ReportsMap.tsx).
 */
const P = {
  land: "#ECE9E1",
  block: "#E3DFD4",
  sea: "#A9D3F0",
  park: "#CFE5C8",
  main: "#F7CF73",
  mainEdge: "#E8B84A",
  street: "#FFFFFF",
  streetEdge: "#E4E0D5",
  text: "#7A735F",
  textHalo: "#F4F2EC",
  border: "#CFCBBE",
};

const STYLES: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: P.land }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { elementType: "labels.text.fill", stylers: [{ color: P.text }] },
  {
    elementType: "labels.text.stroke",
    stylers: [{ color: P.textHalo }, { weight: 3 }],
  },
  {
    featureType: "administrative",
    elementType: "geometry.stroke",
    stylers: [{ color: P.border }],
  },
  { featureType: "administrative.land_parcel", stylers: [{ visibility: "off" }] },
  {
    featureType: "landscape.man_made",
    elementType: "geometry",
    stylers: [{ color: P.block }],
  },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "poi.park", stylers: [{ visibility: "on" }] },
  {
    featureType: "poi.park",
    elementType: "geometry",
    stylers: [{ color: P.park }],
  },
  { featureType: "road", elementType: "geometry", stylers: [{ color: P.street }] },
  {
    featureType: "road",
    elementType: "geometry.stroke",
    stylers: [{ color: P.streetEdge }],
  },
  {
    featureType: "road.arterial",
    elementType: "geometry",
    stylers: [{ color: P.main }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry",
    stylers: [{ color: P.main }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry.stroke",
    stylers: [{ color: P.mainEdge }],
  },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: P.sea }] },
  {
    featureType: "water",
    elementType: "labels.text.fill",
    stylers: [{ color: "#5E8FB3" }],
  },
];

export const getMapStyles = () => STYLES;
export const MAP_BACKGROUND = P.sea;
