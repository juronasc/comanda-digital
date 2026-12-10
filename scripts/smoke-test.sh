#!/usr/bin/env bash
# Testes de ponta a ponta da API do Comanda Digital.
# Uso: bash scripts/smoke-test.sh http://localhost:8080
# Requer o banco recém-criado pelo Flyway (dados do V2__seed_data.sql).
set -uo pipefail
API="${1:-http://localhost:8080}/api"
PASS=0; FAIL=0
TMP=$(mktemp)

ok() { echo "  OK    $1"; PASS=$((PASS+1)); }
ko() { echo "  FALHA $1"; FAIL=$((FAIL+1)); }

# req METODO CAMINHO [TOKEN] [JSON]  -> define CODE e RESP
req() {
  local m=$1 p=$2 t=${3:-} d=${4:-}
  local args=(-s -o "$TMP" -w '%{http_code}' -X "$m" "$API$p" -H 'Content-Type: application/json')
  [ -n "$t" ] && args+=(-H "Authorization: Bearer $t")
  [ -n "$d" ] && args+=(-d "$d")
  CODE=$(curl "${args[@]}"); RESP=$(cat "$TMP")
}
expect() { if [ "$CODE" = "$2" ]; then ok "$1 [$CODE]"; else ko "$1: esperado $2, veio $CODE -> ${RESP:0:400}"; fi; }
check() { if [ "$2" = "true" ]; then ok "$1"; else ko "$1 (valor: ${3:-?})"; fi; }
j() { echo "$RESP" | jq -r "$1"; }
token() { req POST /auth/login "" "{\"email\":\"$1\",\"senha\":\"senha123\"}"; j .token; }
saldo() { req GET "/admin/estoque/saldo?size=100" "$GER"; echo "$RESP" | jq -r ".content[] | select(.ingredienteId==$1) | .saldo"; }
gt() { awk -v a="$1" -v b="$2" 'BEGIN{print (a>b)?"true":"false"}'; }
near() { awk -v a="$1" -v b="$2" 'BEGIN{d=a-b; if(d<0)d=-d; print (d<0.01)?"true":"false"}'; }

echo "== Autenticação e perfis (RF-038 a RF-040, RNF01, RNF02)"
req POST /auth/login "" '{"email":"admin@email.com","senha":"errada"}'; expect "Login com senha errada" 401
ADM=$(token admin@email.com); GER=$(token gerente@email.com); COZ=$(token cozinheiro@email.com); CLI=$(token cliente@email.com)
check "Tokens dos 4 perfis gerados" "$([ ${#ADM} -gt 50 ] && [ ${#GER} -gt 50 ] && [ ${#COZ} -gt 50 ] && [ ${#CLI} -gt 50 ] && echo true)"
req POST /auth/login "" '{"email":"admin@email.com","senha":"senha123"}'
check "Resposta do login não expõe senha" "$(echo "$RESP" | grep -qi senha && echo false || echo true)"
req GET /admin/dashboard/resumo; expect "Rota protegida sem token" 401
req GET /admin/pratos "$CLI"; expect "CLIENTE no admin" 403
req GET /admin/dashboard/resumo "$COZ"; expect "COZINHEIRO no dashboard" 403
req GET /admin/usuarios "$GER"; expect "GERENTE em usuários" 403
req GET /admin/usuarios "$ADM"; expect "ADMIN em usuários" 200
req GET /auth/me "$CLI"; expect "GET /auth/me" 200

echo "== Cadastro (RF-004, RN10)"
EMAIL="teste$RANDOM@email.com"
req POST /auth/register "" "{\"nome\":\"Teste CI\",\"email\":\"$EMAIL\",\"senha\":\"123456\",\"telefone\":\"11999990000\",\"endereco\":\"Rua Teste, 1\"}"
expect "Cadastro de cliente" 201
check "Cadastro sempre cria CLIENTE" "$([ "$(j .usuario.perfil)" = CLIENTE ] && echo true)" "$(j .usuario.perfil)"
req POST /auth/register "" "{\"nome\":\"Outro\",\"email\":\"$EMAIL\",\"senha\":\"123456\",\"telefone\":\"1\",\"endereco\":\"x\"}"
expect "Email duplicado" 409
req POST /auth/register "" '{"nome":"","email":"invalido","senha":"1"}'; expect "Cadastro inválido" 400
check "Erro de validação lista os campos (RNF06)" "$([ "$(j '.campos | length')" -ge 3 ] && echo true)" "$(j .campos)"

