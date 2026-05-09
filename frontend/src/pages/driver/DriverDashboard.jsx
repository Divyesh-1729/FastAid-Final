import { useEffect, useRef, useState } from 'react';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import StatusBadge from '../../components/StatusBadge.jsx';
import { useLocation } from 'react-router-dom';
import { socket } from '../../socket/socket.js';
import { SOCKET_EVENTS } from '../../constants/socketEvents.js';
import { getDriverActiveTrip, getDriverTripHistory } from '../../services/tripService.js';
import ActiveTripView from './ActiveTripView.jsx';
import DriverTrips from './DriverTrips.jsx';
import EmergencyAlertModal from './EmergencyAlertModal.jsx';
import { useToast } from '../../hooks/useToast.js';

const navItems = [
  { label: 'Dashboard', to: '/driver' },
  { label: 'My Trips', to: '/driver/trips' },
  { label: 'Profile', to: '/driver/profile' },
];

export default function DriverDashboard() {
  const toast = useToast();
  const location = useLocation();
  const intervalRef = useRef(null);
  // Use a ref to always read the latest activeTrip inside the interval closure
  const activeTripRef = useRef(null);
  const [status, setStatus] = useState('offline');
  const [activeTrip, setActiveTrip] = useState(null);
  const [history, setHistory] = useState([]);
  const isTripsPage = location.pathname === '/driver/trips';

  // Keep the ref in sync with state
  useEffect(() => {
    activeTripRef.current = activeTrip;
  }, [activeTrip]);

  useEffect(() => {
    getDriverActiveTrip()
      .then((res) => setActiveTrip(res.data.trip || null))
      .catch(() => {});
    getDriverTripHistory()
      .then((res) => setHistory(res.data.trips || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const fetchTrip = () => {
      getDriverActiveTrip()
        .then((res) => setActiveTrip(res.data.trip || null))
        .catch(() => {});
    };
    const onStatus = (payload) =>
      setActiveTrip((prev) => (prev ? { ...prev, ...payload } : prev));
      
    socket.on(SOCKET_EVENTS.TRIP_ASSIGNED, fetchTrip);
    socket.on(SOCKET_EVENTS.TRIP_STATUS_UPDATE, onStatus);
    return () => {
      socket.off(SOCKET_EVENTS.TRIP_ASSIGNED, fetchTrip);
      socket.off(SOCKET_EVENTS.TRIP_STATUS_UPDATE, onStatus);
    };
  }, []);

  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current != null) clearInterval(intervalRef.current);
    };
  }, []);

  const goOnline = () => {
    navigator.geolocation.getCurrentPosition(
      (p) => {
        socket.emit(SOCKET_EVENTS.DRIVER_ONLINE, {
          longitude: p.coords.longitude,
          latitude: p.coords.latitude,
        });
        setStatus('online');
        // Emit location every 5 seconds as per spec
        intervalRef.current = setInterval(() => {
          navigator.geolocation.getCurrentPosition((pos) => {
            socket.emit(SOCKET_EVENTS.LOCATION_UPDATE, {
              longitude: pos.coords.longitude,
              latitude: pos.coords.latitude,
              tripId: activeTripRef.current?._id,
            });
          });
        }, 5000);
      },
      () => toast.error('Location access denied — please enable GPS')
    );
  };

  const goOffline = () => {
    socket.emit(SOCKET_EVENTS.DRIVER_OFFLINE, {});
    setStatus('offline');
    if (intervalRef.current != null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  // Auto-resume online status if refreshing the page with an active trip
  useEffect(() => {
    if (activeTrip && status === 'offline') {
      goOnline();
    }
  }, [activeTrip]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <DashboardLayout title="Driver Operations" navItems={navItems}>
      <EmergencyAlertModal />
      <div className="mb-4 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <StatusBadge status={status === 'online' ? 'online' : 'offline'} />
        {status === 'online' ? (
          <button
            type="button"
            onClick={goOffline}
            className="rounded-md border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50"
          >
            Go Offline
          </button>
        ) : (
          <button
            type="button"
            onClick={goOnline}
            className="rounded-md bg-green-600 px-3 py-2 text-sm font-medium text-white hover:bg-green-700"
          >
            Go Online
          </button>
        )}
      </div>

      <div className="mt-4">
        {isTripsPage ? (
          <DriverTrips history={history} />
        ) : (
          <div className="max-w-2xl">
            {activeTrip ? (
              <ActiveTripView 
                trip={activeTrip} 
                onClearTrip={() => {
                  setActiveTrip(null);
                  getDriverTripHistory()
                    .then((res) => setHistory(res.data.trips || []))
                    .catch(() => {});
                }} 
              />
            ) : (
              <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                <div className="text-4xl mb-4">🚑</div>
                <div className="text-lg font-semibold text-slate-900">Ready for Dispatch</div>
                <div className="text-sm text-slate-500 mt-2">Waiting for emergency requests from patients...</div>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
