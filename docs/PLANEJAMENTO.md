# Estado e evolução do sistema

Implementação, validação e planejamento são estados distintos. A presença de código não comprova implantação, aprovação institucional ou operação no ambiente final. Este planejamento organiza áreas de evolução sem estabelecer prazos ou compromissos externos.

## Funcionalidades implementadas

| Área | Funcionalidades | Referência |
| --- | --- | --- |
| Acervo público | Catálogo, busca, filtros, ficha por slug, regiões, conteúdos, fatos, referências e relações editoriais | [Patrimônios](../backend/docs/PATRIMONIOS.md) |
| Mapa e informação patrimonial | Mapa, rota externa, conservação, visitação e raio documental de proteção do entorno | [Frontend](../frontend/docs/ARQUITETURA.md) |
| Administração | Editor por modais, edição contextual para ADMIN, publicação, arquivamento, usuários e mídias | [Integração](../frontend/docs/INTEGRACAO-API.md) |
| Autenticação e proteção contra abuso | Perfis, sessões renováveis, revogação, limites de login, quotas administrativas e recibos de idempotência | [Autenticação](../backend/docs/AUTENTICACAO.md), [Segurança](../backend/docs/SEGURANCA.md) |
| Auditoria | Registro transacional e consulta de histórico por ADMIN | [Auditoria](../backend/docs/AUDITORIA.md) |
| Feedback | Formulário público, consulta e indicadores administrativos, retenção e privilégios próprios | [Feedback](../backend/docs/FEEDBACK.md) |
| Métricas e indicadores | Dashboard do acervo, visualizações qualificadas, retenção e sonda | [Métricas](../backend/docs/METRICAS.md) |
| Interface e acessibilidade | Orientação de foco, títulos por rota, rótulos, estados anunciados e alternativas textuais | [Acessibilidade](../frontend/docs/ACESSIBILIDADE.md) |
| Manutenção | Demonstração em memória, cargas conservadoras e validações automatizadas | [Desenvolvimento](DESENVOLVIMENTO.md), [Qualidade](QUALIDADE.md) |

Os exemplos versionados mantêm Feedback e coleta de métricas desligados. Os registros de 28/11/2026 documentam Feedback habilitado no ambiente habitual de desenvolvimento, em PostgreSQL 18.6, com métricas desligadas. Isso não comprova o estado atual das configurações privadas nem habilitação em produção.

## Funcionalidades em validação

| Área | Evidência disponível | Validação pendente |
| --- | --- | --- |
| Quotas administrativas e recibos | Código, migration `20261205120000_sec_1_quotas_recibos`, controles no cliente e Nginx; [relatório protegido](../reports/homologacao_sec_1.md) | PostgreSQL 17, privilégios, concorrência entre processos, Nginx real, navegador e retenção; aplicação no banco habitual não comprovada |
| Feedback | Fluxo isolado e envio persistido no desenvolvimento habitual | Conferência visual autenticada no habitual, retenção no ambiente adequado, HTTPS final, aviso e responsabilidades institucionais |
| Métricas | Coleta, consulta e operação exercitadas em ambiente descartável | Infraestrutura final, papel operacional, alertas, limites em redes compartilhadas e instalação autorizada dos agendamentos |
| Auditoria | Auditoria transacional implementada e SQL de privilégios disponível | Aplicação e conferência da política restrita de `audit_log` no destino |
| Avisos de login | Integração opcional com provedor e sinais de localização implementada; padrão desligado | Provedor privado, entrega, privacidade e aprovação de ativação |
| Acessibilidade | Verificações automatizadas e visuais históricas | Leitores de tela reais, dispositivos físicos, Google Maps real e matriz de zoom |
| Implantação integrada | Compose e CI versionados | Ensaio da versão candidata em PostgreSQL 17, Nginx, HTTPS, recuperação e tarefas operacionais |

Não há homologação completa de quotas administrativas nem autorização documentada para disponibilização institucional. Resultados históricos estão em [Evidências](../reports/README.md).

## Melhorias planejadas

As áreas abaixo registram necessidades de evolução; prioridade, escopo final e execução dependem de decisão da equipe responsável.

| Área | Evolução prevista |
| --- | --- |
| Proteção contra abuso | Calibrar quotas, limites de upload e recibos; validar mecanismos compartilhados para múltiplas réplicas |
| Notificações administrativas | Avisos de acesso e alterações, fila transacional de saída (outbox), entrega de e-mails e acompanhamento de falhas |
| Controle de acesso | MFA, reautenticação para ações sensíveis, recuperação de acesso e revisão do ciclo de sessões |
| Segurança da aplicação | Política CSP, exposição do Swagger, validação de URLs e inspeção aprofundada de uploads |
| Infraestrutura e privacidade | Privilégios mínimos, retenção por classe de dado, backups, coleta de logs e operação de serviços |
| Desempenho e escalabilidade | Medir custo do bundle e das consultas, ampliar carregamento sob demanda e avaliar limites do catálogo no cliente |
| Homologação integrada | Consolidar validação de segurança, infraestrutura, acessibilidade e recuperação na versão candidata |

## Propostas em avaliação

| Proposta | Situação |
| --- | --- |
| Favoritos globais | Não implementados. Os favoritos disponíveis são locais ao navegador; sincronização e ranking dependem de desenho e aprovação |
| Tendências culturais com Gemini | Não implementadas. Estudo de explicações a partir de indicadores determinísticos, sujeito a avaliação de privacidade, custos e utilidade |
| Moderação e tratamento do Feedback | Notas, estados de tratamento e novas ações HTTP não fazem parte do contrato atual |
| Cookies HttpOnly e coordenação entre abas | Alternativas de sessão a avaliar; a sessão atual usa `sessionStorage` |
| Gestão de rotas culturais e destaque principal | Modelos existentes não equivalem a funcionalidades administrativas expostas |

## Curadoria e operação

- Cinco fatos editoriais aguardam fonte documental; seis fatos divergentes permanecem rejeitados. Os identificadores e justificativas estão nos artefatos editoriais preservados. O manifesto vigente contém `fatos: []` e 14 ligações aprovadas.
- O Poço Municipal (`antigo-poco-municipal`) mantém restrição documental e deve permanecer em `RASCUNHO` na operação de publicação temporária.
- A aplicação real da sincronização canônica, da importação editorial e da publicação operacional de 14 patrimônios não está comprovada. Cada execução exige revisão do destino, backup e autorização específica.
- As duas trilhas de migrations permanecem distintas. A trilha da equipe não contém os recursos posteriores de métricas, Feedback, limites de login e quotas administrativas.
- Os exemplos de agendamento não comprovam serviços instalados. Retenção e recuperação precisam de responsáveis e ensaios próprios.

## Manutenção deste planejamento

Atualize o estado com evidência identificável da versão do código e do ambiente. Registre validações reais e simuladas separadamente e mantenha os detalhes de execuções anteriores no arquivo histórico. Para contratos e operação, atualize o guia temático correspondente.