echo "== Cardápio público (RF-001, RF-002, RN09)"
req GET /cardapio; expect "Cardápio sem login" 200
check "Cardápio tem 8 pratos" "$([ "$(j .totalElements)" = 8 ] && echo true)" "$(j .totalElements)"
req GET "/cardapio?categoriaId=5"; check "Filtro por categoria (Sobremesas = 2)" "$([ "$(j .totalElements)" = 2 ] && echo true)" "$(j .totalElements)"
req GET /cardapio/1; expect "Detalhe do prato" 200
req GET /cardapio/categorias; expect "Categorias públicas" 200
req PATCH "/admin/pratos/4/status?status=PAUSADO" "$GER"; expect "Pausar prato" 200
req GET /cardapio; check "Prato pausado some do cardápio" "$([ "$(j .totalElements)" = 7 ] && echo true)" "$(j .totalElements)"
req PATCH "/admin/pratos/4/status?status=ATIVO" "$GER"; expect "Reativar prato (tem ficha)" 200

echo "== Ficha técnica e custo (RF-011 a RF-013, RN01, RN02, RN08)"
req GET /admin/pratos/1/custo "$GER"; expect "Custo do prato" 200
check "Carbonara: food cost 33,6% AMARELO" "$([ "$(j .foodCost)" = 33.6 ] && [ "$(j .faixa)" = AMARELO ] && echo true)" "$(j .foodCost) $(j .faixa)"
req GET /admin/pratos/4/custo "$GER"
check "Pizza: VERMELHO com alerta (RN02)" "$([ "$(j .faixa)" = VERMELHO ] && [ "$(j .alerta)" != null ] && echo true)" "$(j .faixa)"
req GET /admin/pratos/6/custo "$GER"; check "Ravioli: VERDE" "$([ "$(j .faixa)" = VERDE ] && echo true)" "$(j .faixa)"
req GET /admin/pratos/3/ficha "$GER"; expect "Ficha técnica com modo de preparo" 200
check "Lasanha rende 6 porções" "$([ "$(j .rendimento)" = 6 ] && echo true)" "$(j .rendimento)"
req POST /admin/pratos/1/ficha/simular "$GER" '{"rendimento":1,"modoPreparo":"","itens":[{"ingredienteId":1,"quantidade":100,"unidade":"G","fatorCorrecao":0.5}]}'
expect "Fator de correção < 1.0 (RN08)" 400
req POST /admin/pratos/1/ficha/simular "$GER" '{"rendimento":2,"modoPreparo":"","itens":[{"ingredienteId":1,"quantidade":1,"unidade":"KG","fatorCorrecao":1}]}'
check "Simular: 1 KG de spaghetti (R\$ 0,018/g) / 2 porções = R\$ 9,00" "$(near "$(j .custoPorcao)" 9)" "$(j .custoPorcao)"
req POST /admin/pratos "$GER" '{"categoriaId":1,"nome":"Prato Teste","descricao":"x","fotoUrl":"","precoVenda":30,"tempoPreparoMin":10,"status":"ATIVO"}'
expect "Criar prato ATIVO sem ficha (RN01)" 422
req POST /admin/pratos "$GER" '{"categoriaId":1,"nome":"Prato Teste","descricao":"x","fotoUrl":"","precoVenda":30,"tempoPreparoMin":10,"status":"INATIVO"}'
expect "Criar prato INATIVO" 201; NOVO=$(j .id)
req PATCH "/admin/pratos/$NOVO/status?status=ATIVO" "$GER"; expect "Ativar sem ficha (RN01)" 422
req POST "/admin/pratos/$NOVO/ficha" "$GER" '{"rendimento":1,"modoPreparo":"Cozinhe","itens":[{"ingredienteId":1,"quantidade":100,"unidade":"G","fatorCorrecao":1.1}]}'
expect "Salvar ficha do novo prato" 201
req PATCH "/admin/pratos/$NOVO/status?status=ATIVO" "$GER"; expect "Ativar depois da ficha" 200
req DELETE "/admin/pratos/$NOVO" "$GER"; expect "Desativar prato (exclusão lógica)" 204

