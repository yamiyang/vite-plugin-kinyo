/* @motmot */
import { Canvas } from 'motmot-react';
import { createWorker } from 'virtual:motmot-worker';
const value: string = 'Canvas ready';
window.sample = (
  <section>
    <Canvas worker={createWorker}>
      <div style={{ display: 'flex', gap: 10 }}>
        <span>{value}</span>
        <button type="button">Press</button>
      </div>
    </Canvas>
  </section>
);
