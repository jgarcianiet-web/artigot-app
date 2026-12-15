-- Una sola vez: los fijos (contrato 100 o 200) también pueden trabajar como camarero responsable.
-- A quien ya lo tiene (marcado o como puesto principal) no se le toca. Solo añade, no quita nada.
UPDATE "Worker"
SET "roles" = array_append("roles", 'RESPONSABLE')
WHERE "contractCode" IN ('100', '200')
  AND "role" <> 'RESPONSABLE'
  AND NOT ('RESPONSABLE' = ANY("roles"));
