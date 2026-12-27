'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.toEventDto = toEventDto;
const moneyMapper_1 = require('./moneyMapper');
/**
 * Maps internal EventEntity (minor units + Date objects) to API EventDto (decimal price + ISO-8601).
 */
function toEventDto(entity) {
  return {
    id: entity.id,
    eventCode: entity.eventCode,
    name: entity.name,
    venue: entity.venue,
    category: entity.category,
    dateTime: entity.dateTime.toISOString(),
    ticketPrice: (0, moneyMapper_1.toMajorUnits)(entity.ticketPriceMinor),
    totalSeats: entity.totalSeats,
    seatsAvailable: entity.seatsAvailable,
    createdBy: entity.createdBy,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
