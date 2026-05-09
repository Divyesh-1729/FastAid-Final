import { useState } from 'react';
import StatusBadge from '../../components/StatusBadge.jsx';
import api from '../../lib/axios.js';

const leftBorderByCriticality = {
  critical: 'border-l-4 border-l-red-600',
  high: 'border-l-4 border-l-amber-500',
  medium: 'border-l-4 border-l-blue-500',
  low: '',
};

const criticalityTextColor = {
  critical: 'text-red-600',
  high: 'text-amber-600',
  medium: 'text-blue-600',
  low: 'text-slate-600',
};

export default function IncomingAmbulanceCard({ item, onComplete }) {
  const [bedReady, setBedReady] = useState(item.status === 'completed' || item.status === 'bed_ready');
  const [loading, setLoading] = useState(false);
  const criticality = item.criticality || 'medium';
  const leftBorder = leftBorderByCriticality[criticality] ?? '';

  const handleMarkReady = async () => {
    if (bedReady || loading) return;
    setLoading(true);
    try {
      const tripId = item._id || item.tripId;
      await api.post(`/hospitals/trips/${tripId}/complete`);
      setBedReady(true);
      item.status = 'bed_ready'; // update local reference visually
      if (onComplete) onComplete();
    } catch (error) {
      console.error('Failed to mark bed ready', error);
    } finally {
      setLoading(false);
    }
  };

  const getBadgeStatus = () => {
    if (bedReady || item.status === 'completed' || item.status === 'bed_ready') return 'admitted';
    if (item.status === 'in_transit') return 'busy';
    return 'pending';
  };

  return (
    <div className={`rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${leftBorder}`}>
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold text-slate-900">
          {item.patientName || 'Incoming patient'}
        </div>
        <StatusBadge status={getBadgeStatus()} />
      </div>

      <div className="mt-2 space-y-1 text-sm text-slate-700">
        {item.bloodGroup && <div>Blood Group: {item.bloodGroup}</div>}
        {item.allergies?.length > 0 && <div>Allergies: {item.allergies.join(', ')}</div>}
        <div>Emergency: {item.emergencyType || 'General Emergency'}</div>
        <div>
          Criticality:{' '}
          <span className={`font-medium ${criticalityTextColor[criticality] ?? 'text-slate-600'}`}>
            {criticality}
          </span>
        </div>
        {item.driverName && <div>Driver: {item.driverName}</div>}
        <div>ETA: {item.eta ?? 10} min</div>
      </div>

      <button
        type="button"
        onClick={handleMarkReady}
        disabled={bedReady || loading}
        className={`mt-3 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
          bedReady
            ? 'border-green-200 bg-green-50 text-green-700 opacity-80 cursor-not-allowed'
            : loading 
            ? 'border-slate-200 text-slate-500 opacity-70 cursor-wait'
            : 'border-slate-200 text-slate-700 hover:bg-slate-50'
        }`}
      >
        {bedReady ? '✓ Bed Ready & Patient Admitted' : loading ? 'Processing...' : 'Mark Bed Ready'}
      </button>
    </div>
  );
}