echo "== Pedido completo com baixa e estorno (RF-006, RF-016 a RF-018, RN04)"
S0=$(saldo 1)
req POST /pedidos "$CLI" '{"itens":[{"pratoId":1,"quantidade":2,"observacoes":"sem pimenta"}],"enderecoEntrega":"","observacoes":"teste","formaPagamento":"PIX","pagarAgora":true}'
expect "Cliente cria pedido" 201; PED=$(j .id)
check "Total = 2 x 42,90 + 8,90 = 94,70" "$(near "$(j .valorTotal)" 94.70)" "$(j .valorTotal)"
check "Status inicial RECEBIDO e PAGO" "$([ "$(j .status)" = RECEBIDO ] && [ "$(j .statusPagamento)" = PAGO ] && echo true)" "$(j .status) $(j .statusPagamento)"
check "Usa endereço do cadastro" "$(j .enderecoEntrega | grep -q Paulista && echo true)" "$(j .enderecoEntrega)"
check "Sem baixa antes de confirmar" "$(near "$(saldo 1)" "$S0")" "$(saldo 1) vs $S0"
req PATCH "/admin/pedidos/$PED/status" "$GER" '{"status":"EM_PREPARO"}'; expect "Pular status" 422
req PATCH "/admin/pedidos/$PED/status" "$COZ" '{"status":"CONFIRMADO"}'; expect "Cozinheiro não confirma" 403
req PATCH "/admin/pedidos/$PED/status" "$GER" '{"status":"CONFIRMADO"}'; expect "Gerente confirma" 200
S1=$(saldo 1)
check "Baixa automática: -240 g de spaghetti (2 x 120 g)" "$(near "$(awk -v a="$S0" -v b="$S1" 'BEGIN{print a-b}')" 240)" "$S0 -> $S1"
req GET "/admin/estoque/movimentacoes?ingredienteId=1&size=5" "$GER"
check "Movimentação SAIDA/VENDA ligada ao pedido" "$([ "$(echo "$RESP" | jq "[.content[] | select(.pedidoId==$PED and .motivo==\"VENDA\")] | length")" -ge 1 ] && echo true)"
req PATCH "/admin/pedidos/$PED/status" "$COZ" '{"status":"EM_PREPARO"}'; expect "Cozinheiro inicia preparo" 200
req PATCH "/admin/pedidos/$PED/cancelar" "$COZ" '{"motivo":"teste"}'; expect "Cozinheiro cancela em preparo (RN04)" 403
req PATCH "/pedidos/$PED/cancelar" "$CLI" '{"motivo":"desisti"}'; expect "Cliente cancela em preparo (RN04)" 422
req PATCH "/admin/pedidos/$PED/cancelar" "$GER" '{"motivo":""}'; expect "Cancelar sem motivo" 400
req PATCH "/admin/pedidos/$PED/cancelar" "$GER" '{"motivo":"Cliente ligou desistindo"}'; expect "Gerente cancela com motivo" 200
check "Estorno devolveu o estoque" "$(near "$(saldo 1)" "$S0")" "$(saldo 1) vs $S0"
req GET "/pedidos/$PED/status" "$CLI"; expect "Cliente vê o status" 200
check "Timeline com 4 eventos (RECEBIDO, CONFIRMADO, EM_PREPARO, CANCELADO)" "$([ "$(j '.historico | length')" = 4 ] && echo true)" "$(j '.historico | length')"
req GET /pedidos/meus "$CLI"; check "Meus pedidos: mais recente primeiro" "$([ "$(j '.content[0].id')" = "$PED" ] && echo true)" "$(j '.content[0].id')"
req GET "/pedidos/1" "$(token cliente@email.com)"; expect "Cliente vê pedido antigo dele" 200

