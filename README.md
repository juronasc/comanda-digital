# Comanda Digital · Nonna's Kitchen

Sistema de pedidos para uma **dark kitchen** de culinária italiana: o cliente pede pelo site e acompanha o status; a cozinha recebe os pedidos num Kanban; a gerência controla cardápio, fichas técnicas, custos, estoque, fornecedores e compras.

Trabalho final de Desenvolvimento Full-Stack · UNASP SP · 2026/2 · Prof. Thiago Silva.

## URLs de produção

> Preencher depois do deploy (veja `docs/deploy.md`).

- **Front-end:** https://SEU-PROJETO.vercel.app
- **Back-end:** https://SEU-BACKEND.onrender.com
- **Swagger:** https://SEU-BACKEND.onrender.com/swagger-ui.html

O backend roda no plano gratuito do Render e "dorme" após 15 minutos sem uso: o primeiro acesso pode levar até 1 minuto.

## Logins de teste (criados pelo Flyway)

Todos com a senha `senha123`:

| Email | Perfil | Acesso |
|---|---|---|
| admin@email.com | ADMIN | Tudo, incluindo usuários |
| gerente@email.com | GERENTE | Pedidos, cardápio, estoque, fornecedores, compras, dashboard |
| cozinheiro@email.com | COZINHEIRO | Cozinha (Kanban) e lista de pedidos |
| cliente@email.com | CLIENTE | Cardápio, carrinho, checkout, meus pedidos |

## Stack

| Camada | Tecnologia |
|---|---|
| Back-end | Java 17, Spring Boot 3.3, Spring Data JPA, Spring Security + JWT, Bean Validation, Flyway, SpringDoc (Swagger) |
| Front-end | Angular 19 (standalone + signals), Angular Material (toasts, paginação, diálogos), Reactive Forms, ng2-charts / Chart.js |
| Banco | MySQL 8 (Aiven em produção) |
| Deploy | Render (backend via Docker), Vercel ou Netlify (frontend), Aiven (banco) |

## Estrutura

```
backend/                  Spring Boot
  src/main/java/br/com/unasp/comandadigital/
    controller/           endpoints REST (só recebem e repassam ao service)
    service/              regras de negócio (RN01-RN10, baixa de estoque, custos)
    repository/           interfaces JPA e consultas
    model/                entidades @Entity e enums
    dto/                  records de request/response (nunca expomos @Entity)
    config/               SecurityConfig, CorsConfig, OpenApiConfig
    security/             JWT (geração, filtro, usuário logado)
    exception/            @RestControllerAdvice e exceções de negócio
    validation/           @CNPJ (RN07)
  src/main/resources/db/migration/   V1 (tabelas) e V2 (dados de exemplo)
  Dockerfile              usado pelo Render
frontend/                 Angular
  src/app/core/           models, services HTTP, interceptor JWT, guards
  src/app/layout/         layout do cliente e do painel
  src/app/pages/public/   cardápio, detalhe, login, checkout, pagamento, acompanhamento, meus pedidos
  src/app/pages/admin/    dashboard, cozinha, pedidos, pratos, ficha técnica, ingredientes,
                          estoque, fornecedores, cotação, compras, usuários
  src/environments/       environment.ts (dev) e environment.prod.ts (produção)
docs/
  DER.png                 diagrama entidade-relacionamento
  deploy.md               como colocar no ar
  setup-local.md          como rodar no computador (Windows)
  mapa-requisitos.md      onde cada requisito e regra está no código
```

## Como rodar localmente (resumo)

Passo a passo completo em `docs/setup-local.md`.

1. Crie o banco: `CREATE DATABASE comanda_digital;`
2. Backend (pasta `backend`), com as variáveis `SPRING_DATASOURCE_USERNAME` e `SPRING_DATASOURCE_PASSWORD`:
   ```bash
   mvn spring-boot:run
   ```
   O Flyway cria as tabelas e os dados de exemplo. Swagger: http://localhost:8080/swagger-ui.html
3. Frontend (pasta `frontend`):
   ```bash
   npm install
   npx ng serve
   ```
   Acesse http://localhost:4200

## Variáveis de ambiente do backend

| Variável | Exemplo | Para quê |
|---|---|---|
| `SPRING_DATASOURCE_URL` | `jdbc:mysql://host:porta/defaultdb?useSSL=true&requireSSL=true` | Conexão com o banco |
| `SPRING_DATASOURCE_USERNAME` | `avnadmin` | Usuário do banco |
| `SPRING_DATASOURCE_PASSWORD` | (segredo) | Senha do banco |
| `JWT_SECRET` | 40+ caracteres aleatórios | Assinatura dos tokens |
| `JWT_EXPIRATION_MS` | `28800000` | Validade do token (8h) |
| `CORS_ALLOWED_ORIGINS` | `https://seu-front.vercel.app,http://localhost:4200` | Domínios que podem chamar a API |
| `PORT` | `8080` | Porta HTTP |

Nenhum segredo fica no código: o `application.yml` só tem valores padrão para desenvolvimento local.
