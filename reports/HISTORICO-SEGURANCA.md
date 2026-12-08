# Evidências de segurança e integração contínua

Síntese dos registros preservados no [arquivo histórico](README.md#arquivo-histórico-permanente). Os caminhos abaixo identificam entradas desse arquivo; resultados anteriores não foram reexecutados nesta revisão documental.

| Data e referência | Evidência relevante | Alcance e limite |
| --- | --- | --- |
| 04/11/2026; base `66fc3733`; `backend/reports/correcao_sessoes_c21.md` e `alinhamento_fks_c22.md` | Revogação de sessões em transições de status e alinhamento das FKs de autenticação; suíte backend histórica com 636 aprovações | Banco exclusivo e versão histórica; não comprova estado do banco habitual |
| 04/11/2026; base `5047f3d8`; `backend/reports/correcao_ci_feedback_f4.md` | Preparação do job frontend passou a instalar dependências do backend usadas pelo teste de contrato | Correção local; não constitui resultado de CI remoto atual |
| 05/11/2026; base `01190d6b`; `backend/reports/protecao_auditlog_s3a1.md` | Política SQL restrita de auditoria exercitada em PostgreSQL 17 descartável | Aplicação em banco persistente não comprovada; política não ligada automaticamente ao Compose |
| 10/11/2026; referência `5cfe4a44`; `backend/reports/seguranca-login-entrega.md` | Limites persistentes por conta, HMAC e ensaios com papel restrito em PostgreSQL 17.11 descartável | 626 testes aprovados e quatro ignorados no registro histórico; não é homologação da infraestrutura final |

## Quotas e recibos administrativos

O [relatório protegido de limites](homologacao_sec_1.md) registra quotas persistentes, bloqueio de tentativas de senha, reserva de upload, recibos de idempotência, controles no frontend e zonas Nginx. A implementação está presente no código e na migration `20261205120000_sec_1_quotas_recibos`.

O relatório distingue os testes simulados da validação real ainda pendente: PostgreSQL 17, privilégios, persistência entre processos e Nginx isolado não foram homologados naquele escopo. A aplicação da migration no banco habitual também não está comprovada. O [diagnóstico protegido](diagnostico_sec_0_consolidado.md) conserva a análise que fundamenta as prioridades de segurança.

## Manutenção

O workflow versionado instala as dependências necessárias ao teste de contrato entre frontend e backend. Uma execução remota aprovada deve ser associada ao commit que será implantado. Auditorias antigas de dependências não atestam a situação atual.

Contratos e operação: [Autenticação](../backend/docs/AUTENTICACAO.md), [Segurança](../backend/docs/SEGURANCA.md), [Qualidade](../docs/QUALIDADE.md). Evoluções de notificações, controle de acesso, aplicação, infraestrutura e homologação estão em [Planejamento](../docs/PLANEJAMENTO.md).
