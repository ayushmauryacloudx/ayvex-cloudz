import React from 'react';

export default function Skills() {
  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">Skill Tracker</h1>
        <p className="text-neutral-400 mt-2">Lightweight tracking of technical skills extracted from your journal.</p>
      </header>

      <div className="p-8 border border-neutral-900 border-dashed rounded-xl flex flex-col items-center justify-center text-neutral-500 space-y-4 h-64">
        <p>Your skills will appear here as you log journal entries.</p>
        <p className="text-sm text-neutral-600">The Copilot automatically extracts and aggregates skills you've practiced.</p>
      </div>
    </div>
  );
}
