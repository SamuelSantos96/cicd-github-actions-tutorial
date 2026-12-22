import type { Task } from './task';

/**
 * Port: the application layer depends on this interface,
 * not on a concrete database.
 */
export interface TaskRepository {
  save(task: Task): Promise<void>;
  findById(id: string): Promise<Task | undefined>;
  findAll(): Promise<Task[]>;
}
