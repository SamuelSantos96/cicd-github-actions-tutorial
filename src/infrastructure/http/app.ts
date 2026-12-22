import express, { type NextFunction, type Request, type Response } from 'express';
import { InvalidTaskError } from '../../domain/task';
import { TaskNotFoundError, type TaskService } from '../../application/task-service';

export interface AppOptions {
  taskService: TaskService;
  version: string;
}

export function createApp({ taskService, version }: AppOptions): express.Express {
  const app = express();
  app.use(express.json());

  // Used by the CD pipeline as a post-deploy smoke test.
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', version });
  });

  app.get('/tasks', async (_req, res) => {
    res.json(await taskService.list());
  });

  app.post('/tasks', async (req, res) => {
    const task = await taskService.create(req.body?.title);
    res.status(201).json(task);
  });

  app.patch('/tasks/:id/complete', async (req, res) => {
    res.json(await taskService.complete(req.params.id));
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof InvalidTaskError) {
      res.status(400).json({ error: err.message });
      return;
    }
    if (err instanceof TaskNotFoundError) {
      res.status(404).json({ error: err.message });
      return;
    }
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
