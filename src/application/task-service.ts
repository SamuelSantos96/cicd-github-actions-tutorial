import { completeTask, normaliseTitle, type Task } from '../domain/task';
import type { TaskRepository } from '../domain/task-repository';

export class TaskNotFoundError extends Error {
  constructor(id: string) {
    super(`Task ${id} not found`);
    this.name = 'TaskNotFoundError';
  }
}

export interface TaskServiceDeps {
  repository: TaskRepository;
  generateId: () => string;
  now: () => Date;
}

export class TaskService {
  constructor(private readonly deps: TaskServiceDeps) {}

  async create(rawTitle: unknown): Promise<Task> {
    const task: Task = {
      id: this.deps.generateId(),
      title: normaliseTitle(rawTitle),
      status: 'todo',
      createdAt: this.deps.now(),
    };

    await this.deps.repository.save(task);
    return task;
  }

  async list(): Promise<Task[]> {
    return this.deps.repository.findAll();
  }

  async complete(id: string): Promise<Task> {
    const task = await this.deps.repository.findById(id);
    if (!task) {
      throw new TaskNotFoundError(id);
    }

    const completed = completeTask(task);
    await this.deps.repository.save(completed);
    return completed;
  }
}
