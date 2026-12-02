# Futevôlei Stats: plano do projeto

App (PWA) para registrar partidas de futevôlei e acompanhar estatísticas individuais e confrontos dentro de grupos.

Última atualização: 2026-11-29

---

## 0. Onde paramos (handoff para a próxima sessão)

**Estado:** M0–M5 implementados e testados pela usuária (exceto os itens marcados como não testados). 34 testes passando. As 4 migrações foram aplicadas (ver `supabase/migrations/APLICADAS.md`). **Nada foi commitado ainda.**

**Login trocado para e-mail e senha (2026-12-01)**
- Saiu o link mágico. Agora são três telas: Entrar, Criar conta (com confirmação por e-mail) e Esqueci a senha (link por e-mail que abre `/nova-senha`).
- Telefone ficou de fora do login: SMS exige o Twilio, que é pago, e sem SMS o telefone não é verificado.
- Testes e build passando; **ainda não testado no navegador.**
- Usuária, no Supabase (Authentication):
  - Sign In / Providers → Email: "Confirm email" **ligado** (é o padrão). Ele protege o vínculo automático com convidado.
  - URL Configuration → Redirect URLs: `http://localhost:5173/**` (e depois `https://<vercel>/**`). Sem o `/**`, o link de nova senha pode cair na página inicial.
- A conta atual não tem senha: usar "Esqueci a senha" uma vez.
- O SMTP padrão do Supabase manda poucos e-mails por hora. Se o grupo inteiro se cadastrar no mesmo dia, pode travar; nesse caso, configurar um SMTP próprio (por exemplo, Resend).

**Próximo passo imediato: commit inicial local**
- Bloqueado: o git não tem autor configurado. A usuária vai informar nome e e-mail (sugestão: o e-mail *noreply* do GitHub, porque ele fica público em cada commit) ou configurar ela mesma.
- Configurar **só neste repositório**: `git config user.name "..."` e `git config user.email "..."` (nunca `--global` sem pedir).
- O sandbox bloqueia escrita em `.git`: rodar os comandos git fora do sandbox, com aprovação.
- Conferido em 2026-11-29: 59 arquivos sem rastreamento; `.env.local`, `dist/` e `node_modules/` ignorados; nenhuma chave encontrada nos arquivos a commitar.
- Antes de commitar: rodar de novo `git status` e a busca por segredos (`sb_publishable_`, `sb_secret_`, `eyJhbGci`).
- Mensagem: resumo do M0–M5; última linha `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

**Depois do commit (feito pela usuária, não pela IA)**
1. Criar um repositório **privado** no GitHub, `git remote add` e `git push`.
2. Vercel → Add New → Project → importar o repositório. O `vercel.json` já define o build (`npm run build`, saída `dist`) e o rewrite das rotas.
3. Na Vercel, em Environment Variables: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (mesmos valores do `.env.local`).
4. Supabase → Authentication → URL Configuration: Site URL = endereço da Vercel; Redirect URLs = endereço da Vercel e `http://localhost:5173`.
5. Abrir no celular, fazer login e instalar o PWA.

**Depois de publicado**
- Teste real com o grupo e lista de ajustes (M5).
- Testes pendentes com uma segunda conta: entrada por convite, convidado vinculado por e-mail, vínculo por telefone com aprovação do admin, ações de admin (remover/promover), RLS (quem está fora do grupo não vê nada), edição de partida por outro usuário (M2).
- Opcional: gerar os tipos do banco (M0); hoje estão escritos à mão em `src/lib/types.ts`.

**Lembretes para a IA**
- Respostas curtas, em bullets.
- Sem push, remote ou `gh`; a usuária faz.
- Servidor dev: `npm run dev -- --port 5173 --strictPort --host localhost`, fora do sandbox (o sandbox bloqueia porta local). O `preview_start` não acha o `launch.json`; abrir `http://localhost:5173` com navigate.

---

## 1. Decisões tomadas

