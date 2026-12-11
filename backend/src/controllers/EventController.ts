import { NextFunction, Request, Response } from 'express';
import { ListEventsQuery, SearchEventsQuery } from '../schemas/eventSchemas';
import { EventService } from '../services/EventService';

/**
 * HTTP controller for event management and listing endpoints.
 */
export class EventController {
  constructor(private readonly eventService: EventService) {}

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.createEvent(req.body, req.user!.id);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  };

  public listUpcoming = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.eventService.listUpcomingEvents(
        req.query as unknown as ListEventsQuery,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.eventService.searchEvents(
        req.query as unknown as SearchEventsQuery,
      );
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  public update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await this.eventService.updateEvent(String(req.params.id), req.body);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };

  public remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.eventService.deleteEvent(String(req.params.id));
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (err) {
      next(err);
    }
  };
}
