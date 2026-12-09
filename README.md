# App da Leticia 💛

App para compartilhar sugestões de cursos e conversar. São só 2 pessoas:
**Gabriel** (administrador) e **Leticia** (usuária).

É um app web instalável no celular (PWA) feito com React + Vite, usando o
**Supabase** para login, banco de dados e chat em tempo real.

## O que tem

| Tela | O que faz |
| --- | --- |
| **Primeiro acesso** | Cada pessoa recebe um link único. Abriu, criou a conta, o link para de funcionar. |
| **Humor ao abrir** | Toda vez que o app abre, pergunta como a pessoa está (Animada, Cansada, Estressada, Confusa) e troca as cores. |
| **Home** | Atalhos para Cursos, Currículo, Agenda e Chat, mensagens não lidas, notificações e Definições. |
| **Cursos** | 5 categorias (Idiomas, Rápidos, Aprendizagem, Técnicos, Preparatórios). Cada curso tem nome, link, tempo e se tem certificado. Adicionar, editar e apagar. |
| **Currículo** | Dois modelos (LinkedIn e padrão empresas brasileiras). Gera PDF, baixa no aparelho ou envia pelo WhatsApp (menu de compartilhar do celular). Histórico com os currículos criados. |
| **Agenda** | Calendário do mês com feriados nacionais, provas, estudos e compromissos. Dá para mostrar um evento para a outra pessoa. |
| **Planner** | Lista de tarefas de estudo com prazo e barra de progresso. |
| **Chat** | Conversa em tempo real entre os dois, com "visto" (✓✓). As mensagens são apagadas sozinhas depois de 48h. |
| **Notificações** | Só dentro do app: nova mensagem, novo curso sugerido, nova data compartilhada na agenda. Dá para desligar. |
| **Definições** | Trocar e-mail, senha e apelido, ver o avatar, apagar a conta, ligar/desligar notificações e escolher o tema. |

## Avatares

Os avatares já estão em `public/avatars/` (recortados do retrato chibi):

- `public/avatars/gabriel.png`
- `public/avatars/leticia.png`

Para trocar, substitua os arquivos mantendo os nomes. Se a imagem faltar, o app mostra a inicial do apelido.

## Como colocar no ar

### 1. Criar o projeto no Supabase

1. Crie um projeto grátis em https://supabase.com.
2. Em **SQL Editor**, cole e rode o conteúdo de
   `supabase/migrations/20261209000000_app_leticia.sql`.
   (Ou, com a CLI: `npx supabase link` e depois `npx supabase db push`.)
3. Em **Authentication > Sign In / Providers > Email**, desligue **Confirm email**
   para a pessoa entrar direto depois de criar a conta. (Se deixar ligado, ela
   precisa clicar no e-mail de confirmação antes do primeiro login.)
4. Em **Authentication > URL Configuration**, coloque o endereço do site
   (o da Vercel, passo 3) em **Site URL**.

### 2. Gerar os 2 links de primeiro acesso

No **SQL Editor** do Supabase, rode:

```sql
select private.create_invite('admin', 'Gabriel', '/avatars/gabriel.png') as gabriel;
select private.create_invite('user',  'Leticia', '/avatars/leticia.png') as leticia;
```

Cada comando devolve um código. Os links ficam assim:

```
https://SEU-SITE.vercel.app/convite/CODIGO-DO-GABRIEL
https://SEU-SITE.vercel.app/convite/CODIGO-DA-LETICIA
```

O banco só aceita cadastro com um código válido, e cada código vale uma vez.
Só o hash do código fica guardado.

### 3. Publicar o site (Vercel)

1. Em https://vercel.com, importe este repositório.
2. Em **Environment Variables**, adicione (valores em **Project Settings > API Keys** do Supabase):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY` (a chave *publishable*, **nunca** a secret/service_role)
3. Deploy. O `vercel.json` já cuida das rotas.

### 4. Instalar no celular

- **Android (Chrome):** menu ⋮ > *Instalar app*.
- **iPhone (Safari):** compartilhar > *Adicionar à Tela de Início*.

## Rodar no computador

```bash
npm install
cp .env.example .env.local   # e preencha
npm run dev
```

Com Docker, dá para subir um Supabase local com `npx supabase start`
(ele já aplica a migração). Depois gere convites com o SQL acima em
`psql postgresql://postgres:postgres@127.0.0.1:54322/postgres`.

## Segurança (resumo)

- Todas as tabelas têm RLS. Currículos, planner e eventos não compartilhados são visíveis só para o dono.
- Cursos e chat são visíveis só para os 2 membros.
- Ninguém consegue trocar o próprio papel (admin/user).
- Mensagens com mais de 48h são apagadas por um job do `pg_cron` a cada 15 minutos.
