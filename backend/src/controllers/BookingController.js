'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.BookingController = void 0;
/**
 * HTTP controller for booking, seat addition, and cancellation endpoints.
 */
class BookingController {
  bookingService;
  constructor(bookingService) {
    this.bookingService = bookingService;
  }
  book = async (req, res, next) => {
    try {
      const idempotencyKey = req.header('idempotency-key');
      const booking = await this.bookingService.bookTickets(
        req.user.id,
        String(req.params.id),
        req.body.tickets,
        idempotencyKey,
      );
      res.status(201).json({ booking });
    } catch (err) {
      next(err);
    }
  };
  addSeats = async (req, res, next) => {
    try {
      const event = await this.bookingService.addSeats(String(req.params.id), req.body.seats);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };
  myBookings = async (req, res, next) => {
    try {
      const bookings = await this.bookingService.getMyBookings(req.user.id);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  };
  cancel = async (req, res, next) => {
    try {
      const booking = await this.bookingService.cancelBooking(req.user.id, String(req.params.id));
      res.status(200).json({ booking });
    } catch (err) {
      next(err);
    }
  };
}
exports.BookingController = BookingController;