echo "== Fluxo completo até FINALIZADO"
req POST /pedidos "$CLI" '{"itens":[{"pratoId":5,"quantidade":1}],"enderecoEntrega":"Rua A, 10","formaPagamento":"DINHEIRO","pagarAgora":true}'
expect "Pedido em dinheiro" 201; P2=$(j .id)
check "Dinheiro sempre paga na entrega" "$([ "$(j .statusPagamento)" = PAGAR_NA_ENTREGA ] && echo true)" "$(j .statusPagamento)"
for s in CONFIRMADO EM_PREPARO PRONTO SAIU_ENTREGA FINALIZADO; do req PATCH "/admin/pedidos/$P2/status" "$GER" "{\"status\":\"$s\"}"; expect "-> $s" 200; done
check "Finalizado marca como PAGO" "$([ "$(j .statusPagamento)" = PAGO ] && echo true)" "$(j .statusPagamento)"
req PATCH "/admin/pedidos/$P2/cancelar" "$GER" '{"motivo":"x"}'; expect "Não cancela finalizado" 422

echo "== Estoque insuficiente (RN03)"
req POST /pedidos "$CLI" '{"itens":[{"pratoId":2,"quantidade":10}],"enderecoEntrega":"Rua A","formaPagamento":"PIX","pagarAgora":true}'
expect "10 risotos com pouco funghi" 422
check "Resposta lista o ingrediente que falta" "$(j '.detalhes[0]' | grep -q -i funghi && echo true)" "$(j .detalhes)"

echo "== Estoque manual e alertas (RF-028 a RF-033)"
req GET /admin/estoque/alertas "$GER"; check "3 ingredientes em alerta no seed" "$([ "$(j .totalElements)" = 3 ] && echo true)" "$(j .totalElements)"
req POST /admin/estoque/movimentacao "$GER" '{"ingredienteId":17,"tipo":"SAIDA","quantidade":1,"motivo":"VENDA"}'; expect "Saída manual com motivo VENDA" 422
req POST /admin/estoque/movimentacao "$GER" '{"ingredienteId":17,"tipo":"SAIDA","quantidade":99999,"motivo":"DESPERDICIO"}'; expect "Saída maior que o saldo" 422
req POST /admin/estoque/movimentacao "$GER" '{"ingredienteId":17,"tipo":"SAIDA","quantidade":5,"motivo":"DESPERDICIO","observacao":"murchou"}'; expect "Saída por desperdício" 201
req POST /admin/estoque/movimentacao "$GER" '{"ingredienteId":17,"tipo":"ENTRADA","quantidade":500,"motivo":"AJUSTE","lote":"L1","validade":"2027-01-10"}'; expect "Entrada de ajuste" 201
req GET /admin/estoque/alertas "$GER"; check "Manjericão saiu dos alertas" "$([ "$(j .totalElements)" = 2 ] && echo true)" "$(j .totalElements)"
req GET "/admin/estoque/movimentacoes?tipo=ESTORNO" "$GER"; check "Filtro por tipo ESTORNO" "$([ "$(j .totalElements)" -ge 1 ] && echo true)" "$(j .totalElements)"

