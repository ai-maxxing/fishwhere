'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ClipboardList, Ellipsis, Pause, Play, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AmbientWorld } from '@/lib/world-sound';
import { fishFreedMessage } from '@/lib/worlds';
import TodoList, { type Task } from './todo-list';
import WorldCompletion from './world-completion';
import WorldAmbience, { type WorldAmbienceControls } from './world-ambience';

export type WaterWorldProps = {
  tasks: Task[];
  mutateTasks: (data: Record<string, unknown>) => Promise<void>;
  brand: ReactNode;
  navigation: ReactNode;
  error: string;
  onExit: () => void;
};

export type WaterWorldMotion = {
  progress: number;
  paused: boolean;
  onFreed: (freed: boolean) => void;
};

type Props = WaterWorldProps & {
  name: string;
  theme: AmbientWorld;
  completionMessage?: string;
  renderScene: (motion: WaterWorldMotion) => ReactNode;
};

export default function WaterWorld({
  tasks, mutateTasks, brand, navigation, error, onExit, name, theme, completionMessage = fishFreedMessage, renderScene,
}: Props) {
  const completed = tasks.filter(task => task.done).length;
  const progress = tasks.length ? completed / tasks.length : 0;
  const [freed, setFreed] = useState(false);
  const [paused, setPaused] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const dialogId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const sound = useRef<WorldAmbienceControls>(null);
  const lastProgress = useRef(progress);

  useEffect(() => {
    if (progress < 1) setFreed(false);
    if (progress === 1 && lastProgress.current < 1) dialog.current?.close();
    lastProgress.current = progress;
  }, [progress]);

  return (
    <main className={`reactor-alley ${theme}`} aria-label={name}>
      {renderScene({progress, paused, onFreed: setFreed})}
      <header className="reactor-header">
        {brand}
        <div className="reactor-controls">
          <WorldAmbience key={theme} ref={sound} world={theme} completed={completed} progress={progress} freed={freed} />
          <details className="reactor-menu">
            <summary className="reactor-icon" aria-label="World options" title="World options">
              <Ellipsis size={20} aria-hidden="true" />
            </summary>
            <nav aria-label="World options">
              <Button type="button" className="outline" onClick={() => setPaused(value => !value)}>
                {paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}
                {paused ? 'Resume motion' : 'Pause motion'}
              </Button>
              {navigation}
            </nav>
          </details>
          <button className="reactor-icon reactor-task-trigger" type="button"
            aria-label={`Open to-do, ${completed} of ${tasks.length} complete`} aria-expanded={tasksOpen}
            aria-controls={dialogId} aria-haspopup="dialog" title="My to-do" onClick={() => {
              if (dialog.current?.open) return;
              sound.current?.activate();
              dialog.current?.showModal();
              setTasksOpen(true);
            }}>
            <ClipboardList size={21} aria-hidden="true" />
            <span className="reactor-badge" aria-hidden="true">{completed}/{tasks.length}</span>
          </button>
        </div>
      </header>
      {error && <p className="error reactor-error" role="alert">{error}</p>}
      <WorldCompletion message={progress === 1 && freed ? completionMessage : undefined} onExit={onExit} />
      <dialog ref={dialog} id={dialogId} className={`reactor-task-panel ${theme}-task-panel`} aria-labelledby="todo-heading"
        onClose={() => setTasksOpen(false)}
        onClick={event => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}>
        <div className="reactor-task-surface">
          <button className="reactor-icon reactor-task-close" type="button" aria-label="Close to-do" onClick={() => dialog.current?.close()}>
            <X size={19} aria-hidden="true" />
          </button>
          <div className="reactor-task-progress">
            <span aria-live="polite">{completed} of {tasks.length} complete</span>
            <progress aria-label="Escape progress" value={completed} max={tasks.length || 1} />
          </div>
          <TodoList tasks={tasks} mutate={mutateTasks} panel />
        </div>
      </dialog>
    </main>
  );
}
