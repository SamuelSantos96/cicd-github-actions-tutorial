import request from 'supertest';
import { TaskService } from '../../src/application/task-service';
import { InMemoryTaskRepository } from '../../src/infrastructure/in-memory-task-repository';
import { createApp } from '../../src/infrastructure/http/app';

function buildApp() {
  let counter = 0;
  const taskService = new TaskService({
    repository: new InMemoryTaskRepository(),
    generateId: () => `task-${++counter}`,
    now: () => new Date(),
  });
  return createApp({ taskService, version: 'test' });
}

describe('HTTP API', () => {
  it('GET /health returns ok and the version', async () => {
    const res = await request(buildApp()).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', version: 'test' });
  });

  it('POST /tasks creates a task', async () => {
    const res = await request(buildApp()).post('/tasks').send({ title: 'Write workflow' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 'task-1', title: 'Write workflow', status: 'todo' });
  });

  it('POST /tasks returns 400 for an invalid title', async () => {
    const res = await request(buildApp()).post('/tasks').send({ title: '   ' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Title must not be empty');
  });

  it('GET /tasks lists created tasks', async () => {
    const app = buildApp();
    await request(app).post('/tasks').send({ title: 'One' });
    await request(app).post('/tasks').send({ title: 'Two' });

    const res = await request(app).get('/tasks');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(2);
  });

  it('PATCH /tasks/:id/complete marks a task as done', async () => {
    const app = buildApp();
    await request(app).post('/tasks').send({ title: 'Deploy' });

    const res = await request(app).patch('/tasks/task-1/complete');

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('done');
  });

  it('PATCH /tasks/:id/complete returns 404 for an unknown task', async () => {
    const res = await request(buildApp()).patch('/tasks/nope/complete');

    expect(res.status).toBe(404);
  });
});
