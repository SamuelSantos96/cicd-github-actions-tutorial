export type TaskStatus = 'todo' | 'done';

export interface Task {
  readonly id: string;
  readonly title: string;
  readonly status: TaskStatus;
  readonly createdAt: Date;
}

export class InvalidTaskError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidTaskError';
  }
}

export const TITLE_MAX_LENGTH = 120;

/**
 * Pure domain rule: validates and normalises a task title.
 * Kept free of I/O so it is trivial to unit test.
 */
export function normaliseTitle(rawTitle: unknown): string {
  if (typeof rawTitle !== 'string') {
    throw new InvalidTaskError('Title must be a string');
  }

  const title = rawTitle.trim().replace(/\s+/g, ' ');

  if (title.length === 0) {
    throw new InvalidTaskError('Title must not be empty');
  }

  if (title.length > TITLE_MAX_LENGTH) {
    throw new InvalidTaskError(`Title must be at most ${TITLE_MAX_LENGTH} characters`);
  }

  return title;
}

export function completeTask(task: Task): Task {
  return { ...task, status: 'done' };
}
