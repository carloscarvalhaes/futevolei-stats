# Futevôlei Stats

PWA para registrar partidas de futevôlei e ver estatísticas individuais e confrontos dentro de grupos.
O plano completo (decisões, modelo de dados, milestones) está em `PLANO.md`. Leia antes de começar uma tarefa e marque os checkboxes ao concluir.

## Stack
- React + Vite + TypeScript, Tailwind CSS, vite-plugin-pwa
- Supabase (Postgres, login por e-mail e senha com confirmação de e-mail, RLS)
- Vitest para testes

## Regras de trabalho
- Conversar em português; código, nomes de arquivos e commits podem ficar em inglês.
- **Pedir OK antes de instalar qualquer pacote** (mostrar nome e motivo).
- Git só local: sem push, remote ou `gh`. Commit só quando a usuária pedir.
- **Nunca ler nem editar `.env`/`.env.local`.** A usuária preenche as chaves; o modelo é `env.example` (sem ponto, porque arquivos `.env.*` são bloqueados para a IA).
- No front-end, só a chave pública (anon/publishable) do Supabase. A `service_role` nunca entra no projeto.
- Mudança no banco = nova migração em `supabase/migrations/` (nunca editar migração já aplicada). A usuária roda no SQL Editor; depois registrar em `supabase/migrations/APLICADAS.md`.
- Tabela `players`: o app só pode ler `id, name, user_id, needs_name, created_at` (e-mail/telefone ficam escondidos). Sempre listar as colunas; `select('*')` dá erro.
- Criar jogador/grupo, convite e vínculos passam por funções RPC (ver migração do M1), nunca por insert direto.
- Acesso ao Supabase fica em `src/lib/api.ts`; as telas não montam consultas.
- Estatísticas são calculadas a partir das partidas por **funções puras** em `src/stats/`, cada uma com testes.
- Registrar partida deve ser rápido: não adicionar campos obrigatórios sem combinar.
- Dizer o que foi testado e o que não foi.

## Ambiente
- Node 24 e npm vêm do MacPorts, em `/opt/local/bin`. Se `npm` não for encontrado, use `export PATH=/opt/local/bin:$PATH`.
- O sandbox bloqueia `registry.npmjs.org`, abrir portas locais e criar `.git`: esses comandos rodam fora do sandbox, com aprovação.

## Comandos
- `npm run dev`: servidor local
- `npm run build`: checagem de tipos + build de produção
- `npm test`: testes (Vitest)

## Estrutura
```
src/
  pages/        telas (uma por rota)
  components/   componentes reutilizáveis
  lib/          cliente Supabase e acesso a dados
  stats/        funções puras de estatística + testes
supabase/
  migrations/   SQL versionado do banco
```
