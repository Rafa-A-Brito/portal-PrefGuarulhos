# Patrimônios: consulta, administração e classificações

Contrato de consulta pública, administração de patrimônios e dos atributos que os qualificam (região, situação de conservação, status de visitação e raio de proteção do entorno). A fonte de verdade dos contratos é o OpenAPI (`/api/docs`, `backend/src/docs/`); este guia explica o comportamento e os fluxos.

Relacionados: [Autenticação](AUTENTICACAO.md) (perfis), [Mídias](MIDIAS.md) (imagens e documentos), [Auditoria](AUDITORIA.md), [Curadoria e cargas](CURADORIA.md).

## Consulta pública

```http
GET /api/patrimonios
GET /api/patrimonios/:slug
```

Parâmetros da listagem (esquema estrito: parâmetros desconhecidos são recusados): `busca` (até 200 caracteres), `categoria` (nome ou slug da categoria principal **ou** adicional), `situacao`, `bairro`, `regiao` (slug), `numeroExibicao`, `pagina` (padrão 1) e `limite` (padrão 20, máximo 100). A busca combina com os demais filtros (AND) e inclui nomes de categorias e título/texto das seções.

- Apenas patrimônios `PUBLICADO` são retornados; o parâmetro `status` **não** é aceito na consulta pública. Itens `ARQUIVADO` e `RASCUNHO` retornam 404 no detalhe.
- Ordem editorial por `ordemExibicao` (nulos por último), depois nome e ID.
- O detalhe retorna seções (`PatrimonioDetalhe`), fatos e ligações ordenados, número e ordem de exibição, imagens (com a capa em `principal`), documentos/referências, localização (coordenadas Decimal como *string*), `categoria` como objeto, `regiao`, `situacao`, `statusVisitacao`, `motivoRestricao`, `previsaoReabertura` e `raioProtecaoEntornoMetros`. Ligações públicas apontam apenas para destinos publicados.
- Resposta com envelope `{ success: true, data: ... }`; a lista traz `itens` e `paginacao`.
- Outras consultas públicas: `GET /api/categorias`, `GET /api/regioes`, `GET /api/exposicoes`, `GET /api/novidades`.

Exemplo: `GET /api/patrimonios?busca=igreja&categoria=Religioso&bairro=Centro&pagina=1&limite=20`.

## Administração

