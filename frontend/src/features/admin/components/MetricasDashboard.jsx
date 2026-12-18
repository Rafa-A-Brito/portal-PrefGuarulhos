import { useEffect, useId, useRef, useState } from "react";
import {
  BarChart,
  Bar,
  Cell,
  LabelList,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  ArrowPathIcon,
  BuildingLibraryIcon,
  CalendarDaysIcon,
  ChartBarIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  ExclamationTriangleIcon,
  FunnelIcon,
  InformationCircleIcon,
  MagnifyingGlassIcon,
  MapPinIcon,
  PresentationChartLineIcon,
  TableCellsIcon,
} from "@heroicons/react/24/outline";
import {
  Card,
  CardHeader,
  CardDescription,
  CardContent,
} from "../../../components/ui/Card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "../../../components/ui/Chart";
import {
  buscarMetricasDashboard,
  buscarPatrimoniosMetricas,
} from "../../../services/dashboardApi";
import { listarRegioesAdmin } from "../../../services/regioesApi";
import {
  diaPaulista,
  periodoInicial,
  validarPeriodo,
  validarMetricas,
  serieComLacunas,
  serieSegura,
  quantidadeExata,
  quantidadeGrafica,
  formatarDia,
} from "../metricasDashboard";
import styles from "./MetricasDashboard.module.css";

const DIA_MS = 86400000;
// Cores institucionais (BRANDING.md): navy, azul escurecido, verde escurecido e cinza neutro.
// Recharts não resolve var() em atributos SVG, por isso os hex espelham os tokens de global.css.
const COR = {
  serie: "#2b255c", // --navy
  ranking: "#2b7fb3", // --indigo
  regiao: "#158534", // --accent-dark
  atenuada: "#7b8494", // neutro: região inativa / patrimônio não publicado
};
const EIXO = { fontSize: 11, fill: "#525d70" };
const formatoGeracao = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  dateStyle: "short",
  timeStyle: "short",
});
const numero = (n) => n.toLocaleString("pt-BR");
const regioes = (busca, signal) =>
  listarRegioesAdmin(
    { ...(busca && { busca }), pagina: 1, limite: 20 },
    signal,
  );
const naoPublicado = (i) =>
  Boolean(i.status) && String(i.status).toUpperCase() !== "PUBLICADO";
const atenuado = (i) => i.ativo === false || naoPublicado(i);
const rotuloCurto = (nome) => (nome.length > 18 ? `${nome.slice(0, 17)}…` : nome);
const nomeExibido = (i) =>
  `${i.nome}${i.ativo === false ? " (inativa)" : ""}${naoPublicado(i) ? ` (${i.status})` : ""}`;

/* ---------- Filtros ---------- */

function FiltroCadastro({
  nome,
  icone: Icone,
  valor,
  mudar,
  buscar,
  semRegiao = false,
}) {
  const id = useId(),
    controller = useRef();
  const [busca, setBusca] = useState("");
  const [estado, setEstado] = useState({
    itens: [],
    carregando: false,
    erro: "",
    buscou: false,
  });
  useEffect(() => () => controller.current?.abort(), []);
  async function pesquisar() {
    controller.current?.abort();
    const atual = new AbortController();
    controller.current = atual;
    setEstado((e) => ({ ...e, carregando: true, erro: "" }));
    try {
      const result = await buscar(busca.trim(), atual.signal);
      if (atual.signal.aborted) return;
      setEstado((e) => ({
        itens: [
          ...e.itens.filter(
            (i) => i.id === valor && !result.itens.some((n) => n.id === valor),
          ),
          ...result.itens,
        ],
        carregando: false,
        erro: "",
        buscou: true,
      }));
    } catch {
      if (!atual.signal.aborted)
        setEstado((e) => ({
          ...e,
          carregando: false,
          erro: `Não foi possível buscar ${nome.toLowerCase()}. Tente novamente.`,
        }));
    }
  }
  function escolher(novo) {
    const item = estado.itens.find((i) => i.id === novo);
    mudar(novo, novo === "sem-regiao" ? "Somente sem região" : (item?.nome ?? ""));
  }
  return (
    <div
      className={styles.filtroCadastro}
      role="group"
      aria-labelledby={`${id}-titulo`}
    >
      <h4 id={`${id}-titulo`} className={styles.filtroTitulo}>
        <Icone width={18} height={18} aria-hidden="true" />
        {nome}
      </h4>
      <label htmlFor={`${id}-busca`}>Buscar {nome.toLowerCase()}</label>
      <div className={styles.busca}>
        <input
          id={`${id}-busca`}
          type="search"
          maxLength={100}
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Nome ou parte do nome"
        />
        <button
          type="button"
          className={styles.botao}
          disabled={estado.carregando}
          onClick={pesquisar}
        >
          <MagnifyingGlassIcon width={18} height={18} aria-hidden="true" />
          Buscar {nome.toLowerCase()}
        </button>
      </div>
      <label htmlFor={id}>{nome} (opcional)</label>
      <select id={id} value={valor} onChange={(e) => escolher(e.target.value)}>
        <option value="">Todos</option>
        {semRegiao && <option value="sem-regiao">Somente sem região</option>}
        {estado.itens.map((i) => (
          <option key={i.id} value={i.id}>
            {i.nome}
            {i.ativo === false
              ? " (inativa)"
              : i.status
                ? ` (${i.status})`
                : ""}
          </option>
        ))}
      </select>
      <small>
        Até 20 opções por busca; refine o nome para encontrar outras.
      </small>
      {estado.carregando && <p role="status">Buscando opções…</p>}
      {estado.erro && <p role="alert">{estado.erro}</p>}
      {estado.buscou && estado.itens.length === 0 && (
        <p>Nenhuma opção encontrada.</p>
      )}
    </div>
  );
}

