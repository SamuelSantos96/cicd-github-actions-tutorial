import { TaskNotFoundError, TaskService } from '../../src/application/task-service';
import { InMemoryTaskRepository } from '../../src/infrastructure/in-memory-task-repository';

function buildService() {
  let counter = 0;
  const repository = new InMemoryTaskRepository();
  const service = new TaskService({
    repository,
    generateId: () => `task-${++counter}`,
    now: () => new Date(`2026-01-01T00:00:0${counter}Z`),
  });
  return { service, repository };
}

describe('TaskService', () => {
  it('creates a task with a normalised title and todo status', async () => {
    const { service, repository } = buildService();

    const task = await service.create('  Set up CI  ');

    expect(task).toMatchObject({ id: 'task-1', title: 'Set up CI', status: 'todo' });
    expect(await repository.findById('task-1')).toEqual(task);
  });

  it('lists tasks in creation order', async () => {
    const { service } = buildService();
    await service.create('First');
    await service.create('Second');

    const titles = (await service.list()).map((t) => t.title);

    expect(titles).toEqual(['First', 'Second']);
  });

  it('completes an existing task', async () => {
    const { service } = buildService();
    const task = await service.create('Add tests');

    const completed = await service.complete(task.id);

    expect(completed.status).toBe('done');
  });

  it('throws TaskNotFoundError for an unknown id', async () => {
    const { service } = buildService();

    await expect(service.complete('missing')).rejects.toBeInstanceOf(TaskNotFoundError);
  });
});
