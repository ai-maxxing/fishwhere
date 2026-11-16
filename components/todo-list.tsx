'use client';

import { useRef, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export type Task = { id: string; title: string; done: number };

type Props = {
  tasks: Task[];
  previousTasks?: Task[];
  username?: string;
  onContinue?: () => void;
  panel?: boolean;
  mutate: (data: Record<string, unknown>) => Promise<void>;
};

export default function TodoList({ tasks, previousTasks = [], username, onContinue, mutate, panel = false }: Props) {
  const [title, setTitle] = useState('');
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const taskInput = useRef<HTMLInputElement>(null);
  const completed = tasks.filter(task => task.done).length;

  async function save(data: Record<string, unknown>, afterSave?: () => void) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError('');
    try {
      await mutate(data);
      afterSave?.();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your change. Try again.');
    } finally {
      setPending(false);
      inFlight.current = false;
    }
  }

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (title.trim()) void save({ action: 'addTask', title }, () => setTitle(''));
  }

  function edit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (editing?.title.trim()) {
      void save({ action: 'editTask', id: editing.id, title: editing.title }, () => setEditing(null));
    }
  }

  function move(index: number, offset: number) {
    const ids = tasks.map(task => task.id);
    const target = index + offset;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    void save({ action: 'reorderTasks', ids });
  }

  return (
    <section className={panel ? "todo todo-panel" : "workspace glass todo"} aria-labelledby="todo-heading" aria-busy={pending}>
      {panel ? <h2 id="todo-heading">My to-do</h2> : (
        <>
          <h1 id="todo-heading">Make your to-do.</h1>
          <p className="description">Welcome, <strong>{username}</strong>. What would you like to get done?</p>
          {tasks.length > 0 && <button className="text-button todo-new-list" type="button" disabled={pending}
            title="Move this list to Previous tasks and start a fresh one"
            onClick={() => void save({action: 'archiveTasks', ids: tasks.map(task => task.id)}, () => {
              setEditing(null);
              requestAnimationFrame(() => taskInput.current?.focus());
            })}>
            <Plus size={16} aria-hidden="true" /> Start a new list
          </button>}
        </>
      )}

      <form className="task-form todo-form" onSubmit={add}>
        <label className="sr-only" htmlFor="task">New task</label>
        <input
          ref={taskInput} id="task" name="title" placeholder={panel ? "New task" : "e.g. Revise one chapter"} maxLength={120}
          value={title} onChange={event => setTitle(event.target.value)} required
          autoComplete="off" disabled={pending}
        />
        <Button className="primary" disabled={pending || !title.trim()} type="submit">
          <Plus size={18} aria-hidden="true" /> Add task
        </Button>
      </form>

      {error && <p className="error todo-error" role="alert">{error}</p>}
      {tasks.length > 0 ? (
        <>
          {!panel && <div className="todo-progress">
            <span aria-live="polite">{completed} of {tasks.length} complete</span>
            <progress aria-label="Task completion" max={tasks.length} value={completed} />
          </div>}
          <ul className="todo-list" aria-label="Your tasks">
            {tasks.map((task, index) => (
              <li key={task.id} className="todo-row">
                {deleting === task.id ? (
                  <div className="todo-edit todo-delete">
                    <span>Delete “{task.title}”?</span>
                    <Button className="outline" type="button" autoFocus disabled={pending} onClick={() => setDeleting(null)}>Cancel</Button>
                    <Button className="outline" type="button" disabled={pending}
                      onClick={() => void save({ action: 'deleteTask', id: task.id }, () => setDeleting(null))}>Delete task</Button>
                  </div>
                ) : editing?.id === task.id ? (
                  <form className="todo-edit" onSubmit={edit}>
                    <label className="sr-only" htmlFor="edit-task">Edit task</label>
                    <input
                      id="edit-task" autoFocus required maxLength={120} value={editing.title}
                      disabled={pending} onChange={event => setEditing({ ...editing, title: event.target.value })}
                      onKeyDown={event => {
                        if (event.key === 'Escape' && !pending) setEditing(null);
                      }}
                    />
                    <Button className="primary" type="submit" disabled={pending || !editing.title.trim()}>Save</Button>
                    <Button className="outline" type="button" disabled={pending} onClick={() => setEditing(null)}>Cancel</Button>
                  </form>
                ) : (
                  <>
                    <label className="todo-check">
                      <input
                        type="checkbox" checked={Boolean(task.done)} disabled={pending}
                        onChange={event => void save({ action: 'completeTask', id: task.id, done: event.target.checked })}
                      />
                      <span>{task.title}</span>
                    </label>
                    <div className="todo-actions">
                      <button type="button" aria-label={`Move up: ${task.title}`} title="Move up" disabled={pending || index === 0} onClick={() => move(index, -1)}><ArrowUp size={16} /></button>
                      <button type="button" aria-label={`Move down: ${task.title}`} title="Move down" disabled={pending || index === tasks.length - 1} onClick={() => move(index, 1)}><ArrowDown size={16} /></button>
                      <button type="button" aria-label={`Edit: ${task.title}`} title="Edit" disabled={pending} onClick={() => { setDeleting(null); setEditing(task); }}><Pencil size={16} /></button>
                      <button type="button" aria-label={`Delete: ${task.title}`} title="Delete" disabled={pending} onClick={() => { setEditing(null); setDeleting(task.id); }}><Trash2 size={16} /></button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
          {onContinue && <div className="todo-next">
            <Button className="primary" type="button" disabled={pending} onClick={onContinue}>
              Continue <ArrowRight size={18} aria-hidden="true" />
            </Button>
          </div>}
        </>
      ) : (
        <p className="todo-empty">Add your first task to get started.</p>
      )}
      {!panel && previousTasks.length > 0 && (
        <details className="todo-history">
          <summary>Previous tasks ({previousTasks.length})</summary>
          <ul className="todo-list" aria-label="Previous tasks">
            {previousTasks.map(task => (
              <li className="todo-row todo-history-row" key={task.id}>
                <span>{task.title}<small>{task.done ? 'Completed' : 'Incomplete'}</small></span>
                <Button className="outline" type="button" disabled={pending} aria-label={`Restore ${task.title}`}
                  onClick={() => void save({action: 'restoreTask', id: task.id})}>
                  <RotateCcw size={15} aria-hidden="true" /> Restore
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
