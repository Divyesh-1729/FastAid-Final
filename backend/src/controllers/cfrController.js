const Trip = require('../models/Trip');
const asyncHandler = require('../middleware/asyncHandler');

const nearbyEmergencies = asyncHandler(async (req, res) => {
  const { lng, lat } = req.query;
  const trips = await Trip.find({
    status: { $in: ['pending', 'driver_assigned', 'driver_arrived', 'in_transit'] },
    pickupLocation: {
      $nearSphere: {
        $geometry: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
        $maxDistance: 5000,
      },
    },
  }).sort({ 'timestamps.requested': -1 }).populate('patientId', 'name phone bloodGroup allergies');

  const formattedTrips = trips.map(trip => {
    const tripObj = trip.toObject();
    return {
      ...tripObj,
      responded: tripObj.cfrIds?.some(id => id.toString() === req.user.id) || false
    };
  });

  res.status(200).json({ success: true, trips: formattedTrips });
});

module.exports = { nearbyEmergencies };

