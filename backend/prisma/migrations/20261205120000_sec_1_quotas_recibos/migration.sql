CREATE TABLE quotas_administrativas (
    chave text PRIMARY KEY,
    estado jsonb NOT NULL,
    expira_em timestamptz NOT NULL
);
CREATE INDEX quotas_administrativas_expira_idx ON quotas_administrativas(expira_em);
CREATE TABLE recibos_administrativos (
    chave text PRIMARY KEY,
    conteudo_hash text NOT NULL,
    resposta jsonb NOT NULL,
    status integer NOT NULL CHECK (status BETWEEN 200 AND 299),
    expira_em timestamptz NOT NULL
);
CREATE INDEX recibos_administrativos_expira_idx ON recibos_administrativos(expira_em);
-- Neutraliza os default privileges existentes apenas nestes novos objetos.
REVOKE ALL ON quotas_administrativas, recibos_administrativos FROM PUBLIC;
DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'portal_api') THEN
        REVOKE ALL ON quotas_administrativas, recibos_administrativos FROM portal_api;
        GRANT SELECT, INSERT, UPDATE ON quotas_administrativas TO portal_api;
        GRANT SELECT, INSERT ON recibos_administrativos TO portal_api;
    END IF;
END $$;
