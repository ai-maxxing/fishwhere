'use client';

import { ArrowRight, Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { worlds, worldImage, type World } from '@/lib/worlds';
import type { Task } from './todo-list';

export function WorldGallery({ printable, selected, busy, onChoose }: {
  printable: boolean;
  selected?: string | null;
  busy: boolean;
  onChoose: (world: World) => void;
}) {
  return (
    <section className="world-gallery" aria-labelledby="world-heading">
      <h1 id="world-heading">{printable ? 'Printable templates' : 'Choose your world.'}</h1>
      <p>{printable ? 'Pick a design to print your to-do list.' : 'Pick where your fish’s journey begins.'}</p>
      <ul className="world-grid">
        {worlds.map(world => (
          <li key={world.id}>
            <button className="world-card" type="button" disabled={busy} onClick={() => onChoose(world)}>
              <img src={worldImage(world)} alt="" width="470" height="375" />
              <span className="world-card-copy">
                <span className="world-card-name">
                  {world.name}
                  {printable ? <Printer size={17} aria-hidden="true" /> : <ArrowRight size={17} aria-hidden="true" />}
                </span>
                <span className="world-card-description">
                  {selected === world.id && !printable ? 'Your current world' : world.description}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function PrintableTemplate({ world, tasks }: { world: World; tasks: Task[] }) {
  const lines = Math.max(8 - tasks.length, 3);
  return (
    <section className="print-preview" aria-labelledby="print-heading">
      <div className="print-controls">
        <Button className="primary" type="button" onClick={() => window.print()}>
          <Printer size={18} aria-hidden="true" /> Print template
        </Button>
      </div>
      <article className="print-sheet" style={{ borderTopColor: world.color }}>
        <img src={worldImage(world)} alt="" width="470" height="375" />
        <div className="print-sheet-copy">
          <p className="print-world" style={{ color: world.color }}>{world.name}</p>
          <h1 id="print-heading">My to-do list</h1>
          <ul aria-label="Tasks to print">
            {tasks.map(task => (
              <li key={task.id}>
                <span className="print-box" aria-label={task.done ? 'Complete' : 'Incomplete'}>{task.done ? '✓' : ''}</span>
                <span>{task.title}</span>
              </li>
            ))}
            {Array.from({ length: lines }, (_, index) => (
              <li key={index} aria-hidden="true"><span className="print-box" /><span /></li>
            ))}
          </ul>
        </div>
      </article>
    </section>
  );
}
