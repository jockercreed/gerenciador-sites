'use client';
import { useEffect } from 'react';

export default function Toast({ aviso, onFechar }) {
  useEffect(() => {
    if (!aviso) return undefined;
    const t = setTimeout(onFechar, aviso.tipo === 'erro' ? 9000 : 5000);
    return () => clearTimeout(t);
  }, [aviso, onFechar]);
  if (!aviso) return null;
  return (
    <div className={`toast ${aviso.tipo}`} role="status">
      <span>{aviso.texto}</span>
      <button type="button" onClick={onFechar} aria-label="Fechar aviso">×</button>
    </div>
  );
}
