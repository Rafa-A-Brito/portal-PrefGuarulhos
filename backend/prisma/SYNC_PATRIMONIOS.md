# Saneamento e sincronização de patrimônios

A fonte canônica é `patrimonioSeedData.js`: 34 patrimônios, com textos, localizações, detalhes e imagens locais. O nome deste guia é preservado porque sua referência participa do hash verificado da fonte canônica.

A aplicação exige o hash da simulação. Consolidação e arquivamento de legados exigem `--consolidate-legacy` explícito na simulação e na aplicação, com revisão própria. Procedimentos relacionados: [Curadoria](../docs/CURADORIA.md#sincronização-canônica---sync-patrimonios) e [Banco de dados](../docs/BANCO-DADOS.md).

## Operação

Execute no diretório backend:

~~~sh
node prisma/import-patrimonios.js --sync-patrimonios --dry-run
node prisma/import-patrimonios.js --sync-patrimonios --dry-run --json
~~~

O modo sync é exclusivo: não pode ser combinado com backfills nem com `--status`. Cidade e UF são opcionais, com padrões Guarulhos/SP quando aplicáveis.

O dry-run usa transação PostgreSQL READ ONLY, snapshot RepeatableRead e verifica current_database(). Não escreve arquivos de upload nem registros. O JSON exibe cada campo, seu valor atual e seu valor proposto, além das relações a incorporar e duplicados a arquivar. Autor é opcional no dry-run; se informado, deve ser ADMIN/EDITOR ativo.

O sync exige registros canônicos existentes. Procura a união dos candidatos por slug da fonte, aliases estáveis auditados; nome isolado não prova identidade. Ausência ou ambiguidade bloqueia o lote; ele nunca cria um terceiro patrimônio para resolver identidade duvidosa.

Após autorização, revisão do diff, conferência de destino e backup externo:

~~~sh
pg_dump --format=custom --file=portal_pre_sync.dump
node prisma/import-patrimonios.js --sync-patrimonios --apply --confirm-db=NOME_DO_BANCO --created-by-email=EMAIL_DO_RESPONSAVEL --expected-state-hash=HASH_REVISADO
~~~

Forneça a conexão de backup por variáveis `PG*` privadas. O backup, seu teste de restauração e a revisão são pré-condições operacionais, não automatizadas pelo script. As evidências disponíveis não comprovam a aplicação em banco real.

## Garantias e relações

- O lote inteiro é validado antes de qualquer escrita. Erros e conflitos impedem o apply completo.
- Apply confirma o banco da URL e o banco conectado, exige autor ativo e usa transação Serializable, advisory lock 6062026 (compartilhado com os importadores) e bloqueio das linhas de patrimônio. Uma falha de serialização aborta; nova tentativa exige revisão e autorização, sem retry oculto.
- IDs, slugs, status, publicadoEm, createdBy e updatedBy dos canônicos são preservados. updatedAt pode avançar quando os campos saneados mudam.
- Somente campos definidos pela fonte são comparados/atualizados; cidade/uf seguem os defaults de compatibilidade. Complemento omitido é preservado. Coordenadas Decimal são comparadas como números.
- Localização é criada/atualizada por upsert. Detalhes conhecidos são corrigidos por título normalizado, preservando IDs e detalhes editoriais de títulos adicionais. Títulos repetidos são consolidados. A fonte revisada prevalece sobre versões antigas do mesmo título.
- Imagens são reconciliadas por URL, preservando capa e metadados existentes. Apenas arquivos locais permitidos são copiados, com hash, cópia exclusiva e validação contra links simbólicos. Não há download.
- Documentos são incorporados por URL/título/tipo; categorias adicionais são unidas. Uma categoria que virou principal deixa de ser adicional.
- Relações de rota são movidas ao canônico; quando a rota já contém o canônico, somente a associação redundante é consolidada. A ordem da associação canônica é preservada.
- Casa José Maurício recebe Casarão da Nossa História; o slug legado de Albertis recebe Casarão do Sítio Ponte Alta. Os duplicados passam a ARQUIVADO com arquivadoEm, sem exclusão física. Localizações e mídias originais permanecem nos arquivos, além das incorporações ao canônico.
- Cada operação registra AuditLog com os snapshots anteriores do canônico e duplicado e o diff aplicado, incluindo detalhes e vínculos consolidados.
- A compensação de arquivos após rollback retoma o advisory lock e verifica referências no banco: só remove arquivos criados pela tentativa, sem referências, com inode e hash preservados. Arquivos já reutilizados ficam disponíveis; falhas de compensação são reportadas.
- O Poço Municipal deve estar em RASCUNHO. Se estiver publicado ou arquivado, o lote informa conflito para revisão editorial e não muda o status. A importação normal também recusa sua publicação automática.
- Uma segunda execução sobre a mesma fonte e estado resulta em zero mudanças.

## Pesquisa e incertezas

A fonte canônica conserva as ressalvas documentais de endereço e identidade. Pontos territoriais aproximados não devem ser apresentados como localização exata do imóvel.

- Casa José Maurício: construção em 1925 nas fontes municipais e 1937 na AAPAH; número adotado 150, com divergência operacional de 207 registrada. Fonte: https://aapah.org.br/patrimonio/casa-jose-mauricio/ e https://portaleducacao.guarulhos.sp.gov.br/siseduc/portal/site/detalhar/conteudo/6646/
- Carbonell: fontes apontam 1917 e 02/04/1925. Não se afirma 1923. Rua Força Pública, 292; coordenadas são referência aproximada do logradouro. Fonte: https://teses.usp.br/teses/disponiveis/8/8136/tde-04022010-100806/publico/NILTON_OLIVEIRA_GAMA.pdf
- Albertis/Ponte Alta: identidade consolidada; endereço e coordenadas são históricos/aproximados. Fonte consultada: https://aapah.org.br/casarao-da-decada-de-1940/
- Poço Municipal: identificação e ponto exatos ainda dependem de inventário/Arquivo Histórico; permanece rascunho. Contexto: https://aapah.org.br/entre-o-poco-e-o-cano-a-agua-que-nao-subia-a-quebrada/
- Parque Ecológico: cidade São Paulo identifica o acesso do Núcleo Engenheiro Goulart; a relação territorial com Guarulhos está descrita. Fonte indicada: https://semil.sp.gov.br/sma/parques-urbanos/
- Primitiva Igreja: coordenadas representam o sítio de memória. A imagem local da fonte canônica e os arquivos de origem devem ser preservados. O placeholder patrimonio_sem_imagem.png continua disponível para fallback; não foi fabricada fotografia histórica.

A adoção de novos endereços ou identidades exige revisão documental; as fontes citadas não substituem inventário oficial.

## Validação e evidências

A sincronização dispõe de testes em `backend/test/syncPatrimonios.test.js` e de integração em banco exclusivo. O artefato [patrimonios-sync-dry-run.json](../reports/patrimonios-sync-dry-run.json) conserva o plano e os checksums históricos; a aplicação no banco real não está comprovada. Procedimentos atuais: [Curadoria](../docs/CURADORIA.md) e [Qualidade](../../docs/QUALIDADE.md).
