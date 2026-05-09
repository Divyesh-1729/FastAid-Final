import CFRChatPanel from './CFRChatPanel.jsx';

export default function EmergencyResponseCard({ emergency, onRespond }) {
  const responded = Boolean(emergency.responded);
  return (
    <div
      className={`rounded-xl border bg-white p-4 shadow-sm ${
        emergency.isNew ? 'border-l-4 border-l-red-600 border-slate-200' : 'border-slate-200'
      }`}
    >
      <div className="text-sm font-semibold text-slate-900">{emergency.emergencyType || 'Emergency'}</div>
      <div className="mt-1 text-sm text-slate-600">
        Distance: {emergency.distanceKm || '--'} km | {emergency.timeAgo || 'Just now'}
      </div>
      
      {(emergency.patientId || emergency.patientInfo) && (
        <div className="mt-3 rounded-md bg-slate-50 p-3 border border-slate-100 text-sm text-slate-700">
          <div className="font-semibold text-slate-800 mb-1">Patient Details</div>
          <div>Name: {emergency.patientId?.name || emergency.patientInfo?.name}</div>
          <div>Phone: {emergency.patientId?.phone || emergency.patientInfo?.phone || 'N/A'}</div>
          <div>Blood Group: {emergency.patientId?.bloodGroup || emergency.patientInfo?.bloodGroup || 'Unknown'}</div>
          {(emergency.patientId?.allergies || emergency.patientInfo?.allergies)?.length > 0 && (
            <div className="text-red-600">Allergies: {(emergency.patientId?.allergies || emergency.patientInfo?.allergies).join(', ')}</div>
          )}
        </div>
      )}

      {!responded ? (
        <button onClick={onRespond} className="mt-3 rounded-md bg-red-600 px-3 py-2 text-sm text-white">
          Respond Now
        </button>
      ) : (
        <>
          <div className="mt-4">
            <CFRChatPanel tripId={emergency._id || emergency.tripId} />
          </div>
        </>
      )}
    </div>
  );
}

