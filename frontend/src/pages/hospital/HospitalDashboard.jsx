import { useEffect, useState } from 'react';
import { socket } from '../../socket/socket.js';
import { SOCKET_EVENTS } from '../../constants/socketEvents.js';
import IncomingAmbulanceCard from './IncomingAmbulanceCard.jsx';
import HospitalAnalytics from './HospitalAnalytics.jsx';

export default function HospitalDashboard() {
  const [tab, setTab] = useState('incoming');
  const [incoming, setIncoming] = useState([]);
  const [availableBeds, setAvailableBeds] = useState(null);

  useEffect(() => {
    import('../../lib/axios.js').then(({ default: api }) => {
      api.get('/hospitals/active-trips')
        .then(res => setIncoming(res.data.trips || []))
        .catch(err => console.error('Failed to load active trips', err));
      api.get('/hospitals/analytics')
        .then(res => setAvailableBeds(res.data.realTime?.availableBeds))
        .catch(err => console.error('Failed to load analytics', err));
    });

    const onIncoming = (payload) => setIncoming((prev) => {
      // Prevent duplicates
      if (prev.some(t => t._id === payload.tripId || t.tripId === payload.tripId)) return prev;
      return [payload, ...prev];
    });
    const onUpdate = (payload) => setIncoming((prev) => 
      prev.map(t => (t._id === payload.tripId || t.tripId === payload.tripId) ? { ...t, status: payload.status } : t)
    );
    
    socket.on(SOCKET_EVENTS.INCOMING_AMBULANCE, onIncoming);
    socket.on(SOCKET_EVENTS.TRIP_STATUS_UPDATE, onUpdate);
    return () => {
      socket.off(SOCKET_EVENTS.INCOMING_AMBULANCE, onIncoming);
      socket.off(SOCKET_EVENTS.TRIP_STATUS_UPDATE, onUpdate);
    };
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 p-4">
      <div className="mx-auto max-w-7xl rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex justify-between items-center text-lg font-semibold text-slate-900">
          <div>Hospital Command Center</div>
          {availableBeds !== null && (
            <div className="text-sm bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
              Available Beds: <span className="font-bold text-slate-900">{availableBeds}</span>
            </div>
          )}
        </div>
        <div className="mb-4 flex gap-2">
          {[
            ['incoming', `Incoming Ambulances (${incoming.filter(t => t.status !== 'completed' && t.status !== 'bed_ready').length})`],
            ['patient_info', 'Patient Information'],
            ['analytics', 'Analytics'],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`rounded-md px-3 py-2 text-sm ${tab === key ? 'bg-slate-900 text-white' : 'border border-slate-200'}`}
            >
              {label}
            </button>
          ))}
        </div>
        {tab === 'incoming' && (() => {
          const activeTrips = incoming.filter(t => t.status !== 'completed' && t.status !== 'bed_ready');
          const completedTrips = incoming.filter(t => t.status === 'completed' || t.status === 'bed_ready');

          return (
            <div className="space-y-6">
              <div>
                <h3 className="mb-3 font-semibold text-slate-700 text-sm uppercase tracking-wider">Active Incoming ({activeTrips.length})</h3>
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {activeTrips.length === 0 ? <div className="text-sm text-slate-500">No active incoming ambulances.</div> : activeTrips.map((item, idx) => (
                    <IncomingAmbulanceCard 
                      key={`${item._id || item.tripId || idx}`} 
                      item={item} 
                      onComplete={() => {
                        setAvailableBeds(prev => (prev > 0 ? prev - 1 : prev));
                        setIncoming(prev => prev.map(t => (t._id === item._id || t.tripId === item.tripId) ? { ...t, status: 'bed_ready' } : t));
                      }} 
                    />
                  ))}
                </div>
              </div>
              
              {completedTrips.length > 0 && (
                <div>
                  <h3 className="mb-3 font-semibold text-slate-700 text-sm uppercase tracking-wider">Recently Arrived ({completedTrips.length})</h3>
                  <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                    {completedTrips.map((item, idx) => (
                      <IncomingAmbulanceCard key={`${item._id || item.tripId || idx}`} item={item} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })()}
        {tab === 'patient_info' && (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {incoming.length === 0 ? <div className="text-sm text-slate-500">No patient data available.</div> : incoming.map((trip, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <div className="font-semibold text-slate-900">Patient Vitals & Profile</div>
                  <span className={`text-xs px-2 py-1 rounded-full ${trip.status === 'arrived_hospital' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                    {trip.status === 'arrived_hospital' ? 'Arrived' : 'En Route'}
                  </span>
                </div>
                <div className="space-y-2 text-sm text-slate-700">
                  <div><span className="font-medium">Name:</span> {trip.patientId?.name || trip.patientInfo?.name || 'Unknown'}</div>
                  <div><span className="font-medium">Phone:</span> {trip.patientId?.phone || trip.patientInfo?.phone || 'Unknown'}</div>
                  <div><span className="font-medium">Blood Group:</span> <span className="text-red-600 font-bold">{trip.patientId?.bloodGroup || trip.patientInfo?.bloodGroup || 'Unknown'}</span></div>
                  <div>
                    <span className="font-medium">Allergies: </span> 
                    {(trip.patientId?.allergies || trip.patientInfo?.allergies)?.length > 0 ? 
                      <span className="text-red-600">{(trip.patientId?.allergies || trip.patientInfo?.allergies).join(', ')}</span> : 
                      'None reported'}
                  </div>
                  <div className="mt-3 pt-3 border-t border-slate-100">
                    <span className="font-medium text-slate-900">Emergency Type:</span> <br/>
                    <span className="text-slate-600">{trip.emergencyType || 'General Emergency'}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        {tab === 'analytics' && <HospitalAnalytics />}
      </div>
    </div>
  );
}

