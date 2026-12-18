# Evidências de Feedback e métricas

Síntese dos registros disponíveis no [arquivo histórico](README.md#arquivo-histórico-permanente). Resultados de desenvolvimento e de ambientes descartáveis não comprovam liberação de produção.

| Data e referência | Resultado documentado | Limitação |
| --- | --- | --- |
| 25/10/2026; `backend/reports/dashboard_v1_final.md` | Dashboard do acervo validado localmente, com contagem de todos os status | Os totais observados não são constantes do sistema nem audiência pública |
| 28/10/2026; base `b06435e`; `backend/reports/dashboard_v2_fase_1_4c.md` | Coleta qualificada, consulta, retenção, sonda e proxy exercitados em ambiente descartável; 560 testes backend e 440 frontend aprovados no registro | Sem ativação pública, certificado de produção ou instalação de agendamentos |
| 03/11/2026; base `f5f7fb86`; `backend/reports/feedback_fase_f4_homologacao.md` | Fluxo navegador → Nginx HTTPS temporário → API → PostgreSQL exclusivo, com consulta administrativa | HTTPS temporário de ensaio; não representa a infraestrutura final |
| 28/11/2026; base `7042df4d`; `reports/feedback_integracao_fb_int_4.md` | Envio e recuperação com PostgreSQL 18.6 isolado e preservação dos dados do perfil local | Não substitui PostgreSQL 17 do Compose/CI |
| 28–29/11/2026; base `7042df4d`; `reports/feedback_integracao_fb_int_5.md` | Feedback habilitado no ambiente habitual com `npm run dev`, papel de API restrito e envio sintético persistido | Conferência visual autenticada ficou pendente com o responsável; não houve nova homologação HTTP ADMIN/EDITOR no banco habitual |

## Configuração local e padrões

O desenvolvimento habitual documentado utiliza PostgreSQL 18.6 e configuração privada com recebimento, consulta e formulário de Feedback habilitados. As métricas permaneciam desligadas. Os exemplos versionados de ambos os recursos continuam desligados, portanto copiar um exemplo não reproduz a configuração privada existente.

O perfil isolado `dev:feedback` é distinto do ambiente habitual: possui cluster, porta e arquivos privados próprios. O script não provisiona bancos nem aplica migrations. Procedimento: [Feedback](../backend/docs/FEEDBACK.md#desenvolvimento-local).

## Pendências relevantes

- Homologar a versão candidata na infraestrutura final, incluindo PostgreSQL 17 e HTTPS.
- Definir aviso, responsáveis, retenção, exclusões e tratamento de backups antes de disponibilização institucional.
- Aprovar e instalar os agendamentos de métricas e retenção apenas no destino conferido.
- Interpretar períodos sem sondagem como disponibilidade desconhecida, sem inferir zero visitas.

Favoritos globais e tendências culturais com Gemini continuam propostas sem implementação. Contratos vigentes: [Métricas](../backend/docs/METRICAS.md), [Feedback](../backend/docs/FEEDBACK.md) e [Planejamento](../docs/PLANEJAMENTO.md).
