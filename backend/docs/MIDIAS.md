# Mídias e arquivos

Entrega, exclusão e recuperação de imagens, documentos e referências. Limites de tamanho e validações de upload estão em [Segurança](SEGURANCA.md#uploads-e-mídia); a classe de quota de upload, no mesmo guia.

## Entrega e autorização

As URLs `/uploads/patrimonios/<arquivo>` e `/uploads/referencias/<arquivo>` são mantidas e **não** usam `express.static`: compartilham a autorização das rotas `/api/uploads/imagens/<arquivo>` e `/api/uploads/documentos/<arquivo>`. Exposições e novidades usam `/uploads/exposicoes/` e `/uploads/novidades/`, com a mesma lógica por tipo.

- Cada requisição consulta o registro e o status associado. Se **qualquer** patrimônio vinculado estiver `PUBLICADO`, o arquivo é público; se for exclusivamente `RASCUNHO` ou `ARQUIVADO`, exige usuário ativo `ADMIN` ou `EDITOR`. Imagens de exposições e novidades são públicas somente quando há ao menos um registro `PUBLICADO` vinculado.
- Sem autenticação: 401; autenticado sem papel permitido: 403; token inválido ou conta desativada: 401 (inclusive para mídia publicada). Arquivo sem registro ou ausente no disco: 404. Falha de banco não vira "visitante" nem "arquivo ausente".
- Nomes não podem ter separadores, pontos intermediários ou subpastas; extensões são limitadas por tipo; *symlinks* e *junctions* que escapem da pasta autorizada são recusados; a leitura usa o descritor conferido.
- Cabeçalhos: `Content-Type` e `X-Content-Type-Options: nosniff` preservados; referências saem como `Content-Disposition: attachment`; todas as mídias recebem `Cache-Control: private, no-store` e `Vary: Authorization`, inclusive as publicadas, para evitar reaproveitamento após arquivamento. Há suporte a `HEAD`.
- Os arquivos de pesquisa em `/arquivos/patrimonios/<arquivo>` (`PATRIMONIOS_IMAGE_ROUTE`) são estáticos e públicos; `seed:pesquisa` grava a URL completa com `PATRIMONIOS_PUBLIC_BASE_URL`.

## Quem pode alterar

`ADMIN` altera mídias em qualquer status; `EDITOR`, apenas em rascunhos (conforme as regras do serviço). A exclusão exige `ADMIN`. URLs externas não são movidas nem apagadas.

## Limpeza e exclusão com quarentena

1. Falha na validação de metadados ou na criação da mídia: tenta-se apagar o upload recém-gravado; se a limpeza falhar, o erro original é propagado e a pendência é registrada em log.
2. Exclusão de imagem/documento local: depois dos locks, o arquivo é movido para `UPLOAD_ROOT/.quarentena` com nome único (contém um UUID da operação e o nome original). A pasta **não é servida**. Excluir o registro e gravar a auditoria pertencem à mesma transação; apenas depois do *commit* a cópia privada é apagada.
3. Se o banco falhar, o serviço tenta restaurar o arquivo sem sobrescrever um arquivo já existente e propaga o erro original. Se a restauração falhar, o log registra `restaurar_quarentena` com modelo, mídia, patrimônio, URL e caminhos.
4. Se só a limpeza final falhar, o registro já foi excluído: a resposta continua HTTP 200 com `arquivoRemovido: false` e o log registra `limpar_quarentena` e `registroExcluido: true`. **Não repita o `DELETE`**: o registro já não existe.
5. Arquivos compartilhados por mais de um vínculo são preservados; URLs externas e caminhos inválidos não são removidos. A quarentena fica sob a raiz do arquivo original para preservar `rename` no mesmo volume.

### Recuperação operacional

Confira o estado atual do registro (modelo e ID) e os dois caminhos do log. Se o registro ainda existe, restaure o arquivo ao caminho original, preservando qualquer arquivo já presente para conferência. Se foi excluído, remova somente a cópia correspondente da quarentena. Uma restauração pode ter copiado e falhado só na limpeza: confira ambos os arquivos antes de agir. Banco e disco **não formam transação atômica**: uma interrupção entre as etapas pode deixar arquivos na quarentena sem log; não há limpeza automática por idade nem *retry* em segundo plano. Inclua a quarentena nos procedimentos de backup e inspeção. Os logs de recuperação usam as raízes configuradas (`midia` = `UPLOAD_ROOT`; `legado` = `UPLOAD_DIR`), nunca uma raiz vinda do log.

## Armazenamento

`UPLOAD_ROOT` (padrão `uploads`) é a raiz das mídias; em produção, aponte para o volume incluído no backup. `UPLOAD_DIR` é a pasta legada de imagens de patrimônios. No Docker, `uploads_data` monta `/app/uploads`.

## Testes

`midiaPublica.test.js` (permissões, cache, *traversal*, *junction*, erros de *stream*) e `midiaArquivos.test.js` usam diretórios temporários e Prisma simulado; as integrações PostgreSQL exigem banco exclusivo ([Qualidade](../../docs/QUALIDADE.md)). O ensaio `npm run test:uploads:e2e` verifica criação, leitura e exclusão por Nginx, ausência de cache longo e limites de 10 MB em ambiente isolado.
