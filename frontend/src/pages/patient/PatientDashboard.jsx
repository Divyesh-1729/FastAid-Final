import { useEffect, useState } from 'react';
import { socket } from '../../socket/socket.js';
import { SOCKET_EVENTS } from '../../constants/socketEvents.js';
import DashboardLayout from '../../layouts/DashboardLayout.jsx';
import OnlineIndicator from '../../components/OnlineIndicator.jsx';
import BookAmbulancePage from './BookAmbulancePage.jsx';
import ActiveTripPanel from './ActiveTripPanel.jsx';
import ChatPanel from './ChatPanel.jsx';
import PatientProfilePage from './PatientProfilePage.jsx';
import PatientTrips from './PatientTrips.jsx';
import { getPatientActiveTrip } from '../../services/tripService.js';
import { useAuthStore } from '../../store/authStore.js';
import { useLocation } from 'react-router-dom';

const navItems = [
  { label: 'Dashboard', to: '/patient' },
  { label: 'Book Ambulance', to: '/patient/book' },
  { label: 'My Trips', to: '/patient/trips' },
  { label: 'Profile', to: '/patient/profile' },
];

export default function PatientDashboard() {
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const [activeTrip, setActiveTrip] = useState(null);
  const isTripsPage = location.pathname === '/patient/trips';

  // Fetch active trip on mount
  useEffect(() => {
    getPatientActiveTrip()
      .then((res) => setActiveTrip(res.data.trip || null))
      .catch(() => setActiveTrip(null));
  }, []);

  // When ambulance is booked via socket, re-fetch the full trip from backend
  // so we have the complete MongoDB document (_id, coordinates, etc.)
  useEffect(() => {
    const onBooked = () => {
      getPatientActiveTrip()
        .then((res) => setActiveTrip(res.data.trip || null))
        .catch(() => {});
    };

    // When trip is cancelled, clear the active trip from UI
    const onStatusUpdate = (payload) => {
      if (payload?.status === 'cancelled' || payload?.status === 'completed') {
        setActiveTrip(null);
      } else if (payload?.status) {
        setActiveTrip((prev) => (prev ? { ...prev, ...payload } : prev));
      }
    };

    // When driver is assigned, update trip with driver info
    const onAssigned = (payload) => {
      setActiveTrip((prev) => (prev ? { ...prev, ...payload } : prev));
    };

    socket.on(SOCKET_EVENTS.AMBULANCE_BOOKED, onBooked);
    socket.on(SOCKET_EVENTS.TRIP_STATUS_UPDATE, onStatusUpdate);
    socket.on(SOCKET_EVENTS.TRIP_ASSIGNED, onAssigned);

    return () => {
      socket.off(SOCKET_EVENTS.AMBULANCE_BOOKED, onBooked);
      socket.off(SOCKET_EVENTS.TRIP_STATUS_UPDATE, onStatusUpdate);
      socket.off(SOCKET_EVENTS.TRIP_ASSIGNED, onAssigned);
    };
  }, []);

  return (
    <DashboardLayout title="Patient Operations" navItems={navItems}>
      <div className="mb-4 flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <div className="text-sm font-semibold text-slate-900">RapidAid</div>
          <div className="text-sm text-slate-600">{user?.name}</div>
        </div>
        <OnlineIndicator />
      </div>

      {isTripsPage ? (
        <div className="mt-4">
          <PatientTrips />
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <BookAmbulancePage activeTrip={activeTrip} />
            <PatientProfilePage />
          </div>

          {activeTrip && (
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              <ActiveTripPanel trip={activeTrip} />
              <ChatPanel tripId={activeTrip?._id} />
            </div>
          )}

          {!activeTrip && (
            <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
              <div className="text-sm text-slate-500">No active trip. Book an ambulance above to get started.</div>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
