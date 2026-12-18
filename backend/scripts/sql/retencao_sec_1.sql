-- Executar somente com autorização, destino confirmado e papel de manutenção.
-- A API não recebe DELETE nem TRUNCATE. Um lote por execução; não limpa negócio.
BEGIN;
SET LOCAL lock_timeout = '2s';
SET LOCAL statement_timeout = '10s';
DELETE FROM quotas_administrativas WHERE chave IN (
    SELECT chave FROM quotas_administrativas WHERE expira_em < clock_timestamp()
    ORDER BY expira_em LIMIT 500 FOR UPDATE SKIP LOCKED
);
DELETE FROM recibos_administrativos WHERE chave IN (
    SELECT chave FROM recibos_administrativos WHERE expira_em < clock_timestamp()
    ORDER BY expira_em LIMIT 500 FOR UPDATE SKIP LOCKED
);
COMMIT;
