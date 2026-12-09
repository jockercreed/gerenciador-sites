// Atualiza a tabela "templates" do banco com os schemas que estão na pasta templates/.
// Rode depois de mudar um schema.json:
//   node --env-file=.env.local scripts/sincronizar-templates.mjs
// Para só conferir o que seria enviado:  ... --simular
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const simular = process.argv.includes('--simular');
const core = JSON.parse(fs.readFileSync(path.join(RAIZ, 'schemas', 'core.schema.json'), 'utf8'));

const linhas = fs.readdirSync(path.join(RAIZ, 'templates'), { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => {
    const dir = path.join(RAIZ, 'templates', e.name);
    const manifesto = JSON.parse(fs.readFileSync(path.join(dir, 'template.json'), 'utf8'));
    const template = JSON.parse(fs.readFileSync(path.join(dir, 'schema.json'), 'utf8'));
    return { id: manifesto.id, nome: manifesto.nome, versao: manifesto.versao, schema: { core, template } };
  });

for (const l of linhas) console.log(`${l.id}  v${l.versao}  (${l.schema.core.campos.length} campos do núcleo + ${l.schema.template.campos.length} do template)`);
if (simular) { console.log('Simulação: nada foi enviado.'); process.exit(0); }

const { createClient } = await import('@supabase/supabase-js');
const url = process.env.NEXT_PUBLIC_SUPABASE_URL, chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !chave) { console.error('Faltam NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY (use --env-file=.env.local).'); process.exit(1); }
const sb = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
const { error } = await sb.from('templates').upsert(linhas);
if (error) { console.error('Erro:', error.message); process.exit(1); }
console.log('Templates atualizados no banco.');
