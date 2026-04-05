import { useState } from 'react';
import { useRockola } from '../hooks/useRockola';
import { ENCODER_MAX } from '../types';

export default function LoadModePage() {
  const { status, toggleLoadMode, loadAdvance, emergencyStop, connectionState } = useRockola();
  const [targetInput, setTargetInput] = useState('');

  const isConnected = connectionState === 'connected';
  const isLoading = status?.loading ?? false;

  const handleAdvance = () => {
    const num = Number(targetInput);
    if (!isNaN(num) && num >= 0 && num <= ENCODER_MAX) {
      loadAdvance(num);
      setTargetInput('');
    }
  };

  return (
    <div className="flex flex-col items-center px-4 pt-6 gap-6">
      <header className="text-center">
        <h1 className="font-display text-2xl font-bold text-jukebox-neon-blue text-glow">
          Modo Carga
        </h1>
        <p className="text-text-muted text-sm mt-0.5">
          Mover el magazine a una posicion especifica
        </p>
      </header>

      <section className="w-full max-w-sm bg-surface-panel rounded-[var(--radius-jukebox)] p-6 border border-jukebox-neon-blue/20">
        <div className="text-center mb-6">
          <span className="text-xs text-text-muted block mb-1">Posicion encoder</span>
          <span className="text-5xl font-mono font-bold text-status-loading">
            {status ? String(status.encoder).padStart(2, '0') : '--'}
          </span>
        </div>

        <div className="text-center mb-6">
          <span className={`inline-block px-3 py-1 rounded-[var(--radius-pill)] text-xs font-medium ${
            isLoading
              ? 'bg-status-loading/20 text-status-loading border border-status-loading/30'
              : 'bg-surface-elevated text-text-muted border border-jukebox-gold-dark/20'
          }`}>
            {isLoading ? 'MODO CARGA ACTIVO' : 'MODO NORMAL'}
          </span>
        </div>

        <div className="space-y-3">
          <div>
            <label className="text-xs text-text-muted block mb-1">
              Posicion objetivo (00-99)
            </label>
            <input
              type="number"
              min={0}
              max={ENCODER_MAX}
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdvance()}
              placeholder="00"
              disabled={!isLoading}
              className="w-full bg-surface-card border border-jukebox-gold-dark/20 rounded-[var(--radius-button)] px-4 py-3 text-center text-2xl font-mono text-text-primary focus:outline-none focus:border-status-loading/50 focus:ring-1 focus:ring-status-loading/30 disabled:opacity-40"
            />
          </div>

          <button
            onClick={handleAdvance}
            disabled={!isLoading || !targetInput}
            className="w-full bg-status-loading/90 text-surface-dark font-semibold py-3 rounded-[var(--radius-button)] active:scale-95 transition-transform disabled:opacity-40 disabled:active:scale-100"
          >
            Avanzar
          </button>
        </div>
      </section>

      <section className="w-full max-w-sm flex gap-3">
        <button
          onClick={toggleLoadMode}
          disabled={!isConnected}
          className="flex-1 bg-surface-card border border-jukebox-gold-dark/20 text-text-secondary font-medium py-3 rounded-[var(--radius-button)] active:scale-95 transition-transform hover:text-text-primary hover:border-jukebox-gold/30 disabled:opacity-40 disabled:active:scale-100"
        >
          {isLoading ? 'Salir de carga' : 'Entrar modo carga'}
        </button>
        <button
          onClick={emergencyStop}
          disabled={!isConnected}
          className="px-4 bg-jukebox-cherry rounded-[var(--radius-button)] text-text-primary font-semibold active:scale-95 transition-transform glow-cherry disabled:opacity-40 disabled:active:scale-100"
        >
          STOP
        </button>
      </section>

      <div className="w-full max-w-sm bg-surface-card rounded-[var(--radius-button)] p-3 border border-jukebox-gold-dark/10">
        <p className="text-xs text-text-muted leading-relaxed">
          El modo carga permite mover el magazine sin reproducir. Ingresa una posicion
          (00-99) y el magazine girara hasta esa posicion y frenara automaticamente.
          Presiona "Salir de carga" cuando termines.
        </p>
      </div>
    </div>
  );
}