echo "== Fornecedores, cotação e compras (RF-021 a RF-026, RN05, RN07)"
req POST /admin/fornecedores "$GER" '{"razaoSocial":"Teste Ltda","cnpj":"11.111.111/1111-11"}'; expect "CNPJ inválido (RN07)" 400
req POST /admin/fornecedores "$GER" '{"razaoSocial":"Hortifruti Teste Ltda","cnpj":"33.444.555/0001-81","email":"a@b.com"}'; expect "CNPJ válido com máscara" 201; F=$(j .id)
check "CNPJ salvo só com dígitos" "$([ "$(j .cnpj)" = 33444555000181 ] && echo true)" "$(j .cnpj)"
req POST /admin/fornecedores "$GER" '{"razaoSocial":"Outro","cnpj":"33444555000181"}'; expect "CNPJ duplicado" 409
req POST "/admin/fornecedores/$F/produtos" "$GER" '{"ingredienteId":7,"preco":0.39,"unidadeVenda":"pacote 500 g"}'; expect "Produto no catálogo" 201
req GET /admin/cotacao/7 "$GER"; expect "Cotação do funghi" 200
check "Cotação ordenada: mais barato primeiro" "$([ "$(j '.content[0].fornecedorId')" = "$F" ] && [ "$(j '.content[0].maisBarato')" = true ] && echo true)" "$(j '.content[0]')"
req GET /admin/pratos/2/custo "$GER"; FC_ANTES=$(j .foodCost)
S7=$(saldo 7)
req POST /admin/compras "$GER" "{\"fornecedorId\":$F,\"observacoes\":\"urgente\",\"itens\":[{\"ingredienteId\":7,\"quantidade\":500}]}"
expect "Pedido de compra (preço do catálogo)" 201; C=$(j .id)
check "Rascunho com total 500 x 0,39 = 195,00" "$([ "$(j .status)" = RASCUNHO ] && [ "$(near "$(j .valorTotal)" 195)" = true ] && echo true)" "$(j .status) $(j .valorTotal)"
req POST "/admin/compras/$C/receber" "$GER" '{}'; expect "Receber antes de enviar" 422
req PATCH "/admin/compras/$C/enviar" "$GER"; expect "Enviar compra" 200
req POST "/admin/compras/$C/receber" "$GER" '{"itens":[]}'; expect "Receber compra" 200
check "Entrada de 500 g no estoque" "$(near "$(awk -v a="$(saldo 7)" -v b="$S7" 'BEGIN{print a-b}')" 500)" "$S7 -> $(saldo 7)"
req GET "/admin/ingredientes/7" "$GER"; check "Custo do ingrediente = preço da compra (RN05)" "$(near "$(j .custoUnitario)" 0.39)" "$(j .custoUnitario)"
req GET /admin/pratos/2/custo "$GER"; check "Food cost do risoto recalculado" "$([ "$(j .foodCost)" != "$FC_ANTES" ] && echo true)" "$FC_ANTES -> $(j .foodCost)"
req GET "/admin/ingredientes/7/historico-precos" "$GER"; check "Histórico de preços com a compra (RF-026)" "$(echo "$RESP" | jq '[.content[] | select(.origem=="COMPRA")] | length >= 1')"
req POST /pedidos "$CLI" '{"itens":[{"pratoId":2,"quantidade":5}],"enderecoEntrega":"Rua A","formaPagamento":"PIX","pagarAgora":true}'
expect "Com o funghi recebido, 5 risotos passam" 201

echo "== Dashboard e paginação (RF-034 a RF-037, RNF08)"
req GET /admin/dashboard/resumo "$GER"; expect "Resumo do dia" 200
check "Pedidos de hoje > 0 e food cost médio calculado" "$([ "$(j .totalPedidos)" -gt 0 ] && [ "$(j .foodCostMedio)" != null ] && echo true)" "$RESP"
req GET /admin/dashboard/top-pratos "$GER"; check "Top pratos (até 5)" "$([ "$(j length)" -ge 1 ] && [ "$(j length)" -le 5 ] && echo true)" "$(j length)"
req GET /admin/dashboard/vendas-periodo "$GER"; check "Vendas: 7 dias por padrão" "$([ "$(j length)" = 7 ] && echo true)" "$(j length)"
req GET "/admin/pedidos?size=5&page=1" "$COZ"; check "Paginação de pedidos" "$([ "$(j '.content | length')" = 5 ] && [ "$(j .page)" = 1 ] && [ "$(j .totalElements)" -ge 42 ] && echo true)" "$(j .totalElements)"
req GET "/admin/pedidos?status=RECEBIDO&status=CONFIRMADO" "$COZ"; check "Filtro de vários status" "$(echo "$RESP" | jq '[.content[].status] | all(. == "RECEBIDO" or . == "CONFIRMADO")')"

echo "== Usuários (RF-041)"
req POST /admin/usuarios "$ADM" '{"nome":"Novo Cozinheiro","email":"novo.coz@email.com","senha":"123456","perfil":"COZINHEIRO"}'; expect "Admin cria cozinheiro" 201; U=$(j .id)
req POST /admin/usuarios "$ADM" '{"nome":"X","email":"x@email.com","senha":"123456","perfil":"CLIENTE"}'; expect "Admin não cria CLIENTE aqui" 422
req DELETE "/admin/usuarios/$U" "$ADM"; expect "Desativar usuário" 204
req POST /auth/login "" '{"email":"novo.coz@email.com","senha":"123456"}'; expect "Usuário inativo não entra" 401
curl -sf "${API%/api}/swagger-ui/index.html" > /dev/null && ok "Swagger no ar (RNF11)" || ko "Swagger fora do ar"

echo
echo "RESULTADO: $PASS testes OK, $FAIL falhas"
rm -f "$TMP"
[ "$FAIL" -eq 0 ]
