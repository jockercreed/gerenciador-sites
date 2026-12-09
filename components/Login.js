'use client';
import { useState } from 'react';
import { supabaseNavegador } from '../lib/supabase-navegador.js';
import { LogoMarca } from './Icones.js';

export default function Login() {
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function entrar(e) {
    e.preventDefault();
    setErro(''); setEnviando(true);
    const { error } = await supabaseNavegador().auth.signInWithPassword({ email: email.trim(), password: senha });
    setEnviando(false);
    if (error) setErro('E-mail ou senha incorretos.');
  }

  return (
    <main className="entrar">
      <section className="entrar-marca">
        <LogoMarca tamanho={44} />
        <h1>Gerenciador de sites</h1>
        <p>Edite, visualize e publique todos os seus sites em um só lugar, sem mexer em código.</p>
        <ul>
          <li>Prévia ao vivo, em computador, tablet e celular</li>
          <li>Duplique um site pronto para criar outro em minutos</li>
          <li>Publique quando quiser</li>
        </ul>
      </section>
      <section className="entrar-form">
        <form onSubmit={entrar}>
          <h2>Entrar</h2>
          <label>E-mail<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" /></label>
          <label>Senha<input type="password" value={senha} onChange={(e) => setSenha(e.target.value)} required autoComplete="current-password" /></label>
          {erro ? <p className="erro" role="alert">{erro}</p> : null}
          <button type="submit" className="btn principal grande" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
        </form>
      </section>
    </main>
  );
}
