const Trip = require('../models/Trip');
const Report = require('../models/Report');
const asyncHandler = require('../middleware/asyncHandler');
const { AuthorizationError, NotFoundError } = require('../errors');

const getPatientActiveTrip = asyncHandler(async (req, res) => {
  const trip = await Trip.findOne({
    patientId: req.user.id,
    status: { $nin: ['completed', 'cancelled'] },
  })
    .populate('driverId', 'name phone')
    .populate('hospitalId', 'name location');
  res.status(200).json({ success: true, trip });
});

const getPatientTripHistory = asyncHandler(async (req, res) => {
  const trips = await Trip.find({ patientId: req.user.id })
    .populate('driverId', 'name phone email licenseNumber vehicleNumber')
    .sort({ 'timestamps.requested': -1 });
  res.status(200).json({ success: true, trips });
});

const getTripById = asyncHandler(async (req, res) => {
  const trip = await Trip.findById(req.params.tripId)
    .populate('driverId', 'name phone')
    .populate('hospitalId');
  if (!trip) throw new NotFoundError('Trip not found');
  if (trip.patientId.toString() !== req.user.id && trip.driverId?.toString() !== req.user.id) {
    throw new AuthorizationError();
  }
  res.status(200).json({ success: true, trip });
});

const getDriverActiveTrip = asyncHandler(async (req, res) => {
  const trip = await Trip.findOne({
    driverId: req.user.id,
    status: { $in: ['driver_assigned', 'driver_arrived', 'in_transit', 'arrived_hospital', 'bed_ready'] },
  }).populate('patientId', 'name phone bloodGroup allergies');
  res.status(200).json({ success: true, trip });
});

const getDriverHistory = asyncHandler(async (req, res) => {
  const trips = await Trip.find({ driverId: req.user.id, status: 'completed' }).sort({
    'timestamps.completed': -1,
  });
  res.status(200).json({ success: true, trips });
});

const submitTripReport = asyncHandler(async (req, res) => {
  const trip = await Trip.findById(req.params.tripId);
  if (!trip) throw new NotFoundError('Trip not found');
  if (!trip.driverId || trip.driverId.toString() !== req.user.id) throw new AuthorizationError();
  const report = await Report.create({
    tripId: trip._id,
    driverId: req.user.id,
    patientId: trip.patientId,
    patientCondition: req.body.patientCondition,
    criticality: req.body.criticality,
    emergencyNotes: req.body.emergencyNotes,
    observations: req.body.observations,
  });
  res.status(201).json({ success: true, report });
});

function getDistanceFromLatLonInKm(lat1, lon1, lat2, lon2) {
  const R = 6371; // Radius of the earth in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const completeDriverTrip = asyncHandler(async (req, res) => {
  const trip = await Trip.findById(req.params.tripId);
  if (!trip) throw new NotFoundError('Trip not found');
  if (trip.driverId?.toString() !== req.user.id) throw new AuthorizationError();

  let distanceKm = 10; // Default fallback
  if (trip.pickupLocation?.coordinates && trip.destination?.coordinates) {
    const [pLng, pLat] = trip.pickupLocation.coordinates;
    const [dLng, dLat] = trip.destination.coordinates;
    distanceKm = getDistanceFromLatLonInKm(pLat, pLng, dLat, dLng);
    if (distanceKm < 1) distanceKm = 1;
  } else {
    distanceKm = Math.floor(Math.random() * 20) + 5;
  }
  distanceKm = parseFloat(distanceKm.toFixed(2));
  const billAmount = distanceKm * 15;

  trip.distanceKm = distanceKm;
  trip.billAmount = billAmount;
  trip.status = 'completed';
  trip.timestamps.completed = new Date();
  await trip.save();

  const cacheService = require('../redis/cacheService');
  await cacheService.setDriverStatus(req.user.id, 'online');
  await cacheService.clearActiveTrip(trip.patientId.toString());

  const EVENTS = require('../constants/socketEvents');
  req.app.get('io').to(`trip:${trip._id}`).emit(EVENTS.TRIP_STATUS_UPDATE, {
    tripId: trip._id,
    status: 'completed',
    billAmount
  });

  res.status(200).json({ success: true, trip });
});

module.exports = {
  getPatientActiveTrip,
  getPatientTripHistory,
  getTripById,
  getDriverActiveTrip,
  getDriverHistory,
  submitTripReport,
  completeDriverTrip,
};

