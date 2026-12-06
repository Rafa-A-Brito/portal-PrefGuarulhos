import useLimiteAdministrativo from "../../../hooks/useLimiteAdministrativo.js";

const nomes = {
  conteudo: "Salvar conteúdo",
  publicacao: "Publicar ou arquivar",
  exclusao: "Excluir",
  contas: "Gerenciar usuários",
  upload: "Enviar arquivos",
  senha: "Alterar senha",
};
function Aviso({ classe }) {
  const segundos = useLimiteAdministrativo(classe);
  return segundos > 0 ? (
    <p className="admin-form-erro" role="status">
      {nomes[classe]}: aguarde{" "}
      {segundos < 60
        ? `${segundos} segundos`
        : `${Math.ceil(segundos / 60)} minutos`}
      . Os dados preenchidos foram mantidos.
    </p>
  ) : null;
}
export default function AvisoLimite() {
  return (
    <>
      {Object.keys(nomes).map((classe) => (
        <Aviso key={classe} classe={classe} />
      ))}
    </>
  );
}
