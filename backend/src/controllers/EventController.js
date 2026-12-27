'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.EventController = void 0;
/**
 * HTTP controller for event management and listing endpoints.
 */
class EventController {
  eventService;
  constructor(eventService) {
    this.eventService = eventService;
  }
  create = async (req, res, next) => {
    try {
      const event = await this.eventService.createEvent(req.body, req.user.id);
      res.status(201).json({ event });
    } catch (err) {
      next(err);
    }
  };
  listUpcoming = async (req, res, next) => {
    try {
      const result = await this.eventService.listUpcomingEvents(req.query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
  search = async (req, res, next) => {
    try {
      const result = await this.eventService.searchEvents(req.query);
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };
  update = async (req, res, next) => {
    try {
      const event = await this.eventService.updateEvent(String(req.params.id), req.body);
      res.status(200).json({ event });
    } catch (err) {
      next(err);
    }
  };
  remove = async (req, res, next) => {
    try {
      await this.eventService.deleteEvent(String(req.params.id));
      res.status(200).json({ message: 'Event deleted successfully' });
    } catch (err) {
      next(err);
    }
  };
}
exports.EventController = EventController;
