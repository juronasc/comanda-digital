# Rodando no computador (Windows)

Pré-requisitos: **MySQL 8**, **JDK 17+** (Eclipse Temurin), **Node.js 20 LTS** e, de preferência, **IntelliJ IDEA Community**.

## 1. Banco

No MySQL Workbench (ou `mysql -u root -p`):

```sql
CREATE DATABASE comanda_digital;
```

## 2. Backend

### Pelo IntelliJ (recomendado)

1. **Open** → selecione a pasta `backend` (a que tem o `pom.xml`). Aguarde o download das dependências.
2. Se o IntelliJ perguntar sobre Lombok / annotation processing, aceite (**Enable annotation processing**).
3. **Run → Edit Configurations → + → Application**
   - Main class: `br.com.unasp.comandadigital.ComandaDigitalApplication`
   - Environment variables: `SPRING_DATASOURCE_USERNAME=root;SPRING_DATASOURCE_PASSWORD=SUA_SENHA`
4. Rode (▶). No console devem aparecer o Flyway aplicando 2 migrations e `Started ComandaDigitalApplication`.
5. Teste: http://localhost:8080/swagger-ui.html

### Pelo terminal

```powershell
cd backend
$env:SPRING_DATASOURCE_USERNAME="root"
$env:SPRING_DATASOURCE_PASSWORD="SUA_SENHA"
mvn spring-boot:run
```

## 3. Frontend

```powershell
cd frontend
npm install
npx ng serve
```

Abra http://localhost:4200. O `ng serve` usa `src/environments/environment.ts`, que aponta para `http://localhost:8080/api`.

## Problemas comuns

| Sintoma | Solução |
|---|---|
| `Communications link failure` | MySQL parado ou usuário/senha errados nas variáveis |
| `Unknown database 'comanda_digital'` | Rode o `CREATE DATABASE` |
| `cannot find symbol getNome()` ao compilar | Lombok sem annotation processing: habilite em Settings → Build → Compiler → Annotation Processors |
| Erro de CORS no navegador | O front precisa estar em `localhost:4200` (ou ajuste `CORS_ALLOWED_ORIGINS`) |
| Quero zerar o banco | `DROP DATABASE comanda_digital; CREATE DATABASE comanda_digital;` e rode o backend de novo |