| Tema | Decisão |
|---|---|
| Plataforma | PWA, instalável no celular |
| Grupos | Vários grupos independentes; cada jogador pode estar em mais de um |
| Estatísticas | Separadas por grupo (um total geral fica para depois) |
| Jogador vs. usuário | Jogador pode ter login ou ser **convidado** (sem conta) |
| Login | E-mail e senha, com confirmação do e-mail no cadastro (o link mágico saiu em 2026-12-01). Sem login por telefone. |
| Convidado | Buscado pelo e-mail ou telefone **exato**; o histórico passa para a conta quando ele se cadastrar |
| Quem registra | Qualquer membro do grupo |
| Quem corrige | Quem registrou a partida **ou** o admin do grupo |
| Entrada no grupo | O criador vira admin e convida pelo link |
| Formato | Set único até 18; quando houver 3 sets, **cada set é uma partida** |
| Validação do placar | Nenhuma regra de pontuação; só não pode empatar e os 4 jogadores têm que ser diferentes |
| Duplas | Mudam a cada jogo (não existe entidade "dupla") |
| Confronto | Jogador X vs. jogador Y em lados opostos, com qualquer parceiro |
| Ranking | Básico: vitórias, derrotas, % de vitórias, sequência de vitórias |
| Registro | O mínimo possível: 4 jogadores e placar. Data e hora entram sozinhas |

## 2. Ferramentas (pensando em manutenção fácil)

- **React + Vite + TypeScript**: populares, com muita documentação; o TypeScript pega erros antes de rodar.
- **vite-plugin-pwa**: torna o app instalável e com ícone.
- **Tailwind CSS**: estilo direto no componente, sem arquivos CSS espalhados.
- **Supabase**: banco Postgres, login por e-mail e senha e regras de acesso (RLS). Plano gratuito.
- **Vitest**: testes das funções de estatística.
- **Vercel ou Netlify**: hospedagem gratuita do front-end.

Regras de trabalho:
- Pedir confirmação antes de instalar qualquer pacote (mostrar a lista).
- Git **local**: sem push nem remoto.
- Chaves do Supabase ficam em `.env.local`, fora do git. A IA não lê esse arquivo; a usuária preenche.
- Estatísticas são **calculadas a partir das partidas** em funções TypeScript puras e testadas. Nada de contadores salvos à parte.

## 3. Modelo de dados

```
players
  id            uuid  PK
  name          text  (nome ou apelido, obrigatório)
  email         text  null, único, minúsculo
  phone         text  null, único, só dígitos com DDI (ex.: 5511999998888)
  user_id       uuid  null, único → auth.users   (null = convidado)
  created_at    timestamptz

groups
  id            uuid  PK
  name          text
  invite_code   text  único (usado no link de convite)
  created_by    uuid  → players
  created_at    timestamptz

group_members
  group_id      uuid  → groups
  player_id     uuid  → players
  role          text  'admin' | 'member'
  joined_at     timestamptz
  PK (group_id, player_id)

matches                       (cada linha = um set)
  id            uuid  PK
  group_id      uuid  → groups
  played_at     timestamptz  default now()
  created_by    uuid  → players
  a1, a2        uuid  → players   (lado A)
  b1, b2        uuid  → players   (lado B)
  score_a       int   >= 0
  score_b       int   >= 0
  series_id     uuid  null  (liga os sets do mesmo confronto, via "+ outro set")
  created_at, updated_at
  CHECK: a1, a2, b1, b2 todos diferentes
  CHECK: score_a <> score_b
```

**Regras de acesso (RLS):**
- Cada um só vê os grupos dos quais é membro, e as partidas e jogadores desses grupos.
- Qualquer membro cria partidas no grupo.
- Só quem registrou ou o admin edita ou exclui uma partida.
- A busca de convidado por e-mail ou telefone é feita por uma função (RPC) que recebe o valor **exato** e devolve só id e nome. Nunca lista contatos.

**Vínculo convidado → conta:**
- Por e-mail: automático no primeiro login, quando o e-mail confirmado é igual ao do convidado.
- Por telefone: o telefone não é verificado, então o vínculo **precisa da aprovação do admin** do grupo. Isso evita que alguém se aproprie do histórico de outra pessoa.

