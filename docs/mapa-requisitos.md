# Onde está cada requisito no código

Use este mapa para estudar e para responder ao professor (seção 9.4: "você deve ser capaz de explicar qualquer trecho").
Caminhos do backend relativos a `backend/src/main/java/br/com/unasp/comandadigital/`; do frontend, a `frontend/src/app/`.

## Pontos que valem a pena dominar

**Custo do prato (RF-012).** `service/FichaTecnicaService.java`, record `LinhaCalculo` e método `montarResposta`:
custo do item = quantidade convertida para a unidade padrão × fator de correção × custo unitário; custo da porção = soma ÷ rendimento.
Food cost = custo da porção ÷ preço × 100 (método `foodCost`), com faixa VERDE/AMARELO/VERMELHO (método `faixa`).
A tela `pages/admin/ficha.component.ts` chama `POST /pratos/{id}/ficha/simular` a cada alteração: o custo "em tempo real" continua sendo calculado no Service.

**Baixa automática (RF-017).** `PedidoService.alterarStatus` → quando o novo status é CONFIRMADO, chama `EstoqueService.baixarPorPedido`.
Tudo roda no mesmo `@Transactional`: se faltar ingrediente, `EstoqueInsuficienteException` é lançada e o Spring desfaz a mudança de status e todas as saídas.
Consumo de cada ingrediente = quantidade × fator de correção ÷ rendimento × quantidade pedida (`FichaTecnicaService.consumoPorPorcao`).

**Saldo (RF-031).** Não existe coluna de saldo. `EstoqueMovimentacaoRepository.saldos` soma no banco: ENTRADA e ESTORNO somam, SAIDA subtrai.

**Cancelamento com estorno (RF-018 / RN04).** `PedidoService.cancelarPeloPainel` e `cancelar`: se o pedido já teve baixa (`estoqueBaixado = true`), cada saída VENDA vira uma movimentação ESTORNO.

**JWT (RF-038 / RF-042).** Gerado em `security/JwtService.java` com o perfil no claim `role`. Lido em `security/JwtAuthFilter.java`. No front, `core/interceptors.ts` coloca o header `Authorization` e trata o 401.

## Requisitos funcionais

| Req. | Backend | Frontend |
|---|---|---|
| RF-001 Cardápio público | `CardapioController`, `PratoService.cardapio`, `PratoRepository.buscarCardapio` | `pages/public/cardapio.component.ts` |
| RF-002 Detalhe do prato | `PratoService.detalheCardapio` | `pages/public/prato-detalhe.component.ts` |
| RF-003 Carrinho | (front) | `core/services/carrinho.service.ts`, carrinho em `layout/public-layout.component.ts` |
| RF-004 Cadastro | `AuthController.register`, `AuthService.registrar` | `pages/public/login.component.ts` (aba Criar conta) |
| RF-005 Login do cliente | `AuthService.login` | `login.component.ts` (volta pelo `returnUrl`) |
| RF-006 Checkout | `PedidoClienteController.criar`, `PedidoService.criar` | `checkout.component.ts`, `pagamento.component.ts` |
| RF-007 Acompanhar | `PedidoClienteController.status/detalhe` | `acompanhar.component.ts`, `shared/timeline.component.ts` |
| RF-008 Meus pedidos | `PedidoService.meusPedidos` | `meus-pedidos.component.ts` |
| RF-009 Categorias | `CategoriaController`, `CategoriaService` | `pages/admin/categorias.component.ts` |
| RF-010 Pratos | `PratoController`, `PratoService` | `pratos.component.ts` |
| RF-011 Ficha técnica | `FichaTecnicaService.salvar` | `ficha.component.ts` (FormArray) |
| RF-012 Custo automático | `FichaTecnicaService` | `ficha.component.ts` |
| RF-013 Food cost com cor | `FichaTecnicaService.faixa` | `shared/ui.ts` (`FoodCostComponent`) |
| RF-014 Modo de preparo | campo `modoPreparo` da ficha | `ficha.component.ts` |
| RF-015 Receber pedidos | `PedidoAdminController.listar` | `cozinha.component.ts` (coluna Recebido) |
| RF-016 Ciclo de status | `StatusPedido.proximo`, `PedidoService.alterarStatus` | `cozinha.component.ts`, `pedido-detalhe.component.ts` |
| RF-017 Baixa automática | `EstoqueService.baixarPorPedido` | botão "Confirmar pedido" na cozinha |
| RF-018 Cancelamento com estorno | `EstoqueService.estornarPedido` | diálogo com motivo na cozinha / detalhe |
| RF-019 Lista com filtros | `PedidoRepository.buscar` (Pageable) | `pedidos.component.ts` |
| RF-020 Detalhe do pedido | `PedidoAdminController.detalhe` | `pedido-detalhe.component.ts` |
| RF-021 Fornecedores | `FornecedorController`, `FornecedorService` | `fornecedores.component.ts` |
| RF-022 Catálogo | `FornecedorService.adicionarProduto/atualizarProduto` | `fornecedor-detalhe.component.ts` |
| RF-023 Cotação | `FornecedorService.cotacao` | `cotacao.component.ts` |
| RF-024 Pedido de compra | `CompraService.criar/enviar` | `compras.component.ts`, `compra-form.component.ts` |
| RF-025 Recebimento | `CompraService.receber` | modal "Registrar recebimento" |
| RF-026 Histórico de preços | tabela `preco_historico`, `IngredienteService.historicoPrecos` | gráfico em `cotacao.component.ts` |
| RF-027 Ingredientes | `IngredienteController` | `ingredientes.component.ts` |
| RF-028 Entrada de estoque | `EstoqueService.entradaCompra` e `registrarManual` (AJUSTE) | `estoque.component.ts` |
| RF-029 Saída automática | `EstoqueService.baixarPorPedido` (motivo VENDA) | aba Movimentações |
| RF-030 Saída manual | `EstoqueService.registrarManual` | modal em `estoque.component.ts` |
| RF-031 Saldo | `EstoqueMovimentacaoRepository.saldos` | aba Saldo |
| RF-032 Alertas | `EstoqueService.alertas` | badge no menu (`admin-layout.component.ts`), card no dashboard |
| RF-033 Movimentações | `EstoqueService.movimentacoes` | aba Movimentações |
| RF-034 KPIs | `DashboardService.resumo`, `PedidoRepository.faturamento/totalPedidos` | `dashboard.component.ts` |
| RF-035 Top 5 | `PedidoItemRepository.topPratos` | gráfico de barras |
| RF-036 Alertas no dashboard | `DashboardController.alertas` | card "Estoque crítico" |
| RF-037 Vendas por período | `DashboardService.vendasPorPeriodo` | gráfico de linha + tabela resumo |
| RF-038 Login | `AuthController.login`, `JwtService` | `core/services/auth.service.ts` |
| RF-039 Cadastro público | `AuthService.registrar` (sempre CLIENTE) | aba Criar conta |
| RF-040 RBAC | `@PreAuthorize` em cada controller, `UsuarioPrincipal` | menu filtrado por perfil |
| RF-041 Usuários | `UsuarioController`, `UsuarioService` | `usuarios.component.ts` |
| RF-042 Interceptor | — | `core/interceptors.ts` |
| RF-043 Guards | — | `core/guards.ts`, `app.routes.ts` (`data.perfis`) |

