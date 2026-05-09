const Trip = require('../models/Trip');
const User = require('../models/User');
const Message = require('../models/Message');
const { logger } = require('../utils/logger');
const EVENTS = require('../constants/socketEvents');

module.exports = (io, socket) => {
  socket.on(EVENTS.CFR_RESPONDING, async ({ tripId }) => {
    if (!socket.user) return;
    const trip = await Trip.findById(tripId);
    if (!trip) return;
    if (!trip.cfrIds.some((id) => id.toString() === socket.user.id)) {
      trip.cfrIds.push(socket.user.id);
      await trip.save();
    }
    socket.join(`trip:${tripId}`);
    io.to(`trip:${tripId}`).emit(EVENTS.TRIP_STATUS_UPDATE, {
      cfrResponding: true,
      cfrId: socket.user.id,
      timestamp: new Date().toISOString(),
    });
  });



  socket.on(EVENTS.SEND_MESSAGE, async ({ tripId, message }) => {
    if (!socket.user) return;
    if (!message || message.length > 500) {
      socket.emit(EVENTS.SOCKET_ERROR, { message: 'Invalid message', timestamp: new Date().toISOString() });
      return;
    }
    socket.join(`trip:${tripId}`);
    const sender = await User.findById(socket.user.id).select('name');
    const doc = await Message.create({
      tripId,
      senderId: socket.user.id,
      senderRole: socket.user.role,
      senderName: sender?.name || 'CFR Responder',
      message,
    });
    io.to(`trip:${tripId}`).emit(EVENTS.NEW_MESSAGE, {
      ...doc.toObject(),
      timestamp: new Date().toISOString(),
    });
  });

  socket.on(EVENTS.JOIN_TRIP_ROOM, ({ tripId }) => {
    if (!socket.user || !tripId) return;
    socket.join(`trip:${tripId}`);
    logger.info(`User ${socket.user.id} joined trip room ${tripId}`);
  });
};

