import React, { useEffect, useState } from 'react';
import { getPatientTripHistory } from '../../services/tripService.js';

export default function PatientTrips() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getPatientTripHistory()
      .then((res) => {
        setHistory(res.data.trips || []);
      })
      .catch((err) => console.error('Failed to load trips', err))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-sm text-slate-500">Loading trips...</div>;

  if (history.length === 0) {
    return <div className="text-sm text-slate-500">No completed trips found.</div>;
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-slate-800 mb-4">My Trips & Bills</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {history.map((trip) => (
          <div key={trip._id} className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden flex flex-col">
            <div className="bg-slate-50 border-b border-slate-100 p-4 flex justify-between items-center">
              <span className="font-semibold text-slate-900">{new Date(trip.timestamps?.requested || new Date()).toLocaleDateString()}</span>
              <span className={`text-xs px-2 py-1 rounded-full font-medium ${trip.status === 'completed' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>
                {trip.status.replace('_', ' ').toUpperCase()}
              </span>
            </div>
            
            <div className="p-4 flex-grow space-y-3">
              <div>
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Ambulance Details</div>
                {trip.driverId ? (
                  <div className="text-sm text-slate-700">
                    <div><span className="font-medium">Driver:</span> {trip.driverId.name}</div>
                    {trip.driverId.phone && <div><span className="font-medium">Contact:</span> {trip.driverId.phone}</div>}
                    {trip.driverId.vehicleNumber && <div><span className="font-medium">Vehicle:</span> {trip.driverId.vehicleNumber}</div>}
                  </div>
                ) : (
                  <div className="text-sm text-slate-500 italic">No driver assigned</div>
                )}
              </div>

              <div>
                <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1">Trip Details</div>
                <div className="text-sm text-slate-700">
                  <div><span className="font-medium">Emergency:</span> {trip.emergencyType}</div>
                  {trip.destination?.hospitalName && (
                    <div><span className="font-medium">Destination:</span> {trip.destination.hospitalName}</div>
                  )}
                  {trip.distanceKm > 0 && (
                    <div><span className="font-medium">Distance:</span> {trip.distanceKm} km</div>
                  )}
                </div>
              </div>
            </div>

            {trip.status === 'completed' && trip.billAmount > 0 && (
              <div className="bg-slate-900 text-white p-4 flex justify-between items-center">
                <div className="text-sm text-slate-300">Total Bill</div>
                <div className="text-lg font-bold">₹{trip.billAmount.toFixed(2)}</div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