## Regras de negócio

| Regra | Onde |
|---|---|
| RN01 Prato só ATIVO com ficha | `PratoService.criar` e `validarAtivacao`; `FichaTecnicaService.salvar` |
| RN02 Food cost > 35% = aviso | `FichaTecnicaService.alerta` (campo `alerta` no response) |
| RN03 Sem estoque = 422 | `EstoqueService.verificarDisponibilidade` → `EstoqueInsuficienteException` → 422 no `GlobalExceptionHandler` |
| RN04 Cancelamento | `PedidoService.cancelarPeloPainel` e `cancelarPeloCliente`; `StatusPedido.jaEmPreparo` |
| RN05 Custo atualiza na compra | `CompraService.receber` |
| RN06 Exclusão lógica | todos os `desativar` (status = INATIVO); compras viram CANCELADO |
| RN07 CNPJ válido | `validation/CNPJ.java` + `CNPJValidator.java` (e `shared/cnpj.ts` no front) |
| RN08 Fator de correção >= 1,0 | `FichaTecnicaDTO.ItemRequest` (`@DecimalMin("1.0")`, pois `@Min` não aceita decimais) |
| RN09 Só pratos ativos no cardápio | `PratoRepository.buscarCardapio` |
| RN10 Email único | `AuthService.registrar` e `UsuarioService` → 409 |

## Requisitos não funcionais

| RNF | Onde |
|---|---|
| RNF01 BCrypt, sem senha no JSON | `SecurityConfig.passwordEncoder`; `UsuarioDTO.Response` não tem campo de senha |
| RNF02 JWT 8h + @PreAuthorize | `app.jwt.expiration-ms` no `application.yml` |
| RNF03 CORS | `config/CorsConfig.java` |
| RNF04 Camadas | controller → service → repository |
| RNF05 DTOs | pacote `dto/` (records) |
| RNF06 Erros padronizados | `exception/GlobalExceptionHandler.java` |
| RNF07 Flyway | `db/migration`, `ddl-auto: none` |
| RNF08 Paginação | todos os GET de listagem recebem `Pageable` e devolvem `PageResponse` |
| RNF09 Responsivo | grids com breakpoints em `styles.scss` |
| RNF10 Loading e toasts | `LoadingService` + `loadingInterceptor`; `ToastService` |
| RNF11 Swagger | `config/OpenApiConfig.java` |
| RNF12 Segredos em variáveis | `application.yml` usa `${VARIAVEL:padrão}` |
| RNF13 README | `README.md` |

## Diferenças em relação ao protótipo do Figma

O visual segue o protótipo "Nonna's Kitchen". Três pontos mudaram para cumprir o SRS:
o cardápio por dia da semana virou filtro por categoria (RF-001); a senha fixa de funcionário virou login real com JWT por perfil (RF-038/RF-040);
a página "Entrega" foi incorporada ao Kanban da cozinha, que vai até "Saiu para entrega" e "Entregue".