## 4. Definições das estatísticas (por grupo)

- **Jogos (J), Vitórias (V), Derrotas (D)**; **% de vitórias** = V / J.
- **Sequência atual:** vitórias seguidas, contando da partida mais recente para trás (ordem: `played_at`, depois `created_at`).
- **Maior sequência:** o maior número de vitórias seguidas já feito no grupo.
- **Últimos 5:** os resultados das 5 partidas mais recentes (V/D).
- **Confronto X vs. Y:** partidas em que X e Y estão em lados opostos. Mostra as vitórias de X, as vitórias de Y e a lista das partidas com os placares.
- **Fregueses / carrascos:** os adversários contra quem o jogador mais vence / mais perde (mínimo de 3 confrontos).
- **Ranking:** ordenado por % de vitórias, com mínimo de **5 jogos** (ajustável); desempate por número de vitórias. Quem ainda não tem o mínimo aparece numa lista separada.

---

## 5. Milestones e tarefas

Cada milestone termina com algo utilizável e com um **critério de "pronto"**.

### M0: Base do projeto
- [x] Criar o projeto React + Vite + TypeScript e iniciar o git local
- [x] Instalar e configurar Tailwind, vite-plugin-pwa e Vitest (pedir OK antes)
- [x] Usuária cria a conta e o projeto no Supabase e preenche `.env.local` (modelo em `env.example`)
- [x] Criar as migrações SQL das tabelas da seção 3 (versionadas em `supabase/migrations/`)
- [x] Criar as regras de acesso (RLS) e as constraints
- [x] Aplicar a migração inicial no projeto Supabase (SQL Editor) e conferir
- [x] Aplicar a migração `20261126000000_grants.sql` (libera as tabelas para usuários logados)
- [ ] Gerar os tipos TypeScript a partir do banco (depende do projeto Supabase criado)
- [x] Estrutura de pastas e roteamento: `pages/`, `components/`, `lib/`, `stats/`
- [x] Manifesto do PWA (nome, cores, ícone provisório)
- [x] Conferir as 4 vulnerabilidades "moderate" apontadas pelo `npm audit` *(ver M5)*
- [x] `CLAUDE.md` do projeto com as regras de trabalho e os comandos
- [x] Instalar Node.js 24 + npm (MacPorts: `nodejs24`, `npm11`), feito pela usuária

**Pronto quando:** o app roda localmente, abre no celular, pode ser instalado e conecta ao Supabase.

### M1: Login, grupos e jogadores
> Status (2026-11-26): migração aplicada; testado pela usuária: login, nome, criar grupo, compartilhar link. Itens sem [x] ainda não foram testados.

- [x] Login por e-mail (link mágico) e logout
- [ ] Trocar o link mágico por e-mail e senha (cadastro com confirmação e "Esqueci a senha") *(código pronto em 2026-12-01; falta testar no navegador)*
- [x] No primeiro login, criar o jogador vinculado *(vínculo com convidado pelo e-mail não testado)*
- [x] Tela "Meus grupos" e criação de grupo (o criador vira admin)
- [ ] Gerar o link de convite e a tela de entrada pelo link *(link gerado ok; entrada por outra pessoa não testada)*
- [ ] Adicionar convidado ao grupo: buscar por e-mail ou telefone exato (RPC) ou criar um novo jogador só com o nome
- [ ] Lista de jogadores do grupo
- [ ] Admin aprova o vínculo de convidado por telefone
- [ ] Admin pode remover membro (sem apagar as partidas dele)
- [ ] Testar o RLS: um usuário de fora do grupo não vê nada do grupo

**Pronto quando:** dá pra criar um grupo, convidar uma pessoa pelo link e adicionar um convidado.

### M2: Registro rápido de partidas
> Status (2026-11-26): testado pela usuária. Só falta confirmar a permissão de edição com outro usuário.

