import { useEffect, useRef } from 'react';

export default function LocationMap({ patientLocation, driverLocation, hospitalLocation, center, zoom = 13 }) {
  const mapRef = useRef(null);

  useEffect(() => {
    if (!mapRef.current || (!patientLocation && !driverLocation && !center && !hospitalLocation)) return;

    if (hospitalLocation && driverLocation) {
      // Use Google Maps simple embed for routing line
      const saddr = `${driverLocation.latitude || driverLocation.lat},${driverLocation.longitude || driverLocation.lng}`;
      const daddr = `${hospitalLocation.latitude || hospitalLocation.lat},${hospitalLocation.longitude || hospitalLocation.lng}`;
      mapRef.current.innerHTML = `<iframe width="100%" height="300" frameborder="0" scrolling="no" marginheight="0" marginwidth="0" src="https://maps.google.com/maps?saddr=${saddr}&daddr=${daddr}&output=embed"></iframe>`;
      return;
    }

    // Simple iframe map using OpenStreetMap
    const mapCenter = center || patientLocation || driverLocation;
    if (!mapCenter) return;

    const lat = mapCenter.latitude || mapCenter.lat;
    const lng = mapCenter.longitude || mapCenter.lng;
    
    // Create markers for patient and driver
    const markers = [];
    if (patientLocation) {
      markers.push(`${patientLocation.latitude || patientLocation.lat},${patientLocation.longitude || patientLocation.lng},patient`);
    }
    if (driverLocation) {
      markers.push(`${driverLocation.latitude || driverLocation.lat},${driverLocation.longitude || driverLocation.lng},driver`);
    }

    const markerParams = markers.length > 0 ? `&mlat=${markers[0].split(',')[0]}&mlon=${markers[0].split(',')[1]}` : '';
    const mapUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${lng-0.01},${lat-0.01},${lng+0.01},${lat+0.01}&layer=mapnik&marker=${markers.join('|')}${markerParams}`;

    mapRef.current.innerHTML = `<iframe width="100%" height="300" frameborder="0" src="${mapUrl}"></iframe>`;
  }, [patientLocation, driverLocation, hospitalLocation, center]);

  return (
    <div className="rounded-lg border border-slate-200 overflow-hidden">
      <div ref={mapRef} className="w-full h-[300px] bg-slate-100" />
      <div className="p-2 text-xs text-slate-500 bg-slate-50">
        {!hospitalLocation && patientLocation && <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-red-500 rounded-full"></div>
          <span>Patient Location</span>
        </div>}
        {!hospitalLocation && driverLocation && <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-blue-500 rounded-full"></div>
          <span>Driver Location</span>
        </div>}
        {hospitalLocation && <div className="flex items-center gap-2">
          <div className="w-3 h-3 bg-green-500 rounded-full"></div>
          <span>Route to Hospital</span>
        </div>}
      </div>
    </div>
  );
}
