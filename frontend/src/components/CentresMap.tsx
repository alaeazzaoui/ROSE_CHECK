import { useEffect } from "react";
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const pinIcon = L.divIcon({
  className: "",
  html: `<div style="width:34px;height:34px;border-radius:50% 50% 50% 0;background:linear-gradient(135deg,#ec4899,#be185d);transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 3px 8px rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center"><div style="width:10px;height:10px;border-radius:50%;background:#fff"></div></div>`,
  iconSize: [34, 34],
  iconAnchor: [17, 34],
  popupAnchor: [0, -34],
});

export type MapCentre = {
  id: string;
  name: string;
  city: string;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
};

type Props = {
  centres: MapCentre[];
  position: [number, number] | null;
  className?: string;
};

function Recenter({ points }: { points: [number, number][] }) {
  const map = useMap();

  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 13);
    else if (points.length > 1) map.fitBounds(points, { padding: [40, 40] });
  }, [points, map]);

  return null;
}

export default function CentresMap({ centres, position, className = "" }: Props) {
  const withCoords = centres.filter((c) => c.latitude != null && c.longitude != null);
  const points: [number, number][] = withCoords.map((c) => [c.latitude as number, c.longitude as number]);
  if (position) points.push(position);

  return (
    <MapContainer
      center={[33.9716, -6.8498]}
      zoom={11}
      scrollWheelZoom={false}
      className={`z-0 ${className}`}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {withCoords.map((c) => (
        <Marker key={c.id} position={[c.latitude as number, c.longitude as number]} icon={pinIcon}>
          <Popup>
            <b>{c.name}</b>
            <br />
            {c.address ? `${c.address}, ${c.city}` : c.city}
          </Popup>
        </Marker>
      ))}

      {position && (
        <CircleMarker
          center={position}
          radius={9}
          pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 }}
        />
      )}

      <Recenter points={points} />
    </MapContainer>
  );
}