/* ---------- Indicadores e notas de leitura ---------- */

function Indicador({ icone: Icone, rotulo, valor, nota, cor }) {
  return (
    <div className={styles.kpi} data-cor={cor}>
      <span className={styles.kpiIcone} aria-hidden="true">
        <Icone />
      </span>
      <dt>{rotulo}</dt>
      <dd className={styles.kpiValor}>{valor}</dd>
      <dd className={styles.kpiNota}>{nota}</dd>
    </div>
  );
}

const ESTADOS_COBERTURA = {
  FORA_DA_RETENCAO: "Fora da retenção",
  DISPONIVEL_NAS_SONDAS: "Disponível nas sondas",
  SEM_OBSERVACAO: "Sem observação",
  PARCIAL: "Cobertura parcial",
};

function NotasLeitura({ meta, hoje, favoritos }) {
  const tituloLeitura = useId();
  const sondagem = meta.cobertura === "SONDAGEM_5_MIN";
  const r = sondagem ? meta.observacao.resumo : null;
  const incompletas = r ? r.desativadas + r.falhas + r.desconhecidas : 0;
  const corte = /^\d{4}-\d{2}-\d{2}$/.test(meta.inicioDisponivel ?? "")
    ? meta.inicioDisponivel
    : null;
  const dias = (Date.parse(meta.fim) - Date.parse(meta.inicio)) / DIA_MS + 1;
  return (
    <aside className={styles.leitura} aria-labelledby={tituloLeitura}>
      <h3 id={tituloLeitura}>
        <InformationCircleIcon width={20} height={20} aria-hidden="true" />
        Como ler estes números
      </h3>
      <ul>
        <li>
          <strong>Unidade:</strong> uma visualização por credencial diária,
          patrimônio e dia (repetições no mesmo dia contam uma vez). Não
          representa visitantes únicos, visitas presenciais, satisfação ou
          popularidade absoluta.
        </li>
        <li>
          <strong>Período consultado:</strong>{" "}
          {formatarDia(meta.inicio)} a {formatarDia(meta.fim)} (inclusivo),{" "}
          {dias} {dias === 1 ? "dia" : "dias"} · America/Sao_Paulo. Gerado em{" "}
          <time dateTime={meta.geradoEm}>
            {formatoGeracao.format(new Date(meta.geradoEm))}
          </time>
          .
        </li>
        {meta.inicio <= hoje && meta.fim >= hoje && (
          <li>
            <strong>Dia parcial:</strong> Dia {formatarDia(hoje)} parcial na
            geração destes dados.
          </li>
        )}
        {corte && (
          <li>
            <strong>Retenção:</strong> dados anteriores a {formatarDia(corte)}{" "}
            indisponíveis.
          </li>
        )}
        <li>
          <strong>Participação opcional:</strong> ausência de eventos não
          comprova zero visitantes.
        </li>
        {sondagem ? (
          <li>
            <strong>Cobertura:</strong> sondagem a cada cinco minutos; não
            comprova entrega de todos os eventos nem audiência humana.
            {incompletas > 0 && (
              <>
                {" "}
                Em {incompletas} de {r.esperadas} janelas encerradas a sondagem
                indicou coleta desativada, falha ou falta de observação; lacunas
                podem refletir isso, não ausência de visitas.
              </>
            )}
          </li>
        ) : (
          <li className={styles.alerta}>
            <ExclamationTriangleIcon
              width={18}
              height={18}
              aria-hidden="true"
            />
            <span>
              {meta.cobertura === "NAO_INSTRUMENTADA"
                ? "Cobertura não instrumentada: não é possível certificar dias completos ou interpretar ausência como zero visitas."
                : "Cobertura não reconhecida: consulte a equipe responsável antes de interpretar lacunas."}
            </span>
          </li>
        )}
        {favoritos?.disponivel === false && (
          <li>Favoritos globais indisponíveis nesta fase.</li>
        )}
      </ul>
    </aside>
  );
}

