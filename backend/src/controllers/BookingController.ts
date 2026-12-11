import { NextFunction, Request, Response } from 'express';
import { BookingService } from '../services/BookingService';

/**
 * HTTP controller for booking, seat addition, and cancellation endpoints.
 */
export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  public book = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const idempotencyKey = req.header('idempotency-key');
      const booking = await this.bookingService.bookTickets(
        req.user!.id,
        String(req.params.id),
        req.body.tickets,
        idempotencyKey,
      );
      res.status(201).json({ booking });
    } catch (err) {
      next(err);
    }
  };

  public addSeats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.bookingService.addSeats(String(req.params.id), req.body.seats);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  public myBookings = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const bookings = await this.bookingService.getMyBookings(req.user!.id);
      res.status(200).json({ bookings });
    } catch (err) {
      next(err);
    }
  };

  public cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const booking = await this.bookingService.cancelBooking(req.user!.id, String(req.params.id));
      res.status(200).json({ booking });
    } catch (err) {
      next(err);
    }
  };
}
