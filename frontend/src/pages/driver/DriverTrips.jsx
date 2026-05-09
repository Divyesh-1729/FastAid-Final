import React from 'react';

export default function DriverTrips({ history }) {
  if (!history || history.length === 0) {
    return <div className="text-sm text-slate-500">No completed trips yet.</div>;
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold text-slate-800 mb-4">My Recent Trips</h2>
      <div className="grid gap-4 md:grid-cols-2">
        {history.map((trip) => (
          <div key={trip._id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <span className="font-semibold text-slate-900">{new Date(trip.timestamps?.completed || trip.timestamps?.requested).toLocaleDateString()}</span>
              <span className="text-xs px-2 py-1 bg-green-100 text-green-800 rounded-full font-medium">Completed</span>
            </div>
            
            <div className="space-y-2 text-sm text-slate-700">
              <div><span className="font-medium">Patient:</span> {trip.patientId?.name || 'Unknown'}</div>
              {trip.patientId?.phone && <div><span className="font-medium">Contact:</span> {trip.patientId.phone}</div>}
              <div><span className="font-medium">Emergency:</span> {trip.emergencyType}</div>
              
              <div className="mt-2 pt-2 border-t border-slate-100">
                <div className="font-medium mb-1">Trip Details</div>
                {trip.destination?.hospitalName && (
                  <div><span className="text-slate-500">To:</span> {trip.destination.hospitalName}</div>
                )}
                {trip.distanceKm > 0 && (
                  <div><span className="text-slate-500">Distance:</span> {trip.distanceKm} km</div>
                )}
              </div>
              
              {trip.billAmount > 0 && (
                <div className="mt-3 pt-3 border-t border-slate-200 flex justify-between items-center text-slate-900 font-semibold">
                  <span>Total Bill Generated:</span>
                  <span className="text-lg">₹{trip.billAmount.toFixed(2)}</span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
