INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r."id", p."id"
FROM "roles" r
CROSS JOIN "permissions" p
WHERE r."name" = 'Officer' AND p."name" = 'toda:manage'
ON CONFLICT DO NOTHING;