- [x] Tela de registro: escolher os 4 jogadores em dois lados (jogadores mais frequentes no topo) e digitar o placar
- [x] Validação na tela e no banco: 4 jogadores diferentes, sem empate
- [x] Salvar com `played_at` automático (editável só se quiser)
- [x] Botão "+ outro set": mesmas duplas já preenchidas, mesmo `series_id`
- [x] Lista de partidas do grupo, mais recentes primeiro, com filtro por jogador
- [x] Editar e excluir (só quem registrou ou o admin), com confirmação antes de excluir *(permissão de outro usuário não testada)*
- [x] Registro mais rápido: lembrar as duplas da última partida e oferecer "Repetir duplas"

**Pronto quando:** registrar um set leva menos de ~15 segundos e aparece na lista para todo o grupo.

### M3: Estatísticas individuais
> Status (2026-11-26): concluído. Testado pela usuária; números conferidos à mão (5 jogos, 3V 2D, 60%, sequência atual 0, maior 2).

- [x] Função pura `computePlayerStats(matches, playerId)` → J, V, D, %, sequência atual, maior sequência, últimos 5
- [x] Testes com Vitest cobrindo casos (sem jogos, só vitórias, sequência quebrada, empate de horário)
- [x] Página de perfil do jogador dentro do grupo
- [x] Atalho para o próprio perfil

**Pronto quando:** os números do perfil batem com uma conta feita à mão sobre dados de exemplo.

### M4: Confrontos
> Status (2026-11-26): concluído. Confronto, fregueses e carrascos conferidos pela usuária (ex.: Carvarino 5 x 1 Pedrinho nos dois perfis).

- [x] Função pura `computeHeadToHead(matches, x, y)` → vitórias de X, vitórias de Y e lista das partidas
- [x] Testes (X e Y como parceiros não contam; partidas sem um dos dois não contam)
- [x] Tela "Confronto": escolher X e Y e ver o placar do retrospecto, mais o histórico
- [x] No perfil: fregueses e carrascos (mínimo de 3 confrontos)
- [x] Atalho: tocar num adversário no perfil abre o confronto

**Pronto quando:** dá pra responder "quantas vezes X ganhou de Y neste grupo?" em 2 toques.

### M5: Ranking e publicação
> Status (2026-11-29): ranking testado pela usuária; migração de segurança aplicada; `vercel.json` criado. Falta o commit inicial, publicar na Vercel e testar com o grupo.

- [x] Função `computeRanking(matches)` com o mínimo de jogos e o desempate; testes
- [x] Tela de ranking do grupo, com destaque para a maior sequência atual
- [x] Ícone definitivo em PNG (192, 512, maskable, apple-touch) e manifesto atualizado
- [x] Revisão de segurança do RLS e das RPCs → migração `20261126020000_m5_hardening.sql` (aplicada)
- [x] `npm audit`: 4 avisos "moderate" só em ferramentas de build do PWA (workbox-build → glob/minimatch); não vão para o app publicado. A correção sugerida rebaixaria o vite-plugin-pwa (quebra), então ficou como está.
- [x] `vercel.json` (build, pasta `dist`, rewrite das rotas para `index.html`)
- [ ] Commit inicial local (falta configurar o autor do git; ver seção 0)
- [ ] Usuária: repositório privado no GitHub + push
- [ ] Usuária: importar na Vercel, com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`
- [ ] Usuária: Site URL e Redirect URLs do Supabase apontando para a Vercel
- [ ] Teste real com o grupo e lista de ajustes

**Como publicar (Vercel):** passo a passo na seção 0. Cada novo push no GitHub gera um deploy automático.

**Alternativa sem GitHub (Netlify Drop):** `npm run build` e arrastar a pasta `dist/` em app.netlify.com/drop (o `public/_redirects` já cuida das rotas). Ajustar as URLs no Supabase do mesmo jeito.

**Pronto quando:** o grupo usa o app publicado num jogo de verdade.

### Depois (backlog)
- Estatística geral somando todos os grupos
- Estatísticas de parceria (X + Y jogando juntos)
- Filtros por período (mês, ano)
- Exportar as partidas em CSV
- Validação opcional de placar (regra dos 18) por grupo
- Funcionar offline, sincronizando quando a conexão voltar
