#!/usr/bin/env bash
# Executado pelo GitHub Actions (.github/workflows/ci.yml):
# compila o backend, sobe com MySQL, roda os testes de API e compila o frontend.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "::group::Backend - compilação"
(cd backend && mvn -B -q package -DskipTests)
echo "::endgroup::"

echo "::group::Backend - inicialização (Flyway + Spring)"
java -jar backend/target/comanda-digital.jar > app.log 2>&1 &
for i in $(seq 1 90); do
  if curl -sf http://localhost:8080/v3/api-docs > /dev/null; then echo "Backend no ar após ${i}x2s"; break; fi
  if ! kill -0 $! 2>/dev/null; then echo "Backend morreu ao iniciar:"; tail -120 app.log; exit 1; fi
  sleep 2
done
grep -E "Successfully applied|Started ComandaDigital" app.log || true
echo "::endgroup::"

echo "::group::Testes de API (regras de negócio)"
set +e
bash scripts/smoke-test.sh http://localhost:8080
RESULT=$?
set -e
echo "::endgroup::"
if [ $RESULT -ne 0 ]; then echo "--- últimas linhas do log do backend ---"; tail -150 app.log; exit 1; fi

echo "::group::Frontend - build de produção"
(cd frontend && npm ci --no-audit --no-fund && npm run build)
echo "::endgroup::"
echo "TUDO OK"
