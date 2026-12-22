import { randomUUID } from 'node:crypto';
import { TaskService } from './application/task-service';
import { InMemoryTaskRepository } from './infrastructure/in-memory-task-repository';
import { createApp } from './infrastructure/http/app';

const port = Number(process.env.PORT ?? 3000);
const version = process.env.APP_VERSION ?? 'dev';

const taskService = new TaskService({
  repository: new InMemoryTaskRepository(),
  generateId: randomUUID,
  now: () => new Date(),
});

createApp({ taskService, version }).listen(port, () => {
  console.log(`API v${version} listening on http://localhost:${port}`);
});
