# Deploy: colocando o Comanda Digital no ar

Ordem: **banco → backend → frontend → CORS**. Cada etapa precisa da URL ou credencial da anterior.
Todos os serviços abaixo têm plano gratuito sem cartão (confira, pois as condições mudam).

## 1. Repositório no GitHub

```bash
cd comanda-digital
git init
git add .
git commit -m "Comanda Digital: backend, frontend, banco e docs"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/comanda-digital.git
git push -u origin main
```

O GitHub não aceita a senha da conta no `git push`: use um Personal Access Token (https://github.com/settings/tokens, escopo `repo`) quando ele pedir senha.

**Entrega individual:** perto do dia 09/12, cada integrante faz um fork para o próprio GitHub e envia o próprio link.

## 2. Banco MySQL na Aiven

1. https://aiven.io → crie a conta → **Create service** → **MySQL** → plano **Free**.
2. Aguarde o status **Running** e anote, no card *Connection information*: **Host**, **Port**, **User** (`avnadmin`), **Password** e **Database** (`defaultdb`).
3. Pode usar o `defaultdb` mesmo: o Flyway cria as tabelas dentro dele.

## 3. Backend no Render (como Docker)

O Render **não tem runtime Java nativo**. Por isso o projeto tem um `backend/Dockerfile`, e o serviço precisa ser criado como **Docker**.

1. https://render.com → **New +** → **Web Service** → conecte o GitHub e escolha o repositório.
2. Preencha:
   - **Name:** `comanda-digital-api`
   - **Language / Runtime:** `Docker`
   - **Branch:** `main`
   - **Root Directory:** `backend`
   - **Dockerfile Path:** `./Dockerfile` (relativo ao Root Directory)
   - **Instance Type:** Free
3. Em **Environment Variables**, adicione:

| Key | Value |
|---|---|
| `SPRING_DATASOURCE_URL` | `jdbc:mysql://HOST:PORTA/defaultdb?useSSL=true&requireSSL=true` |
| `SPRING_DATASOURCE_USERNAME` | `avnadmin` |
| `SPRING_DATASOURCE_PASSWORD` | senha da Aiven |
| `JWT_SECRET` | texto aleatório com 40+ caracteres |
| `JWT_EXPIRATION_MS` | `28800000` |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:4200` (atualizamos no passo 5) |
| `PORT` | `8080` |

4. **Create Web Service.** O primeiro build leva de 5 a 10 minutos (o Docker baixa o Maven e todas as dependências).
5. Nos **Logs**, procure `Successfully applied 2 migrations` e depois `Started ComandaDigitalApplication`.
6. Anote a URL (ex.: `https://comanda-digital-api.onrender.com`) e teste `/swagger-ui.html`.

## 4. Frontend na Vercel

1. Edite `frontend/src/environments/environment.prod.ts` com a URL real do backend (mantenha o `/api` no final):
   ```ts
   export const environment = {
     production: true,
     apiUrl: 'https://comanda-digital-api.onrender.com/api',
   };
   ```
   Faça commit e push.
2. https://vercel.com → **Add New → Project** → importe o repositório.
3. Configure:
   - **Root Directory:** `frontend`
   - **Framework Preset:** Angular
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist/frontend/browser`
4. **Deploy** e anote a URL (ex.: `https://comanda-digital.vercel.app`).

O arquivo `frontend/vercel.json` redireciona todas as rotas para o `index.html`. Sem ele, dar F5 em `/admin/cozinha` daria erro 404.

**Netlify (alternativa):** Base directory `frontend`, Build command `npm run build`, Publish directory `frontend/dist/frontend/browser`. O arquivo `public/_redirects` já faz o papel do `vercel.json`.

## 5. CORS

No Render, edite `CORS_ALLOWED_ORIGINS` para a URL exata do front, sem barra no final. Para aceitar também o ambiente local, separe por vírgula:

```
https://comanda-digital.vercel.app,http://localhost:4200
```

O Render faz o redeploy sozinho.

## 6. Teste de ponta a ponta

1. Abra a URL do front → o cardápio mostra os 8 pratos.
2. Adicione pratos ao carrinho → **Finalizar pedido** → crie uma conta → pague (simulado).
3. Em outra aba anônima, entre como `cozinheiro@email.com` ou `gerente@email.com` / `senha123` → **Cozinha** → confirme o pedido. Veja a baixa em **Estoque → Movimentações**.
4. Na aba do cliente, a timeline atualiza sozinha.
5. F12 → Console: não pode haver erro de CORS.

Depois, preencha as URLs no `README.md`.

## Problemas comuns

| Sintoma | Causa | Solução |
|---|---|---|
| Render não oferece "Java" | O Render não tem runtime Java | Use **Docker** (passo 3) |
| Backend reinicia em loop com erro de conexão | Dados da Aiven errados ou serviço ainda não está *Running* | Confira host, porta, usuário e senha |
| `SSL connection is required` | Faltou o parâmetro na URL | Termine a URL com `?useSSL=true&requireSSL=true` |
| `JWT_SECRET precisa ter pelo menos 32 caracteres` | Segredo curto | Use um texto maior |
| Página em branco na Vercel | Output Directory errado | Use `dist/frontend/browser` |
| 404 ao dar F5 numa página | Falta o rewrite | Confirme que `frontend/vercel.json` está no repositório |
| Erro de CORS | URL diferente no `CORS_ALLOWED_ORIGINS` | Copie a URL exata da Vercel, sem `/` no final |
| Primeira requisição demora | Render dormindo | Abra o Swagger 2 minutos antes de gravar o vídeo |
