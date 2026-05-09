import { useEffect, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line, Bar, Doughnut } from 'react-chartjs-2';
import api from '../../lib/axios.js';
import { socket } from '../../socket/socket.js';
import { SOCKET_EVENTS } from '../../constants/socketEvents.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

export default function HospitalAnalytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchAnalytics = async () => {
    try {
      const res = await api.get('/hospitals/analytics');
      if (res.data.success) {
        setData(res.data);
      }
    } catch (error) {
      console.error('Error fetching analytics:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
    
    // Listen for live updates
    const handleUpdate = () => fetchAnalytics();
    socket.on(SOCKET_EVENTS.TRIP_STATUS_UPDATE, handleUpdate);
    socket.on(SOCKET_EVENTS.INCOMING_AMBULANCE, handleUpdate);
    socket.on(SOCKET_EVENTS.AMBULANCE_BOOKED, handleUpdate);

    return () => {
      socket.off(SOCKET_EVENTS.TRIP_STATUS_UPDATE, handleUpdate);
      socket.off(SOCKET_EVENTS.INCOMING_AMBULANCE, handleUpdate);
      socket.off(SOCKET_EVENTS.AMBULANCE_BOOKED, handleUpdate);
    };
  }, []);

  if (loading) {
    return <div className="p-8 text-center text-slate-500">Loading analytics...</div>;
  }

  if (!data) {
    return <div className="p-8 text-center text-red-500">Failed to load analytics data.</div>;
  }

  const { realTime, historical } = data;

  // Process historical data for charts
  const hourLabels = Array.from({ length: 24 }, (_, i) => `${i}:00`);
  const hourData = new Array(24).fill(0);
  historical.byHour.forEach(h => { hourData[h._id] = h.count; });

  const dayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const dayData = new Array(7).fill(0);
  historical.byDayOfWeek.forEach(d => { 
    // MongoDB dayOfWeek is 1-7 (Sun-Sat)
    dayData[d._id - 1] = d.count; 
  });

  const typeLabels = historical.byEmergencyType.map(t => t._id || 'Unspecified');
  const typeData = historical.byEmergencyType.map(t => t.count);

  return (
    <div className="space-y-6">
      {/* Real-Time Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-sm font-medium text-slate-500">Ambulances En Route</div>
          <div className="mt-2 text-3xl font-bold text-amber-600">{realTime.enRoute}</div>
          <div className="mt-1 text-xs text-slate-400">Heading to your hospital</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-sm font-medium text-slate-500">On Premises</div>
          <div className="mt-2 text-3xl font-bold text-blue-600">{realTime.onPremises}</div>
          <div className="mt-1 text-xs text-slate-400">Currently handling handovers</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-sm font-medium text-slate-500">Pending Near You</div>
          <div className="mt-2 text-3xl font-bold text-red-600">{realTime.pendingNearby}</div>
          <div className="mt-1 text-xs text-slate-400">Within 15km radius</div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-sm font-medium text-slate-500">Beds vs Load Ratio</div>
          <div className="mt-2 text-3xl font-bold text-slate-800">{realTime.capacityRatio}</div>
          <div className="mt-1 text-xs text-slate-400">{realTime.availableBeds} beds available</div>
        </div>
      </div>

      {/* Historical Stats overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-slate-900 p-4 text-white shadow-sm">
          <div className="text-sm text-slate-300">Trips Today</div>
          <div className="mt-1 text-2xl font-bold">{historical.totals.today}</div>
        </div>
        <div className="rounded-xl bg-slate-800 p-4 text-white shadow-sm">
          <div className="text-sm text-slate-300">Trips This Week</div>
          <div className="mt-1 text-2xl font-bold">{historical.totals.thisWeek}</div>
        </div>
        <div className="rounded-xl bg-slate-700 p-4 text-white shadow-sm">
          <div className="text-sm text-slate-300">Trips This Month</div>
          <div className="mt-1 text-2xl font-bold">{historical.totals.thisMonth}</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold text-slate-800">Incoming Trips by Hour of Day</h3>
          <div className="h-64">
            <Bar 
              data={{
                labels: hourLabels,
                datasets: [{
                  label: 'Trips',
                  data: hourData,
                  backgroundColor: 'rgba(59, 130, 246, 0.5)',
                  borderColor: 'rgb(59, 130, 246)',
                  borderWidth: 1,
                  borderRadius: 4,
                }]
              }}
              options={{ maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="mb-4 text-sm font-semibold text-slate-800">Incoming Trips by Day of Week</h3>
          <div className="h-64">
            <Line 
              data={{
                labels: dayLabels,
                datasets: [{
                  label: 'Trips',
                  data: dayData,
                  borderColor: 'rgb(16, 185, 129)',
                  backgroundColor: 'rgba(16, 185, 129, 0.1)',
                  fill: true,
                  tension: 0.3,
                  pointBackgroundColor: 'rgb(16, 185, 129)',
                }]
              }}
              options={{ maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } } }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <h3 className="mb-4 text-sm font-semibold text-slate-800">Emergency Case Distribution</h3>
          <div className="mx-auto h-64 max-w-md">
            <Doughnut 
              data={{
                labels: typeLabels,
                datasets: [{
                  data: typeData,
                  backgroundColor: [
                    'rgba(239, 68, 68, 0.8)',
                    'rgba(59, 130, 246, 0.8)',
                    'rgba(16, 185, 129, 0.8)',
                    'rgba(245, 158, 11, 0.8)',
                    'rgba(139, 92, 246, 0.8)',
                  ],
                  borderWidth: 0,
                }]
              }}
              options={{ maintainAspectRatio: false, plugins: { legend: { position: 'right' } } }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