function Metodologia({ meta }) {
  const sondagem = meta.cobertura === "SONDAGEM_5_MIN";
  const o = sondagem ? meta.observacao : null;
  const r = o?.resumo;
  const corte = /^\d{4}-\d{2}-\d{2}$/.test(meta.inicioDisponivel ?? "")
    ? meta.inicioDisponivel
    : null;
  return (
    <details className={styles.metodologia}>
      <summary>
        <InformationCircleIcon width={20} height={20} aria-hidden="true" />
        Metodologia e cobertura operacional
      </summary>
      <div className={styles.metodologiaCorpo}>
        <h4>Regras de contagem</h4>
        <ul>
          <li>
            Região de referência: cadastro atual do patrimônio, não localização
            do visitante.
          </li>
          {meta.elegibilidade === "PUBLICADO_CANONICO_NA_ACEITACAO" && (
            <li>
              Só entram patrimônios canônicos publicados no momento do
              registro; o histórico permanece após arquivamento e o ranking
              mostra o status atual.
            </li>
          )}
          {!corte && sondagem && <li>Nenhum corte de retenção registrado.</li>}
        </ul>
        {sondagem && (
          <>
            <h4>Cobertura operacional</h4>
            <p>
              Janelas encerradas: {r.esperadas}; disponíveis: {r.disponiveis};
              coleta desativada: {r.desativadas}; falhas: {r.falhas}; sem
              observação: {r.desconhecidas}.
            </p>
            <p>
              Início da observação:{" "}
              {formatarDia(diaPaulista(new Date(o.inicioObservacao)))}. Início
              da coleta não certificado.
            </p>
            <div
              className={styles.tabelaWrap}
              tabIndex={0}
              role="region"
              aria-label="Tabela: cobertura diária"
            >
              <table className={styles.tabelaLarga}>
                <caption>
                  Cobertura diária · sondagens operacionais, janelas encerradas
                  de cinco minutos
                </caption>
                <thead>
                  <tr>
                    {[
                      "Dia",
                      "Estado",
                      "Esperadas",
                      "Disponíveis",
                      "Desativadas",
                      "Falhas",
                      "Sem observação",
                    ].map((n) => (
                      <th key={n} scope="col">
                        {n}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {o.porDia.map((d) => (
                    <tr key={d.data}>
                      <th scope="row">
                        {formatarDia(d.data)}
                        {d.parcial ? " (parcial)" : ""}
                      </th>
                      <td>{ESTADOS_COBERTURA[d.estado]}</td>
                      {[
                        "esperadas",
                        "disponiveis",
                        "desativadas",
                        "falhas",
                        "desconhecidas",
                      ].map((k) => (
                        <td key={k}>{d[k]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </details>
  );
}

/* ---------- Gráficos e tabelas ---------- */

function Painel({ titulo, descricao, icone: Icone, className = "", children }) {
  const id = useId();
  return (
    <Card aria-labelledby={id} className={`${styles.painel} ${className}`}>
      <CardHeader>
        <div className={styles.painelCab}>
          <span className={styles.painelIcone} aria-hidden="true">
            <Icone />
          </span>
          <div>
            <h3 id={id} className={styles.painelTitulo}>
              {titulo}
            </h3>
            <CardDescription>{descricao}</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function Tabela({ titulo, itens, temporal = false, hoje }) {
  return (
    <div
      className={styles.tabelaWrap}
      tabIndex={0}
      role="region"
      aria-label={`Tabela: ${titulo}`}
    >
      <table>
        <caption>{titulo} — valores exatos</caption>
        <thead>
          <tr>
            <th scope="col">{temporal ? "Dia" : "Nome"}</th>
            <th scope="col">Visualizações registradas</th>
          </tr>
        </thead>
        <tbody>
          {itens.map((i) => (
            <tr key={i.id ?? i.data}>
              <th scope="row">
                {temporal
                  ? `${formatarDia(i.data)}${i.data === hoje ? " (parcial)" : ""}`
                  : i.nome}
                {!temporal && i.status && <small> · {i.status}</small>}
                {i.ativo === false && <small> · região inativa</small>}
              </th>
              <td>
                {i.quantidade === null
                  ? "Sem dado disponível"
                  : quantidadeExata(i.quantidade)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Tabela exata recolhível; abre sozinha quando o gráfico não representa os valores com precisão.
function ValoresExatos({ itens, ...tabela }) {
  const aberto = itens.length > 0 && !serieSegura(itens);
  return (
    <details className={styles.valores} open={aberto}>
      <summary>
        <TableCellsIcon width={18} height={18} aria-hidden="true" />
        Ver valores exatos
        <small>
          {itens.length} {itens.length === 1 ? "linha" : "linhas"}
        </small>
      </summary>
      <Tabela itens={itens} {...tabela} />
    </details>
  );
}

function TooltipMetricas({ temporal = false, hoje, ...props }) {
  const label =
    temporal && typeof props.label === "string"
      ? `${formatarDia(props.label)}${props.label === hoje ? " (parcial)" : ""}`
      : undefined;
  return (
    <div role="status" aria-live="polite" aria-atomic="true">
      <ChartTooltipContent {...props} label={label} />
    </div>
  );
}

function Grafico({
  itens,
  titulo,
  cor,
  temporal = false,
  hoje,
  vazio = "Nenhum item registrado neste recorte.",
}) {
  if (!itens.length) return <p className={styles.vazio}>{vazio}</p>;
  if (!serieSegura(itens))
    return (
      <p className={styles.aviso} role="note">
        <ExclamationTriangleIcon width={20} height={20} aria-hidden="true" />
        <span>
          Gráfico não exibido: há valores acima do limite numérico seguro.
          Consulte a tabela exata.
        </span>
      </p>
    );
  const data = itens.map((i) => ({
    ...i,
    nome: i.nome === undefined ? undefined : nomeExibido(i),
    quantidade: quantidadeGrafica(i.quantidade),
    rotulo: i.nome === undefined ? undefined : rotuloCurto(i.nome),
    atenuado: atenuado(i),
  }));
  const config = { quantidade: { label: "Visualizações registradas", color: cor } };
  const nomeAcessivel = `${titulo}. Gráfico interativo: use as setas do teclado para percorrer os valores. Os valores exatos estão na tabela.`;
  const altura = temporal ? 320 : Math.min(560, Math.max(220, itens.length * 34 + 56));
  const raio = itens.length > 90 ? 2 : 3;
  const ponto = ({ cx, cy, payload, index }) =>
    Number.isFinite(cx) && Number.isFinite(cy) ? (
      <circle
        key={payload.data}
        cx={cx}
        cy={cy}
        r={raio}
        fill={payload.data === hoje ? "#fff" : cor}
        stroke={cor}
        strokeWidth={2}
      />
    ) : (
      <g key={`vazio-${index}`} />
    );
  return (
    <div className={styles.alturaGrafico} style={{ height: altura }}>
      <ChartContainer
        config={config}
        role="group"
        aria-label={titulo}
        className={styles.grafico}
      >
        {temporal ? (
          <LineChart
            data={data}
            accessibilityLayer
            aria-label={nomeAcessivel}
            margin={{ left: 4, right: 16, top: 12, bottom: 4 }}
          >
            <CartesianGrid vertical={false} stroke="#e8ebf1" />
            <XAxis
              dataKey="data"
              minTickGap={28}
              tickFormatter={(v) => formatarDia(v).slice(0, 5)}
              tick={EIXO}
              tickLine={false}
            />
            <YAxis
              allowDecimals={false}
              width={60}
              tick={EIXO}
              tickFormatter={numero}
              axisLine={false}
              tickLine={false}
            />
            <ChartTooltip
              filterNull
              cursor={{ stroke: "#c5cad6" }}
              content={<TooltipMetricas temporal hoje={hoje} />}
            />
            <Line
              name="Visualizações registradas"
              type="linear"
              dataKey="quantidade"
              stroke={cor}
              strokeWidth={2}
              dot={ponto}
              activeDot={{ r: 5 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        ) : (
          <BarChart
            data={data}
            layout="vertical"
            accessibilityLayer
            aria-label={nomeAcessivel}
            margin={{ top: 4, right: 44, left: 0, bottom: 4 }}
          >
            <CartesianGrid horizontal={false} stroke="#e8ebf1" />
            <XAxis
              type="number"
              allowDecimals={false}
              tick={EIXO}
              tickFormatter={numero}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              type="category"
              dataKey="rotulo"
              interval={0}
              width={124}
              tick={EIXO}
              tickLine={false}
              axisLine={false}
            />
            <ChartTooltip
              cursor={{ fill: "#f0edf8" }}
              content={<TooltipMetricas />}
            />
            <Bar
              dataKey="quantidade"
              name="Visualizações registradas"
              barSize={18}
              radius={[0, 4, 4, 0]}
              isAnimationActive={false}
            >
              {data.map((d) => (
                <Cell key={d.id} fill={d.atenuado ? COR.atenuada : cor} />
              ))}
              {/* Rótulos só quando cabem; valores grandes ficam no eixo, no tooltip e na tabela exata. */}
              {data.every((d) => d.quantidade < 1e7) && (
                <LabelList
                  dataKey="quantidade"
                  position="right"
                  formatter={numero}
                  fontSize={11}
                  fill="#252638"
                />
              )}
            </Bar>
          </BarChart>
        )}
      </ChartContainer>
    </div>
  );
}

function Legenda({ itens }) {
  if (!itens.some(atenuado)) return null;
  const regiao = itens.some((i) => i.ativo === false);
  return (
    <p className={styles.legenda}>
      <i aria-hidden="true" />
      Barras cinzas: {regiao ? "região inativa" : "patrimônio não publicado (status atual)"}.
    </p>
  );
}

/* ---------- Estados ---------- */

function Esqueleto() {
  return (
    <div className={styles.esqueleto} aria-hidden="true">
      <div>
        <i />
        <i />
      </div>
      <i />
    </div>
  );
}

export default function MetricasDashboard() {
  const formId = useId();
  const paginacaoRef = useRef(null);
  const erroRef = useRef(null);
  const devolverFoco = useRef(false);
  const [form, setForm] = useState(() => ({
    ...periodoInicial(),
    patrimonioId: "",
    patrimonioNome: "",
    regiao: "",
    regiaoNome: "",
  }));
  const [consulta, setConsulta] = useState(() => ({
    ...periodoInicial(),
    pagina: 1,
    limite: 10,
  }));
  // Rótulos dos filtros aplicados (apenas exibição; nunca enviados à API).
  const [rotulos, setRotulos] = useState({ patrimonio: "", regiao: "" });
  const [tentativa, setTentativa] = useState(0);
  const [erroFiltro, setErroFiltro] = useState("");
  const [estado, setEstado] = useState({
    carregando: true,
    dados: null,
    erro: "",
  });
  useEffect(() => {
    const controller = new AbortController();
    buscarMetricasDashboard(consulta, controller.signal)
      .then((dados) => {
        if (controller.signal.aborted) return;
        const validado = validarMetricas(dados);
        if (
          validado.disponivel &&
          (validado.meta.inicio !== consulta.inicio ||
            validado.meta.fim !== consulta.fim ||
            validado.visualizacoes.porPatrimonio.paginacao.pagina !==
              consulta.pagina)
        )
          throw new Error();
        setEstado({ carregando: false, dados: validado, erro: "" });
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setEstado({
            carregando: false,
            dados: null,
            erro: "Não foi possível consultar as visualizações. Nenhum total foi estimado.",
          });
      });
    return () => controller.abort();
  }, [consulta, tentativa]);
  const carregar = (nova) => {
    setEstado({ carregando: true, dados: null, erro: "" });
    setConsulta(nova);
  };
  useEffect(() => {
    if (estado.carregando || !devolverFoco.current) return;
    devolverFoco.current = false;
    // A paginação sai da tela durante a consulta. Não rouba o foco caso a
    // pessoa já tenha voltado aos filtros enquanto aguardava.
    if (document.activeElement === document.body) {
      (paginacaoRef.current ?? erroRef.current)?.focus({ preventScroll: true });
    }
  }, [estado.carregando]);
  const paginar = (pagina) => {
    devolverFoco.current = true;
    carregar({ ...consulta, pagina });
  };
  function aplicar(e) {
    e.preventDefault();
    const erro = validarPeriodo(form);
    setErroFiltro(erro);
    if (erro) return;
    setRotulos({ patrimonio: form.patrimonioNome, regiao: form.regiaoNome });
    carregar({
      inicio: form.inicio,
      fim: form.fim,
      pagina: 1,
      limite: 10,
      ...(form.patrimonioId && { patrimonioId: form.patrimonioId }),
      ...(form.regiao === "sem-regiao"
        ? { semRegiao: "true" }
        : form.regiao
          ? { regiaoId: form.regiao }
          : {}),
    });
  }
  // Atalhos só editam o formulário; a consulta continua exigindo "Aplicar filtros".
  function atalho(dias) {
    const fim = diaPaulista();
    setForm((f) => ({
      ...f,
      fim,
      inicio: new Date(Date.parse(fim) - (dias - 1) * DIA_MS)
        .toISOString()
        .slice(0, 10),
    }));
  }
  const dados = estado.dados,
    v = dados?.visualizacoes;
  const hoje = dados?.meta
    ? diaPaulista(new Date(dados.meta.geradoEm))
    : diaPaulista();
  const serie = dados?.disponivel ? serieComLacunas(dados) : [];
  const semDado = serie.filter((i) => i.quantidade === null).length;
  const paginas = v
    ? Math.min(
        10000,
        Math.max(
          1,
          Math.ceil(
            v.porPatrimonio.paginacao.total / v.porPatrimonio.paginacao.limite,
          ),
        ),
      )
    : 1;
  const filtrosEscolhidos =
    Number(Boolean(form.patrimonioId)) + Number(Boolean(form.regiao));
  const pendente =
    form.inicio !== consulta.inicio ||
    form.fim !== consulta.fim ||
    form.patrimonioId !== (consulta.patrimonioId ?? "") ||
    form.regiao !==
      (consulta.semRegiao ? "sem-regiao" : (consulta.regiaoId ?? ""));
  const atualizar = () => {
    setEstado({ carregando: true, dados: null, erro: "" });
    setTentativa((t) => t + 1);
  };
  return (
    <div className={styles.conteudo}>
      <p className={styles.anuncio} aria-live="polite" aria-atomic="true">
        {dados?.disponivel && !estado.carregando
          ? `Consulta concluída. ${quantidadeExata(v.totalRegistrado)} visualizações registradas. Página ${consulta.pagina} de ${paginas}.`
          : ""}
      </p>
      <form
        onSubmit={aplicar}
        className={styles.formulario}
        aria-label="Filtros de visualizações"
      >
        <fieldset className={styles.periodo}>
          <legend>Período</legend>
          <div className={styles.datas}>
            <label>
              Data inicial
              <input
                type="date"
                required
                value={form.inicio}
                aria-describedby={erroFiltro ? `${formId}-erro` : undefined}
                onChange={(e) =>
                  setForm((f) => ({ ...f, inicio: e.target.value }))
                }
              />
            </label>
            <label>
              Data final
              <input
                type="date"
                required
                value={form.fim}
                aria-describedby={erroFiltro ? `${formId}-erro` : undefined}
                onChange={(e) =>
                  setForm((f) => ({ ...f, fim: e.target.value }))
                }
              />
            </label>
          </div>
          <div
            className={styles.atalhos}
            role="group"
            aria-label="Atalhos de período"
          >
            {[7, 30, 90].map((n) => (
              <button
                key={n}
                type="button"
                className={`${styles.botao} ${styles.atalho}`}
                aria-label={`Últimos ${n} dias`}
                onClick={() => atalho(n)}
              >
                {n} dias
              </button>
            ))}
          </div>
        </fieldset>
        <p className={styles.dica}>
          Datas inclusivas, até 366 dias, no fuso America/Sao_Paulo. Série
          diária. Use “Aplicar filtros” após editar; “Atualizar visualizações”
          repete a consulta já aplicada.
        </p>
        <details className={styles.opcionais}>
          <summary>
            <FunnelIcon width={20} height={20} aria-hidden="true" />
            Filtros avançados: patrimônio ou região
            {filtrosEscolhidos > 0 && (
              <span className={styles.contador}>
                {filtrosEscolhidos} selecionado
                {filtrosEscolhidos > 1 ? "s" : ""}
              </span>
            )}
          </summary>
          <div className={styles.filtros}>
            <FiltroCadastro
              nome="Patrimônio"
              icone={BuildingLibraryIcon}
              valor={form.patrimonioId}
              mudar={(patrimonioId, patrimonioNome) =>
                setForm((f) => ({ ...f, patrimonioId, patrimonioNome }))
              }
              buscar={buscarPatrimoniosMetricas}
            />
            <FiltroCadastro
              nome="Região"
              icone={MapPinIcon}
              valor={form.regiao}
              mudar={(regiao, regiaoNome) =>
                setForm((f) => ({ ...f, regiao, regiaoNome }))
              }
              buscar={regioes}
              semRegiao
            />
          </div>
        </details>
        {erroFiltro && (
          <p role="alert" id={`${formId}-erro`} className={styles.erroFiltro}>
            {erroFiltro}
          </p>
        )}
        <div className={styles.acoes}>
          <button
            type="submit"
            className={`${styles.botao} ${styles.primario}`}
            disabled={estado.carregando}
          >
            Aplicar filtros
          </button>
          <button
            type="button"
            className={styles.botao}
            disabled={estado.carregando}
            onClick={atualizar}
          >
            <ArrowPathIcon width={18} height={18} aria-hidden="true" />
            Atualizar visualizações
          </button>
          {pendente && (
            <span className={styles.pendente}>
              Há alterações ainda não aplicadas.
            </span>
          )}
        </div>
      </form>
      <p className={styles.aplicado}>
        <span className={styles.rotuloAplicado}>Consulta aplicada</span>
        <span className={styles.chip}>
          <CalendarDaysIcon width={16} height={16} aria-hidden="true" />
          {formatarDia(consulta.inicio)} a {formatarDia(consulta.fim)}
        </span>
        {consulta.patrimonioId && (
          <span className={styles.chip}>
            <BuildingLibraryIcon width={16} height={16} aria-hidden="true" />
            Patrimônio: {rotulos.patrimonio || "selecionado"}
          </span>
        )}
        {(consulta.regiaoId || consulta.semRegiao) && (
          <span className={styles.chip}>
            <MapPinIcon width={16} height={16} aria-hidden="true" />
            Região:{" "}
            {consulta.semRegiao
              ? "somente sem região"
              : rotulos.regiao || "selecionada"}
          </span>
        )}
      </p>
      {estado.carregando && (
        <>
          <div className={styles.estado} role="status">
            <span className={styles.giro} aria-hidden="true" />
            <p>Carregando visualizações…</p>
          </div>
          <Esqueleto />
        </>
      )}
      {estado.erro && (
        <div ref={erroRef} tabIndex={-1} role="alert" className={`${styles.estado} ${styles.estadoErro}`}>
          <ExclamationTriangleIcon
            className={styles.estadoIcone}
            aria-hidden="true"
          />
          <p>
            {estado.erro} Use “Atualizar visualizações” para tentar novamente.
          </p>
        </div>
      )}
      {dados?.disponivel === false && (
        <div role="status" className={styles.estado}>
          <InformationCircleIcon
            className={styles.estadoIcone}
            aria-hidden="true"
          />
          <div className={styles.estadoTexto}>
            <p>
              <strong>Métricas ainda não habilitadas</strong>
            </p>
            <p>
              A consulta está desativada neste ambiente. Isso não significa zero
              visualizações; nenhum total foi estimado.
            </p>
          </div>
        </div>
      )}
      {dados?.disponivel && (
        <>
          <dl className={styles.kpis}>
            <Indicador
              icone={EyeIcon}
              cor="navy"
              rotulo="Visualizações qualificadas"
              valor={quantidadeExata(v.totalRegistrado)}
              nota="Total registrado no período e filtros"
            />
            <Indicador
              icone={BuildingLibraryIcon}
              cor="azul"
              rotulo="Patrimônios visualizados"
              valor={numero(v.porPatrimonio.paginacao.total)}
              nota="Patrimônios distintos com registro no período e filtros, somando todas as páginas do ranking"
            />
          </dl>
          <NotasLeitura meta={dados.meta} hoje={hoje} favoritos={dados.favoritos} />
          {BigInt(v.totalRegistrado) === 0n ? (
            <div role="status" className={`${styles.estado} ${styles.vazioGeral}`}>
              <InformationCircleIcon
                className={styles.estadoIcone}
                aria-hidden="true"
              />
              <p>
                Nenhum evento registrado neste período e filtros. Isso não
                comprova ausência de visitas.
              </p>
            </div>
          ) : (
            <div className={styles.analises}>
              <Painel
                className={styles.largo}
                icone={PresentationChartLineIcon}
                titulo="Evolução temporal"
                descricao="Visualizações por dia. Lacunas representam dias sem dado disponível; não são preenchidas com zero. Use as setas no gráfico ou a tabela."
              >
                <Grafico
                  titulo="Série diária de visualizações"
                  itens={serie}
                  cor={COR.serie}
                  hoje={hoje}
                  temporal
                />
                {serieSegura(serie) && (
                  <p className={styles.legenda}>
                    {semDado > 0 && (
                      <span>
                        {semDado} de {serie.length} dias sem dado disponível,
                        exibidos como lacunas e não como zero.
                      </span>
                    )}
                    {serie.some((i) => i.data === hoje) && (
                      <span>
                        <i className={styles.pontoParcial} aria-hidden="true" />
                        Círculo vazio: dia parcial.
                      </span>
                    )}
                  </p>
                )}
                <ValoresExatos
                  titulo="Série diária"
                  itens={serie}
                  temporal
                  hoje={hoje}
                />
              </Painel>
              <Painel
                icone={ChartBarIcon}
                titulo="Patrimônios mais visualizados"
                descricao="Ranking da página atual. O total do período inclui todas as páginas."
              >
                <Grafico
                  titulo="Ranking de visualizações"
                  itens={v.porPatrimonio.itens}
                  cor={COR.ranking}
                />
                <Legenda itens={v.porPatrimonio.itens} />
                <nav
                  ref={paginacaoRef}
                  tabIndex={-1}
                  className={styles.paginacao}
                  aria-label="Paginação do ranking"
                >
                  <p>
                    {numero(v.porPatrimonio.paginacao.total)}{" "}
                    {v.porPatrimonio.paginacao.total === 1
                      ? "patrimônio com registros"
                      : "patrimônios com registros"}{" "}
                    · página {consulta.pagina} de {paginas}.
                  </p>
                  <div>
                    <button
                      type="button"
                      className={styles.botao}
                      disabled={consulta.pagina <= 1}
                      onClick={() =>
                        paginar(consulta.pagina - 1)
                      }
                    >
                      <ChevronLeftIcon width={18} height={18} aria-hidden="true" />
                      Página anterior
                    </button>
                    <button
                      type="button"
                      className={styles.botao}
                      disabled={consulta.pagina >= paginas}
                      onClick={() =>
                        paginar(consulta.pagina + 1)
                      }
                    >
                      Próxima página
                      <ChevronRightIcon width={18} height={18} aria-hidden="true" />
                    </button>
                  </div>
                </nav>
                <ValoresExatos
                  titulo="Ranking desta página"
                  itens={v.porPatrimonio.itens}
                />
              </Painel>
              <Painel
                icone={MapPinIcon}
                titulo="Visualizações por região"
                descricao="Usa a região atual do patrimônio, não a localização do visitante. Mudanças no cadastro redistribuem o histórico; regiões inativas continuam identificadas."
              >
                <Grafico
                  titulo="Comparativo regional de visualizações"
                  itens={v.porRegiao}
                  cor={COR.regiao}
                  vazio="Nenhuma região cadastrada com registros neste recorte."
                />
                <Legenda itens={v.porRegiao} />
                <p className={styles.semRegiao}>
                  <MapPinIcon width={20} height={20} aria-hidden="true" />
                  <span>
                    <strong>Sem região: {quantidadeExata(v.semRegiao)}</strong>.
                    Incluído no total, separado das regiões cadastradas.
                  </span>
                </p>
                <ValoresExatos titulo="Regiões cadastradas" itens={v.porRegiao} />
              </Painel>
            </div>
          )}
          <Metodologia meta={dados.meta} />
        </>
      )}
    </div>
  );
}
