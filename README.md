# 🎁 Amigo Secreto

Plataforma de amigo secreto: cadastro (e-mail/senha ou Google), grupos com link de convite,
sorteio, listas de desejos com links de lojas e marcação secreta de "já comprei".

## Stack

- **Next.js 16** (App Router, Server Actions, Cache Components) + **Tailwind CSS 4**
- **Better Auth**: e-mail/senha e Google OAuth
- **Drizzle ORM** + **libSQL** (SQLite local em `local.db`; Turso em produção)
- **cheerio** para ler metadados (JSON-LD / OpenGraph) das páginas de produto

## Rodando localmente

```bash
npm install
cp .env.example .env        # gere um BETTER_AUTH_SECRET: openssl rand -hex 32
npm run db:migrate          # cria as tabelas em local.db
npm run dev                 # http://localhost:3000
```

### Login com Google (opcional)

1. Crie credenciais OAuth em <https://console.cloud.google.com/apis/credentials>
2. URI de redirecionamento: `http://localhost:3000/api/auth/callback/google`
3. Preencha `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no `.env`. O botão aparece sozinho.

## Regras de negócio

| Regra | Onde é garantida |
| --- | --- |
| Só o organizador sorteia, desfaz o sorteio, remove pessoas ou exclui o grupo | `requireOwner` em `src/app/actions.ts` |
| Sorteio sem autossorteio, todos dão e recebem 1 presente, ciclo único | `src/lib/draw.ts` |
| Cada pessoa só recebe do servidor **quem ela tirou** | `getMyAssignment` em `src/lib/data.ts` |
| Listas só são visíveis para quem divide pelo menos um grupo com o dono | `sharesGroup` em `src/lib/data.ts` |
| **O dono da lista nunca vê as marcações de compra** (a consulta nem é feita) | `getWishlistForViewer` em `src/lib/data.ts` |
| O dono não pode marcar os próprios itens; só quem marcou pode desmarcar | `markPurchased` / `unmarkPurchased` |
| Depois do sorteio, o convite fecha para novas pessoas | `joinGroup` |

## Integração com as lojas

| Loja | API pública para compradores? | O que o app faz |
| --- | --- | --- |
| **Mercado Livre** | Sim (`api.mercadolibre.com/items`), mas pede token OAuth | Usa a API se `ML_ACCESS_TOKEN` estiver definido. Se não, lê a página; se ela pedir verificação, usa o nome que vem na URL. **Bookmarklet: nome, foto e preço ✅** |
| **Amazon** | Só a Creators API (substituiu a PA-API 5.0 em 2026), que exige conta de Associado aprovada | Lê a página: nome, foto e preço ✅ |
| **Magalu** | Não. Só existe a API de marketplace para vendedores | A página bloqueia robôs (403). Usa o nome que vem na URL. **Bookmarklet: nome, foto e preço ✅** |
| **KaBuM!** | Não. Só existe a API de vendedores (Mirakl) | Lê a página: nome, foto e preço ✅ |

Há três formas de adicionar um produto:

1. **Buscar presentes** (`/minha-lista/buscar`): pesquisa no Google Shopping Brasil via [SerpApi](https://serpapi.com)
   e mostra resultados de todas as lojas, com filtros de loja, faixa de preço (com atalhos para o orçamento dos
   seus grupos), ordenação, frete grátis e promoção. "Adicionar à lista" descobre o link direto da loja.
   Requer `SERPAPI_KEY` no `.env` (plano grátis: 250 buscas/mês). Cada busca nova gasta 1 da cota, e
   adicionar um item gasta mais 1 (para achar o link da loja). Buscas repetidas ficam em cache por 6 h, e há
   limite de 40 chamadas por pessoa por hora. Código em `src/lib/shopping-search.ts`.
2. **Colar o link** e clicar em **Buscar**. O servidor lê a página (funciona bem com Amazon e KaBuM!).
3. **Botão "🎁 Adicionar à lista"** (bookmarklet), instalado em *Minha lista* arrastando-o para a barra
   de favoritos. Clicado na página de um produto, ele lê nome, foto e preço **no navegador do usuário**
   (que as lojas não bloqueiam) e abre `/minha-lista/adicionar` com o formulário preenchido. Funciona com
   Mercado Livre, Magalu e a maioria das lojas que publicam dados de produto (JSON-LD/OpenGraph).
   Código em `src/lib/bookmarklet.ts`.

Nas opções 2 e 3, todos os campos podem ser editados antes de salvar.

> O bookmarklet guarda o endereço do app de onde foi instalado. Quem instalar em `localhost` precisa
> reinstalar depois do deploy, a partir do endereço de produção.

Por segurança, a busca pelo link só acessa os domínios dessas quatro lojas, inclusive em
redirecionamentos (proteção contra SSRF).

## Deploy (Vercel)

1. Crie um banco no [Turso](https://turso.tech) e defina `DATABASE_URL` (libsql://…) e `DATABASE_AUTH_TOKEN`
2. Defina `BETTER_AUTH_SECRET` e `BETTER_AUTH_URL` (a URL pública) e, se quiser, as variáveis do Google
3. Rode `npm run db:migrate` apontando para o banco de produção e faça o deploy

## Scripts

- `npm run dev`, `build`, `start`, `lint`, `typecheck`
- `npm run db:generate`: gera a migração após mudar `src/db/schema.ts`
- `npm run db:migrate`: aplica as migrações
- `npm run db:studio`: interface visual do banco
