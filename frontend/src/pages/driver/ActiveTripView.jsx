import { useState, useEffect, useRef } from 'react';
import { socket } from '../../socket/socket.js';
import { SOCKET_EVENTS } from '../../constants/socketEvents.js';
import TripTimeline from '../../components/TripTimeline.jsx';
import LocationMap from '../../components/LocationMap.jsx';
import DriverChatPanel from './DriverChatPanel.jsx';
import HandoverReportForm from './HandoverReportForm.jsx';
import { useToast } from '../../hooks/useToast.js';

export default function ActiveTripView({ trip, onClearTrip }) {
  const toast = useToast();
  const [showReport, setShowReport] = useState(false);
  const [hospitalName, setHospitalName] = useState('');
  const [driverLocation, setDriverLocation] = useState(null);
  const [isCompleting, setIsCompleting] = useState(false);
  const hasToastedRef = useRef(false);

  // Fetch initial location immediately on mount
  useEffect(() => {
    navigator.geolocation.getCurrentPosition(
      (pos) => setDriverLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      (err) => console.warn('Could not get initial driver location', err)
    );
  }, []);
  const [hospitals, setHospitals] = useState([]);
  const [selectedHospital, setSelectedHospital] = useState(null);

  useEffect(() => {
    const onDriverLocation = (payload) => {
      setDriverLocation({ latitude: payload.latitude, longitude: payload.longitude });
    };
    socket.on(SOCKET_EVENTS.DRIVER_LOCATION, onDriverLocation);
    return () => socket.off(SOCKET_EVENTS.DRIVER_LOCATION, onDriverLocation);
  }, []);

  const tripId = trip?._id;
  const status = trip?.status;

  const patientLocation = trip?.pickupLocation?.coordinates?.length >= 2 ? {
    latitude: trip.pickupLocation.coordinates[1],
    longitude: trip.pickupLocation.coordinates[0]
  } : null;

  // Fetch nearby hospitals when driver arrives at the patient
  useEffect(() => {
    if (status === 'driver_arrived' && patientLocation) {
      import('../../lib/axios.js').then(({ default: api }) => {
        api.get(`/hospitals/nearby?lng=${patientLocation.longitude}&lat=${patientLocation.latitude}&radius=15`)
          .then((res) => {
            if (res.data.hospitals && res.data.hospitals.length > 0) {
              setHospitals(res.data.hospitals);
              setSelectedHospital(res.data.hospitals[0]);
              setHospitalName(res.data.hospitals[0].name);
            }
          })
          .catch((err) => console.error('Failed to fetch hospitals', err));
      });
    }
  }, [status, patientLocation?.longitude, patientLocation?.latitude]);


  useEffect(() => {
    if (status === 'bed_ready' && !hasToastedRef.current) {
      toast.success('Hospital bed is ready! You can now complete the trip.', { duration: 5000 });
      hasToastedRef.current = true;
    }
  }, [status]);

  if (!trip) return null;

  const hospitalLocation = selectedHospital?.location?.coordinates?.length >= 2 ? {
    longitude: selectedHospital.location.coordinates[0],
    latitude: selectedHospital.location.coordinates[1]
  } : (trip.destination?.coordinates?.length >= 2 ? {
    longitude: trip.destination.coordinates[0],
    latitude: trip.destination.coordinates[1]
  } : null);

  const handleMovingToHospital = async () => {
    let finalCoordinates = selectedHospital?.location?.coordinates || null;
    
    if (!finalCoordinates && hospitalName) {
      try {
        // Use free Nominatim API to geocode the manually typed hospital name
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(hospitalName)}&limit=1`);
        const data = await res.json();
        if (data && data.length > 0) {
          finalCoordinates = [parseFloat(data[0].lon), parseFloat(data[0].lat)];
        }
      } catch (err) {
        console.warn('Geocoding failed', err);
      }
    }
    
    socket.emit(SOCKET_EVENTS.MOVING_TO_HOSPITAL, {
      tripId,
      hospitalId: selectedHospital?._id || null,
      hospitalName: hospitalName || 'Nearest Hospital',
      hospitalCoordinates: finalCoordinates,
    });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-2 text-sm font-semibold text-slate-900">Active Trip</div>
      <TripTimeline status={status} />
      
      <div className="mt-3 space-y-2 text-sm text-slate-700">
        <div><span className="font-medium">Emergency Type:</span> {trip.emergencyType || 'General Emergency'}</div>
        
        {trip.patientId && (
          <div className="rounded-md bg-slate-50 p-3 mt-2 border border-slate-100">
            <div className="font-semibold text-slate-800 mb-1">Patient Details</div>
            <div>Name: {trip.patientId.name}</div>
            <div>Phone: {trip.patientId.phone || 'N/A'}</div>
            <div>Blood Group: {trip.patientId.bloodGroup || 'Unknown'}</div>
            {Array.isArray(trip.patientId.allergies) && trip.patientId.allergies.length > 0 && (
              <div className="text-red-600">Allergies: {trip.patientId.allergies.join(', ')}</div>
            )}
          </div>
        )}

        {trip.destination?.hospitalName && (
          <div className="mt-2"><span className="font-medium">Destination:</span> {trip.destination.hospitalName}</div>
        )}
      </div>

      <div className="mt-4">
        <LocationMap 
          patientLocation={patientLocation}
          driverLocation={driverLocation}
          hospitalLocation={hospitalLocation}
        />
      </div>
      
      <div className="mt-4">
        <DriverChatPanel tripId={tripId} />
      </div>
      
      <div className="mt-3 flex flex-wrap gap-2">
        {status === 'driver_assigned' && (
          <button
            type="button"
            onClick={() => socket.emit(SOCKET_EVENTS.ARRIVED_PATIENT, { tripId })}
            className="rounded-md bg-slate-900 px-3 py-2 text-sm text-white"
          >
            Arrived at Patient
          </button>
        )}
        {status === 'driver_arrived' && (
          <div className="flex w-full gap-2">
            {hospitals.length > 0 ? (
              <select
                value={selectedHospital?._id || ''}
                onChange={(e) => {
                  const h = hospitals.find(x => x._id === e.target.value);
                  setSelectedHospital(h);
                  setHospitalName(h?.name || '');
                }}
                className="flex-1 rounded-md border border-slate-200 px-3 py-2 text-sm"
              >
                {hospitals.map((h) => (
                  <option key={h._id} value={h._id}>{h.name}</option>
                ))}
              </select>
            ) : (
              <input
                value={hospitalName}
                onChange={(e) => setHospitalName(e.target.value)}
                placeholder="Hospital name"
                className="flex-1 rounded-md border border-slate-200 px-3 py-2 text-sm"
              />
            )}
            <button
              type="button"
              onClick={handleMovingToHospital}
              className="rounded-md bg-slate-900 px-3 py-2 text-sm text-white"
            >
              Moving to Hospital
            </button>
          </div>
        )}
        {status === 'in_transit' && (
          <button
            type="button"
            onClick={() => socket.emit(SOCKET_EVENTS.ARRIVED_HOSPITAL, { tripId })}
            className="rounded-md bg-slate-900 px-3 py-2 text-sm text-white"
          >
            Arrived at Hospital
          </button>
        )}
        {status === 'arrived_hospital' && trip.destination?.hospitalId && (
          <div className="rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800 w-full text-center">
            Waiting for Hospital to Mark Bed Ready...
          </div>
        )}
        {(status === 'bed_ready' || (status === 'arrived_hospital' && !trip.destination?.hospitalId)) && (
          <button
            type="button"
            disabled={isCompleting}
            onClick={async () => {
              setIsCompleting(true);
              try {
                const api = (await import('../../lib/axios.js')).default;
                await api.post(`/trips/${tripId}/complete-driver`);
                toast.success('Trip completed successfully! Bill generated.');
                setShowReport(true);
              } catch (error) {
                toast.error('Failed to complete trip');
                console.error(error);
              } finally {
                setIsCompleting(false);
              }
            }}
            className="rounded-md bg-green-600 px-3 py-2 text-sm text-white disabled:opacity-50"
          >
            {isCompleting ? 'Completing...' : 'Complete Trip & Generate Bill'}
          </button>
        )}
      </div>
      {showReport && (
        <HandoverReportForm 
          tripId={tripId} 
          onClose={() => {
            setShowReport(false);
            if (onClearTrip) onClearTrip();
          }} 
        />
      )}
    </div>
  );
}

