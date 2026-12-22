import type { Task } from '../domain/task';
import type { TaskRepository } from '../domain/task-repository';

/**
 * Adapter: a simple in-memory implementation of the repository port.
 * Swap it for PostgreSQL or MongoDB without touching the domain.
 */
export class InMemoryTaskRepository implements TaskRepository {
  private readonly tasks = new Map<string, Task>();

  async save(task: Task): Promise<void> {
    this.tasks.set(task.id, task);
  }

  async findById(id: string): Promise<Task | undefined> {
    return this.tasks.get(id);
  }

  async findAll(): Promise<Task[]> {
    return [...this.tasks.values()].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }
}
