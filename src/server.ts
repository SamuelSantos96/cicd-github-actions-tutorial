import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TaskService } from './application/task-service';
import { InMemoryTaskRepository } from './infrastructure/in-memory-task-repository';
import { createApp } from './infrastructure/http/app';

// The version comes from package.json, so `npm version patch` is all it takes
// for /health to report the new version after a deploy.
function readPackageVersion(): string {
  const packageJson = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf8'));
  return String(packageJson.version);
}

const port = Number(process.env.PORT ?? 3000);
const version = process.env.APP_VERSION ?? readPackageVersion();

const taskService = new TaskService({
  repository: new InMemoryTaskRepository(),
  generateId: randomUUID,
  now: () => new Date(),
});

createApp({ taskService, version }).listen(port, () => {
  console.log(`API v${version} listening on http://localhost:${port}`);
});
