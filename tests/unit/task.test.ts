import {
  completeTask,
  InvalidTaskError,
  normaliseTitle,
  TITLE_MAX_LENGTH,
  type Task,
} from '../../src/domain/task';

describe('normaliseTitle', () => {
  it('trims and collapses whitespace', () => {
    expect(normaliseTitle('  Write   the   pipeline  ')).toBe('Write the pipeline');
  });

  it.each([
    ['an empty string', ''],
    ['only spaces', '    '],
  ])('rejects %s', (_label, input) => {
    expect(() => normaliseTitle(input)).toThrow(InvalidTaskError);
  });

  it('rejects non-string values', () => {
    expect(() => normaliseTitle(42)).toThrow('Title must be a string');
  });

  it('accepts a title at the maximum length', () => {
    const title = 'a'.repeat(TITLE_MAX_LENGTH);
    expect(normaliseTitle(title)).toBe(title);
  });

  it('rejects a title above the maximum length', () => {
    expect(() => normaliseTitle('a'.repeat(TITLE_MAX_LENGTH + 1))).toThrow(InvalidTaskError);
  });
});

describe('completeTask', () => {
  it('returns a new task marked as done without mutating the original', () => {
    const task: Task = {
      id: '1',
      title: 'Ship it',
      status: 'todo',
      createdAt: new Date('2026-01-01T00:00:00Z'),
    };

    const completed = completeTask(task);

    expect(completed.status).toBe('done');
    expect(task.status).toBe('todo');
  });
});
