'use client';

import { useEffect, useRef, useState } from 'react';
import { CircuitBoard, Ellipsis, Pause, Play, Radio, Volume2, VolumeX, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { fishFreedMessage } from '@/lib/worlds';
import TodoList from './todo-list';
import type { WaterWorldProps } from './water-world';
import WorldCompletion from './world-completion';
import ReactorWater, { reactorBackdrop } from './reactor-water';
import { createReactorSound, type ReactorSound } from '@/lib/reactor-sound';

export default function ReactorAlley({ tasks, mutateTasks, brand, navigation, error, onExit }: WaterWorldProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const sound = useRef<ReactorSound | null>(null);
  const [muted, setMuted] = useState(false);
  const [tasksOpen, setTasksOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const completed = tasks.filter(task => task.done).length;
  const progress = tasks.length ? completed / tasks.length : 0;
  const [inspection, setInspection] = useState(0);
  const [liberated, setLiberated] = useState(progress === 1);
  const previousProgress = useRef(progress);

  useEffect(() => {
    if (progress < 1) setLiberated(false);
    if (progress === 1 && previousProgress.current < 1) dialog.current?.close();
    previousProgress.current = progress;
  }, [progress]);

  useEffect(() => () => {
    sound.current?.close();
    sound.current = null;
  }, []);

  function unlockSound() {
    if (muted || typeof AudioContext === 'undefined') return;
    try {
      sound.current ??= createReactorSound();
      sound.current.unlock();
    } catch {
      // The scene can still play on browsers that block audio.
    }
  }

  function openTasks() {
    unlockSound();
    if (!dialog.current?.open) {
      dialog.current?.showModal();
      setTasksOpen(true);
    }
  }

  return (
    <main className="reactor-alley" aria-label="Cyberpunk City">
      <div className="reactor-stage" aria-hidden="true" onPointerDown={unlockSound}>
        <img className="reactor-background" src={reactorBackdrop} alt="" width="1672" height="941" fetchPriority="high" />
        <ReactorWater progress={progress} paused={paused} inspection={inspection} onLiberated={setLiberated} sound={sound} />
      </div>
      <header className="reactor-header">
        {brand}
        <div className="reactor-controls">
          <details className="reactor-menu">
            <summary className="reactor-icon" aria-label="World options" title="World options"><Ellipsis size={20} aria-hidden="true" /></summary>
            <nav aria-label="World options">
              <Button type="button" className="outline" onClick={() => setPaused(value => !value)}>
                {paused ? <Play size={16} /> : <Pause size={16} />} {paused ? 'Resume motion' : 'Pause motion'}
              </Button>
              <Button type="button" className="outline" onClick={event => {
                unlockSound();
                setInspection(value => value + 1);
                event.currentTarget.closest('details')?.removeAttribute('open');
              }}><Radio size={16} aria-hidden="true" /> Pulse reactor</Button>
              <Button type="button" className="outline" onClick={() => {
                sound.current?.mute(!muted);
                setMuted(!muted);
              }}>
                {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
                {muted ? 'Unmute thunder' : 'Mute thunder'}
              </Button>
              {navigation}
            </nav>
          </details>
          <button className="reactor-icon reactor-task-trigger" type="button" aria-label={`Open to-do, ${completed} of ${tasks.length} complete`}
            aria-expanded={tasksOpen} aria-controls="reactor-task-panel" aria-haspopup="dialog" title="My to-do" onClick={openTasks}>
            <CircuitBoard size={22} aria-hidden="true" />
            <span className="reactor-badge" aria-hidden="true">{completed}/{tasks.length}</span>
          </button>
        </div>
      </header>
      {error && <p className="error reactor-error" role="alert">{error}</p>}
      <WorldCompletion message={progress === 1 && liberated ? fishFreedMessage : undefined} onExit={onExit} />
      <dialog ref={dialog} id="reactor-task-panel" className="reactor-task-panel" aria-labelledby="todo-heading"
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
