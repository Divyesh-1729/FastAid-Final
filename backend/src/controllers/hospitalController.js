const Hospital = require('../models/Hospital');
const asyncHandler = require('../middleware/asyncHandler');
const cacheService = require('../redis/cacheService');

const listHospitals = asyncHandler(async (req, res) => {
  const hospitals = await Hospital.find({});
  res.status(200).json({ success: true, hospitals });
});

const nearbyHospitals = asyncHandler(async (req, res) => {
  const { lng, lat, radius = 5 } = req.query;
  const key = `${lng}:${lat}:${radius}`;
  const cached = await cacheService.getCachedHospitals(key);
  if (cached) return res.status(200).json({ success: true, hospitals: cached, cache: true });

  const hospitals = await Hospital.find({
    location: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
        $maxDistance: Number(radius) * 1000,
      },
    },
  });
  await cacheService.cacheHospitals(key, hospitals);
  res.status(200).json({ success: true, hospitals, cache: false });
});

const getHospitalAnalytics = asyncHandler(async (req, res) => {
  const hospital = await Hospital.findOne({ adminId: req.user.id });
  if (!hospital) return res.status(403).json({ success: false, message: 'Not authorized as hospital admin' });

  const Trip = require('../models/Trip');

  // Real-Time Metrics
  const enRoute = await Trip.countDocuments({ hospitalId: hospital._id, status: 'in_transit' });
  const onPremises = await Trip.countDocuments({ hospitalId: hospital._id, status: { $in: ['arrived_hospital', 'bed_ready'] } });
  
  // Pending nearby (15km radius)
  let pendingNearby = 0;
  if (hospital.location && hospital.location.coordinates) {
    pendingNearby = await Trip.countDocuments({
      status: 'pending',
      pickupLocation: {
        $geoWithin: {
          $centerSphere: [hospital.location.coordinates, 15000 / 6378100] // radius in radians
        }
      }
    });
  }

  // Historical Analytics (completed trips)
  const baseMatch = { 
    hospitalId: hospital._id, 
    status: 'completed', 
    'timestamps.arrivedHospital': { $type: 'date' } 
  };

  const byHour = await Trip.aggregate([
    { $match: baseMatch },
    { $group: { _id: { $hour: "$timestamps.arrivedHospital" }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]);

  const byDayOfWeek = await Trip.aggregate([
    { $match: baseMatch },
    { $group: { _id: { $dayOfWeek: "$timestamps.arrivedHospital" }, count: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]);

  const byEmergencyType = await Trip.aggregate([
    { $match: baseMatch },
    { $group: { _id: "$emergencyType", count: { $sum: 1 } } }
  ]);

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const thisWeek = new Date(today);
  thisWeek.setDate(today.getDate() - 7);
  const thisMonth = new Date(today);
  thisMonth.setMonth(today.getMonth() - 1);

  const totalToday = await Trip.countDocuments({ ...baseMatch, "timestamps.arrivedHospital": { $gte: today } });
  const totalThisWeek = await Trip.countDocuments({ ...baseMatch, "timestamps.arrivedHospital": { $gte: thisWeek } });
  const totalThisMonth = await Trip.countDocuments({ ...baseMatch, "timestamps.arrivedHospital": { $gte: thisMonth } });

  res.status(200).json({
    success: true,
    realTime: {
      enRoute,
      onPremises,
      pendingNearby,
      availableBeds: hospital.availableBeds,
      capacityRatio: hospital.availableBeds > 0 ? ((enRoute + onPremises) / hospital.availableBeds).toFixed(2) : 0
    },
    historical: {
      byHour,
      byDayOfWeek,
      byEmergencyType,
      totals: { today: totalToday, thisWeek: totalThisWeek, thisMonth: totalThisMonth }
    }
  });
});

const getActiveTrips = asyncHandler(async (req, res) => {
  const hospital = await Hospital.findOne({ adminId: req.user.id });
  if (!hospital) return res.status(403).json({ success: false, message: 'Not authorized as hospital admin' });

  const Trip = require('../models/Trip');
  const activeTrips = await Trip.find({
    hospitalId: hospital._id,
    status: { $in: ['in_transit', 'arrived_hospital'] }
  }).populate('patientId', 'name phone bloodGroup allergies').populate('driverId', 'name phone').sort({ 'timestamps.requested': -1 });

  const completedTrips = await Trip.find({
    hospitalId: hospital._id,
    status: { $in: ['completed', 'bed_ready'] }
  }).populate('patientId', 'name phone bloodGroup allergies').populate('driverId', 'name phone').sort({ 'timestamps.requested': -1 }).limit(10);

  res.status(200).json({ success: true, trips: [...activeTrips, ...completedTrips] });
});

const completeTrip = asyncHandler(async (req, res) => {
  const hospital = await Hospital.findOne({ adminId: req.user.id });
  if (!hospital) return res.status(403).json({ success: false, message: 'Not authorized as hospital admin' });

  const Trip = require('../models/Trip');
  const trip = await Trip.findOne({ _id: req.params.tripId, hospitalId: hospital._id });
  if (!trip) return res.status(404).json({ success: false, message: 'Trip not found' });

  if (trip.status !== 'bed_ready' && trip.status !== 'completed') {
    trip.status = 'bed_ready';
    await trip.save();

    if (hospital.availableBeds > 0) {
      hospital.availableBeds -= 1;
      await hospital.save();
    }

    const EVENTS = require('../constants/socketEvents');
    req.app.get('io').to(`trip:${trip._id}`).emit(EVENTS.TRIP_STATUS_UPDATE, {
      tripId: trip._id,
      status: 'bed_ready'
    });
  }

  res.status(200).json({ success: true, trip });
});

module.exports = { listHospitals, nearbyHospitals, getHospitalAnalytics, getActiveTrips, completeTrip };