Os endpoints exigem autenticação e perfil `ADMIN` ou `EDITOR` (matriz em [Autenticação](AUTENTICACAO.md#perfis-e-permissões)). Passo a passo no Swagger (`/api/docs`) ou Postman (importe `/api/docs.json`):

1. `POST /api/auth/login`; copie `data.token` para **Authorize** (Postman: *Bearer Token*).
2. `POST /api/admin/patrimonios` cria um **rascunho** (informe o `categoriaId` real do seu banco; cada banco gera seus próprios UUIDs). Para listar categorias use `GET /api/categorias`.
3. `GET /api/admin/patrimonios` aceita os mesmos filtros da consulta pública mais `status` (`RASCUNHO`, `PUBLICADO`, `ARQUIVADO`). `GET /api/admin/patrimonios/:id` devolve dados de edição e mídias em qualquer status.
4. `PATCH /api/admin/patrimonios/:id` edita campos.
5. `ADMIN`: `PATCH .../:id/publicar` e `PATCH .../:id/arquivar` (corpo vazio ou `{}`).

> **Atenção:** *Try it out* em `POST`/`PATCH` executa ações reais no banco configurado. Confira o destino antes de criar contas, patrimônios ou trocar senhas.

### Regras de edição (`PATCH`)

- Campos omitidos são preservados; o *slug* não é editável. Corpos vazios, campos desconhecidos, `status`, autoria, IDs, datas e mídias são recusados. Categoria inexistente retorna 400; UUID inválido, 400; patrimônio inexistente, 404; sem autenticação, 401.
- **Localização:** se já existe, pode-se enviar só `{"localizacao":{"bairro":"Novo bairro"}}`; se não existe, exige-se ao menos `endereco` e `bairro` (`cidade` e `uf` assumem Guarulhos/SP). O estado final deve ter **ambas as coordenadas ou nenhuma**.
- `categoriasAdicionais`: até 6 UUIDs distintos, sem repetir a principal.
- `detalhes` substitui o conjunto de seções quando enviado; `[]` remove e omitir preserva. Cada item aceita `id` existente opcional, `titulo`, `texto` e `icone`; a posição no array determina a ordem. Limites: 40 itens, 20.000 caracteres por texto e 80.000 bytes no conjunto. A escrita exige `detalhesVersao`, SHA-256 retornado pelo detalhe administrativo; versão divergente retorna 409 `DETALHES_CONFLICT`. Fatos e ligações são alterados pelas rotas dedicadas, inclusive `PATCH .../ordem`, e não por arrays no PATCH do patrimônio.
- `numeroExibicao` e `ordemExibicao` são opcionais e anuláveis; somente o número é único. A ordem aceita zero e pode se repetir. Na criação, `descricao` e `descricaoResumida` são obrigatórias. No PATCH, podem ser omitidas, mas não aceitam null ou texto vazio; `historia` e `importanciaCultural` aceitam null.
- A publicação valida também a pesquisa e a numeração. Descrição e resumo são **campos manuais independentes**.
- `EDITOR` consulta todos os status, mas edita apenas rascunhos e recebe 403 ao publicar ou arquivar. `ADMIN` edita qualquer status. Edições gravam `updatedBy`.

### Publicar e arquivar

Publicar define `PUBLICADO`, atualiza `publicadoEm` e limpa `arquivadoEm`; arquivar preserva a publicação anterior e as mídias, tira o item da listagem pública (detalhe público passa a 404) e mantém o registro na administração. Repetir a transição no mesmo status **não** altera datas nem autoria.

## Regiões

Região é uma **entidade de referência** (`RegiaoPatrimonio`: `nome`, `slug` único e imutável, `descricao`, `ativo`) ligada diretamente ao patrimônio por `regiaoId`; **não** pertence à localização e não afeta endereço, coordenadas, geocodificação, mapa ou rota. O catálogo é administrado em `POST/PATCH /api/admin/regioes` (somente `ADMIN`); `GET /api/admin/regioes` (lista com `busca`, `ativo`, paginação) e `GET /api/regioes` (públicas ativas). Região não é requisito para publicação.

O enum territorial da trilha da equipe é um legado físico preservado; o contrato atual utiliza `RegiaoPatrimonio`. Consulte [Banco de dados](BANCO-DADOS.md#duas-trilhas-de-migrations) antes de qualquer reconciliação.

## Situação de conservação

`situacao`: `PRESERVADO`, `EM_RESTAURACAO`, `NECESSITA_RESTAURACAO`, `EM_RUINAS`, `DEMOLIDO` (permite manter bens perdidos como registros históricos) e `NAO_INFORMADO` (padrão). É independente do status de publicação e do de visitação.

## Status de visitação

Informado pelo editor, independente de `situacao` e de `status`. Não há dedução automática nem reabertura automática quando a previsão chega; um patrimônio publicado e fechado continua visível.

| Campo | Regra |
| --- | --- |
| `statusVisitacao` | `ABERTO`, `ACESSO_PARCIAL`, `TEMPORARIAMENTE_FECHADO`, `SEM_VISITACAO_PUBLICA` ou `NAO_INFORMADO` (padrão) |
| `motivoRestricao` | Texto simples com *trim*, 1 a 2000 caracteres, opcional e anulável; marcação é texto literal |
| `previsaoReabertura` | Dia real `YYYY-MM-DD` (anos 0001–9999), opcional e anulável; `DATE` no banco; a API retorna só o dia, sem fuso |

No `PATCH`, omitidos são preservados e `null` limpa cada campo opcional. Ao informar `ABERTO` ou `NAO_INFORMADO`, motivo e previsão são limpos na mesma escrita. Os três campos constam das respostas administrativas e de `GET /api/patrimonios` e `/:slug`. Migration aditiva `20261116120000_add_status_visitacao`, com cópia na trilha da equipe. Nenhuma visitação confirmada foi atribuída a patrimônio real pelas cargas.

```json
{ "statusVisitacao": "TEMPORARIAMENTE_FECHADO", "motivoRestricao": "Fechado por reforma do telhado.", "previsaoReabertura": "2027-03-15" }
```

## Raio de proteção do entorno

`raioProtecaoEntornoMetros` é opcional e **documental**, em metros: `DECIMAL(12,3)`, de 0,001 a 999.999.999,999, até três casas decimais. A API exige número JSON finito (não converte *strings*). Criação sem o campo ou com `null` inicia sem raio; no `PATCH`, omitido preserva e `null` remove. O detalhe público e o administrativo retornam número ou `null`; as listagens mantêm seu contrato. Migration `20261118120000_add_raio_protecao_entorno`. **Nenhum raio oficial foi atribuído aos patrimônios reais**; a fonte canônica pode fornecê-lo mediante revisão do manifesto editorial. A demonstração em memória inclui 100 m em `espaco-imaginario-1-demo`. Interface: [Arquitetura do frontend](../../frontend/docs/ARQUITETURA.md#mapa).

## Exposições e novidades

`GET /api/exposicoes` e `/api/novidades` retornam conteúdo publicado. Na administração (`/api/admin/exposicoes`, `/api/admin/novidades`): `ADMIN` e `EDITOR` listam, criam e editam; `ADMIN` publica, arquiva e exclui. Imagens enviadas por multipart no campo de imagem; a mídia só é pública quando há ao menos um registro publicado vinculado ([Mídias](MIDIAS.md)). O importador `scripts/import-novidades.js` segue o procedimento de [Curadoria](CURADORIA.md).

## Testes

`npm test` cobre schemas, serviços, rotas HTTP, permissões e o contrato Swagger com Prisma simulado (não comprova persistência nem *locks*). A integração PostgreSQL (persistência, localização, publicação concorrente, repetição sem novas datas, arquivamento, republicação e visibilidade) exige banco exclusivo com `TEST_DATABASE_URL` e `TEST_DATABASE_EXCLUSIVE=1`; sem elas, os testes são ignorados explicitamente. Validadores dedicados: `test:postgres`, `test:visitacao:postgres`, `validate-raio-postgres.js` ([Qualidade](../../docs/QUALIDADE.md)).
