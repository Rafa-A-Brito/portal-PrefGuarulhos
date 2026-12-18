# Evidências de acervo e recuperação

Síntese de decisões e operações relevantes à preservação dos dados. Os relatos completos e os planos originais estão no [arquivo histórico](README.md#arquivo-histórico-permanente).

## Identidade e curadoria

A fonte canônica contém 34 identidades. A pesquisa da equipe tem 34 entradas, das quais duas correspondem à mesma identidade; a carga de pesquisa considera 33 identidades. A Primitiva Igreja do Rosário permanece entre os canônicos. A curadoria executável contém 14 ligações e nenhum fato aprovado para importação; fatos sem apoio documental não devem ser reintroduzidos.

O [relatório de identidades](../backend/reports/D1B-auditoria-preliminar-D1C.md) é entrada do gerador e a [auditoria editorial](../backend/reports/D1C-auditoria-editorial.md) é comparada pelos testes. Ambos permanecem integrais, assim como os JSON de decisões e exclusões.

## Sincronização e publicação

O plano de sincronização de 08/10/2026 registra 34 atualizações previstas e duas consolidações, sem aplicação comprovada no banco real. O artefato [patrimonios-sync-dry-run.json](../backend/reports/patrimonios-sync-dry-run.json) conserva os checksums daquela fotografia. O plano de publicação de 09/10/2026 também é uma simulação. Esses registros não autorizam repetir operações ou reutilizar hashes em um estado diferente.

O Poço Municipal permanece sujeito à restrição documental, sem publicação automática. As ressalvas de localização e identidade estão em [Sincronização](../backend/prisma/SYNC_PATRIMONIOS.md).

## Migrations e operação registrada

O original `reports/D2C4-deploy-real.md`, de 17/10/2026, registra aplicação da migration `20261016120000_add_regioes_numero_ordem`, após backup e verificação. Esse evento se limita à migration indicada: não comprova implantação atual do portal nem aplicação de migrations posteriores.

As trilhas padrão e da equipe permanecem separadas. O [registro protegido de linhagens](../backend/prisma/lineages/README.md) conserva as decisões e restrições de compatibilidade; os procedimentos atuais estão em [Banco de dados](../backend/docs/BANCO-DADOS.md).

## Recuperação

Snapshots, patches e planos em `backend/reports/` são entradas ou referências dos procedimentos de recuperação. Seus bytes, caminhos e hashes foram preservados. A existência de um plano tecnicamente revisado não comprova autorização ou aplicação. Antes de executar, confira destino, estado, backup e dependências conforme [Curadoria](../backend/docs/CURADORIA.md#recuperação-editorial-e-organização-editorial).

O Histórico de alterações implementado permite consulta por ADMIN e auditoria transacional das escritas da API. Não reconstrói ações anteriores à implementação e não substitui os arquivos de recuperação. Contrato: [Auditoria](../backend/docs/AUDITORIA.md).
