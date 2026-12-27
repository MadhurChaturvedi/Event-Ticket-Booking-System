'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.toBookingDto = toBookingDto;
const eventMapper_1 = require('./eventMapper');
const moneyMapper_1 = require('./moneyMapper');
/**
 * Maps internal BookingWithEventEntity to API BookingDto with decimal prices, ISO dates, and canCancel flag.
 */
function toBookingDto(entity, now = new Date()) {
  const canCancel =
    entity.status === 'confirmed' && entity.event.dateTime.getTime() > now.getTime();
  return {
    id: entity.id,
    userId: entity.userId,
    eventId: entity.eventId,
    tickets: entity.tickets,
    unitPrice: (0, moneyMapper_1.toMajorUnits)(entity.unitPriceMinor),
    totalPrice: (0, moneyMapper_1.toMajorUnits)(entity.totalPriceMinor),
    bookedAt: entity.bookedAt.toISOString(),
    status: entity.status,
    cancelledAt: entity.cancelledAt ? entity.cancelledAt.toISOString() : null,
    canCancel,
    event: (0, eventMapper_1.toEventDto)(entity.event),
  };
}
