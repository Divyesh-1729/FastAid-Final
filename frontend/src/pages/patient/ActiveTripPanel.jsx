import { useEffect, useMemo, useState } from 'react';
import { socket } from '../../socket/socket.js';
import { SOCKET_EVENTS } from '../../constants/socketEvents.js';
import TripTimeline from '../../components/TripTimeline.jsx';
import LocationMap from '../../components/LocationMap.jsx';
import { useToast } from '../../hooks/useToast.js';

export default function ActiveTripPanel({ trip }) {
  const toast = useToast();
  const [state, setState] = useState(trip);
  const [eta, setEta] = useState(trip?.eta || null);
  const [showCancel, setShowCancel] = useState(false);

  const calculateETA = (lat1, lon1, lat2, lon2) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return null;
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    const distance = R * c;
    return Math.max(1, Math.round((distance / 40) * 60)); // 40km/h avg speed
  };

  useEffect(() => setState(trip), [trip]);

  useEffect(() => {
    const onStatus = (payload) => {
      if (payload?.status === 'cancelled') {
        setState(null);
        return;
      }
      setState((prev) => ({ ...prev, ...payload }));
      if (payload?.status === 'completed') toast.success('Trip completed successfully');
    };
    const onAssigned = (payload) => {
      setState((prev) => ({ ...prev, ...payload }));
      if (payload.eta) setEta(payload.eta);
      toast.success('Driver assigned — help is on the way');
    };
    const onDriverLocation = (payload) => {
      setState((prev) => {
        if (!prev) return prev;
        const nextState = { ...prev, driverLocation: payload };
        if (prev.status === 'driver_assigned' && prev.pickupLocation?.coordinates?.length >= 2) {
          nextState.eta = calculateETA(
            payload.latitude, payload.longitude,
            prev.pickupLocation.coordinates[1], prev.pickupLocation.coordinates[0]
          ) || prev.eta;
        } else if (prev.status === 'in_transit' && prev.destination?.coordinates?.length >= 2) {
          nextState.eta = calculateETA(
            payload.latitude, payload.longitude,
            prev.destination.coordinates[1], prev.destination.coordinates[0]
          ) || prev.eta;
        }
        return nextState;
      });
    };

    socket.on(SOCKET_EVENTS.TRIP_STATUS_UPDATE, onStatus);
    socket.on(SOCKET_EVENTS.TRIP_ASSIGNED, onAssigned);
    socket.on(SOCKET_EVENTS.DRIVER_LOCATION, onDriverLocation);
    return () => {
      socket.off(SOCKET_EVENTS.TRIP_STATUS_UPDATE, onStatus);
      socket.off(SOCKET_EVENTS.TRIP_ASSIGNED, onAssigned);
      socket.off(SOCKET_EVENTS.DRIVER_LOCATION, onDriverLocation);
    };
  }, [toast]);

  // Decrement ETA every 60 seconds
  useEffect(() => {
    const currentEta = state?.eta;
    if (!currentEta || currentEta <= 0) return undefined;
    const id = setInterval(() => {
      setState((prev) => prev && prev.eta > 0 ? { ...prev, eta: prev.eta - 1 } : prev);
    }, 60000);
    return () => clearInterval(id);
  }, [state?.eta]);

  const status = useMemo(() => state?.status || 'pending', [state]);

  const cancelTrip = () => {
    socket.emit(SOCKET_EVENTS.CANCEL_TRIP, { tripId: state?._id || state?.tripId });
    setShowCancel(false);
  };

  if (!state) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 text-sm font-semibold text-slate-900">Active Emergency Trip</div>
      <div className="grid gap-4 md:grid-cols-2">
        <TripTimeline status={status} />
        <div className="space-y-2 text-sm text-slate-700">
          <div>
            <span className="text-slate-500">Emergency:</span>{' '}
            {state.emergencyType || 'General Emergency'}
          </div>
          <div>
            <span className="text-slate-500">ETA:</span>{' '}
            {state.eta != null ? `${state.eta} min` : 'Calculating…'}
          </div>
          <div>
            <span className="text-slate-500">Driver:</span>{' '}
            {state.driverId?.name || state.driverName || 'Awaiting assignment'}
          </div>
          {(state.driverId?.phone || state.driverPhone) && (
            <div>
              <span className="text-slate-500">Phone:</span> {state.driverId?.phone || state.driverPhone}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4">
        <LocationMap 
          patientLocation={state.pickupLocation?.coordinates?.length >= 2 ? {
            latitude: state.pickupLocation.coordinates[1],
            longitude: state.pickupLocation.coordinates[0]
          } : null}
          driverLocation={state.driverLocation}
          hospitalLocation={state.destination?.coordinates?.length >= 2 ? {
            longitude: state.destination.coordinates[0],
            latitude: state.destination.coordinates[1]
          } : null}
        />
      </div>

      {status === 'pending' && (
        <div className="mt-4">
          {!showCancel ? (
            <button
              type="button"
              onClick={() => setShowCancel(true)}
              className="rounded-md border border-red-200 px-3 py-2 text-sm text-red-700 hover:bg-red-50"
            >
              Cancel Request
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-700">Cancel this emergency request?</span>
              <button
                type="button"
                onClick={cancelTrip}
                className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white"
              >
                Yes, Cancel
              </button>
              <button
                type="button"
                onClick={() => setShowCancel(false)}
                className="rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-700"
              >
                Keep
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
