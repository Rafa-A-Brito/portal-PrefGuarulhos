-- Conferência após migration, como migrador/DBA, no destino explicitamente autorizado.
-- Não concede ownership, membership nem poderes em tabelas de negócio.
BEGIN;
REVOKE ALL ON quotas_administrativas, recibos_administrativos FROM PUBLIC;
REVOKE ALL ON quotas_administrativas, recibos_administrativos FROM portal_api;
GRANT SELECT, INSERT, UPDATE ON quotas_administrativas TO portal_api;
GRANT SELECT, INSERT ON recibos_administrativos TO portal_api;
DO $$ BEGIN
    IF has_table_privilege('portal_api', 'quotas_administrativas', 'DELETE,TRUNCATE,REFERENCES,TRIGGER')
       OR has_table_privilege('portal_api', 'recibos_administrativos', 'UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
       OR EXISTS (
           SELECT 1 FROM pg_class c JOIN pg_roles r ON r.oid = c.relowner
           WHERE c.oid IN ('quotas_administrativas'::regclass, 'recibos_administrativos'::regclass)
             AND pg_has_role('portal_api', r.oid, 'MEMBER')
       )
       OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'portal_api' AND (rolsuper OR rolcreaterole))
    THEN RAISE EXCEPTION 'portal_api herda poderes incompatíveis com SEC-1; revisar ownership/memberships';
    END IF;
    IF EXISTS (
        SELECT 1 FROM information_schema.column_privileges p
        LEFT JOIN pg_roles r ON r.rolname = p.grantee
        WHERE p.table_schema = 'public' AND p.table_name = 'recibos_administrativos'
          AND p.privilege_type = 'UPDATE'
          AND (p.grantee = 'PUBLIC' OR p.grantee = 'portal_api'
               OR pg_has_role('portal_api', r.oid, 'MEMBER'))
    ) THEN RAISE EXCEPTION 'recibos possuem UPDATE por coluna efetivo para portal_api';
    END IF;
END $$;
COMMIT;
