import "dotenv/config"

import { randomBytes, scryptSync } from "node:crypto"
import { and, eq, inArray, or } from "drizzle-orm"
import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"

import {
	ADMIN_ROLE,
	PERMISSION_NAMES,
	ROLE_NAMES,
	type PermissionName,
	type RoleName,
} from "@repo/contracts"

import {
	accounts,
	announcements,
	DEFAULT_TODA_SETTINGS,
	drivers,
	duesTypes,
	fareConfigs,
	permissions,
	rolePermissions,
	roles,
	schema,
	terminals,
	tickets,
	todas,
	todos,
	userRoles,
	users,
	zoneFares,
} from "./schema.js"

async function hashPassword(password: string): Promise<string> {
	const saltHex = randomBytes(16).toString("hex")
	const key = scryptSync(password.normalize("NFKC"), saltHex, 64, {
		N: 16384,
		r: 16,
		p: 1,
		maxmem: 128 * 16384 * 16 * 2,
	})

	return `${saltHex}:${key.toString("hex")}`
}

async function seedDatabase() {
	const connectionString = process.env.DATABASE_URL

	if (!connectionString) {
		throw new Error("DATABASE_URL environment variable is not set")
	}

	const pool = new Pool({ connectionString })
	const db = drizzle({ client: pool, schema })
	const now = new Date()
	const seedPassword = "password123"
	const hashedSeedPassword = await hashPassword(seedPassword)

	const seedUsers: Array<typeof users.$inferInsert> = [
		{
			id: "seed-user-admin",
			name: "Admin User",
			email: "admin@turbo-template.local",
			emailVerified: true,
			image: null,
			createdAt: now,
			updatedAt: now,
		},
		{
			id: "seed-user-alex",
			name: "Alex Johnson",
			email: "alex@turbo-template.local",
			emailVerified: true,
			image: null,
			createdAt: now,
			updatedAt: now,
		},
		{
			id: "seed-user-sam",
			name: "Sam Rivera",
			email: "sam@turbo-template.local",
			emailVerified: true,
			image: null,
			createdAt: now,
			updatedAt: now,
		},
		{
			id: "seed-user-driver-1",
			name: "Juan Dela Cruz",
			email: "driver1@etoda.local",
			emailVerified: true,
			image: null,
			createdAt: now,
			updatedAt: now,
		},
		{
			id: "seed-user-driver-2",
			name: "Pedro Santos",
			email: "driver2@etoda.local",
			emailVerified: true,
			image: null,
			createdAt: now,
			updatedAt: now,
		},
	]

	const seedTodos: Array<typeof todos.$inferInsert> = [
		{
			title: "Review onboarding checklist",
			completed: true,
			authorId: "seed-user-admin",
			createdAt: now,
			updatedAt: now,
		},
		{
			title: "Verify backend health endpoint",
			completed: false,
			authorId: "seed-user-admin",
			createdAt: now,
			updatedAt: now,
		},
		{
			title: "Connect mobile app to local API",
			completed: false,
			authorId: "seed-user-alex",
			createdAt: now,
			updatedAt: now,
		},
		{
			title: "Draft release notes for staging",
			completed: false,
			authorId: "seed-user-sam",
			createdAt: now,
			updatedAt: now,
		},
	]

	const seedTickets: Array<typeof tickets.$inferInsert> = [
		{
			name: "Admin User",
			email: "admin@turbo-template.local",
			subject: "Initial admin setup check",
			priority: "high" as const,
			concern: "Please verify seeded admin data appears correctly across the dashboard.",
			status: "in_progress" as const,
			authorId: "seed-user-admin",
			createdAt: now,
			updatedAt: now,
		},
		{
			name: "Alex Johnson",
			email: "alex@turbo-template.local",
			subject: "Mobile API connectivity",
			priority: "medium" as const,
			concern: "Android emulator needs a stable local API URL during development.",
			status: "received" as const,
			authorId: "seed-user-alex",
			createdAt: now,
			updatedAt: now,
		},
		{
			name: "Guest Reporter",
			email: "guest@turbo-template.local",
			subject: "Public feedback sample",
			priority: "low" as const,
			concern: "This anonymous ticket exists to test support workflows without a linked account.",
			status: "received" as const,
			authorId: null,
			createdAt: now,
			updatedAt: now,
		},
	]

	const seededUserIds = seedUsers.map(user => user.id)
	const seededTicketEmails = seedTickets.map(ticket => ticket.email)
	const seedCredentialAccounts: Array<typeof accounts.$inferInsert> = seedUsers.map(user => ({
		providerId: "credential",
		accountId: user.id,
		userId: user.id,
		password: hashedSeedPassword,
		createdAt: now,
		updatedAt: now,
	}))

	const roleDescriptions: Record<RoleName, string> = {
		Admin: "System administrator; full platform access via role-name short-circuit",
		Officer: "TODA officer; manages drivers, queue, dues, and announcements",
		Driver: "TODA driver; manages queue position and accepts bookings",
		Passenger: "Passenger; books rides and views trip history",
	}

	const seedRoles: Array<typeof roles.$inferInsert> = ROLE_NAMES.map(name => ({
		name,
		description: roleDescriptions[name],
		createdAt: now,
		updatedAt: now,
	}))

	const permissionDescriptions: Record<PermissionName, string> = {
		"platform:read": "View platform-wide metrics",
		"platform:manage": "Manage platform configuration",
		"toda:read": "View TODA profiles and status",
		"toda:create": "Submit TODA registration applications",
		"toda:manage": "Manage TODA settings, terminals, and fares",
		"toda:*": "All TODA management actions",
		"driver:read": "View driver roster and profiles",
		"driver:manage": "Approve, suspend, and manage drivers",
		"driver:*": "All driver management actions",
		"queue:read": "View live queue and history",
		"queue:manage": "Override queue positions and audit logs",
		"queue:*": "All queue management actions",
		"booking:read": "View bookings and trip history",
		"booking:create": "Create passenger bookings",
		"booking:manage": "Manage dispatch and trip lifecycle",
		"booking:*": "All booking actions",
		"attendance:read": "View attendance records and reports",
		"attendance:manage": "Edit attendance with audit trail",
		"attendance:*": "All attendance actions",
		"dues:read": "View dues balances and payment history",
		"dues:manage": "Configure dues, verify payments, manage penalties",
		"dues:*": "All dues management actions",
		"announcement:read": "View announcements",
		"announcement:manage": "Create and manage announcements",
		"announcement:*": "All announcement actions",
		"report:read": "View operational reports and dashboards",
		"report:export": "Export reports for LGU submission",
		"users:read": "Read user profiles",
		"users:manage": "Manage users and role assignments",
	}

	const seedPermissions: Array<typeof permissions.$inferInsert> = PERMISSION_NAMES.map(name => ({
		name,
		description: permissionDescriptions[name],
		createdAt: now,
		updatedAt: now,
	}))

	// Role -> permission names. Admin omitted: granted via role-name short-circuit.
	const rolePermissionNames: Partial<Record<RoleName, PermissionName[]>> = {
		Officer: [
			"toda:read",
			"toda:manage",
			"driver:*",
			"queue:*",
			"booking:*",
			"attendance:*",
			"dues:*",
			"announcement:*",
			"report:read",
			"report:export",
		],
		Driver: [
			"queue:read",
			"booking:read",
			"booking:manage",
			"attendance:read",
			"dues:read",
			"announcement:read",
		],
		Passenger: ["booking:read", "booking:create", "announcement:read"],
	}

	// User id -> role name.
	const userRoleAssignments: Array<{ userId: string; roleName: RoleName }> = [
		{ userId: "seed-user-admin", roleName: ADMIN_ROLE },
		{ userId: "seed-user-alex", roleName: "Officer" },
		{ userId: "seed-user-sam", roleName: "Passenger" },
		{ userId: "seed-user-driver-1", roleName: "Driver" },
		{ userId: "seed-user-driver-2", roleName: "Driver" },
	]

	let rolePermissionCount = 0
	let userRoleCount = 0

	try {
		await db.transaction(async tx => {
			for (const user of seedUsers) {
				await tx
					.insert(users)
					.values(user)
					.onConflictDoUpdate({
						target: users.id,
						set: {
							name: user.name,
							email: user.email,
							emailVerified: user.emailVerified,
							image: user.image,
							updatedAt: now,
						},
					})
			}

			for (const account of seedCredentialAccounts) {
				await tx
					.insert(accounts)
					.values(account)
					.onConflictDoUpdate({
						target: [accounts.providerId, accounts.accountId],
						set: {
							userId: account.userId,
							password: account.password,
							updatedAt: now,
						},
					})
			}

			for (const role of seedRoles) {
				await tx
					.insert(roles)
					.values(role)
					.onConflictDoUpdate({
						target: roles.name,
						set: { description: role.description, updatedAt: now },
					})
			}

			for (const permission of seedPermissions) {
				await tx
					.insert(permissions)
					.values(permission)
					.onConflictDoUpdate({
						target: permissions.name,
						set: { description: permission.description, updatedAt: now },
					})
			}

			const roleRows = await tx.select().from(roles)
			const permissionRows = await tx.select().from(permissions)
			const roleIdByName = new Map<string, number>(roleRows.map(r => [r.name, r.id]))
			const permissionIdByName = new Map<string, number>(permissionRows.map(p => [p.name, p.id]))

			const seedRolePermissions: Array<typeof rolePermissions.$inferInsert> = []
			for (const [roleName, permNames] of Object.entries(rolePermissionNames)) {
				const roleId = roleIdByName.get(roleName)
				if (roleId === undefined || !permNames) continue
				for (const permName of permNames) {
					const permissionId = permissionIdByName.get(permName)
					if (permissionId === undefined) continue
					seedRolePermissions.push({ roleId, permissionId })
				}
			}

			for (const row of seedRolePermissions) {
				await tx.insert(rolePermissions).values(row).onConflictDoNothing()
			}
			rolePermissionCount = seedRolePermissions.length

			const seedUserRoles: Array<typeof userRoles.$inferInsert> = []
			for (const assignment of userRoleAssignments) {
				const roleId = roleIdByName.get(assignment.roleName)
				if (roleId === undefined) continue
				seedUserRoles.push({ userId: assignment.userId, roleId })
			}

			for (const row of seedUserRoles) {
				await tx.insert(userRoles).values(row).onConflictDoNothing()
			}
			userRoleCount = seedUserRoles.length

			await tx.delete(todos).where(inArray(todos.authorId, seededUserIds))

			await tx
				.delete(tickets)
				.where(
					or(inArray(tickets.email, seededTicketEmails), inArray(tickets.authorId, seededUserIds))
				)

			await tx.insert(todos).values(seedTodos)
			await tx.insert(tickets).values(seedTickets)

			// ------------------------------------------------------------------
			// Pilot eTODA seed (idempotent)
			// ------------------------------------------------------------------
			const pilotTodaName = "Poblacion Central TODA"
			const [existingToda] = await tx
				.select()
				.from(todas)
				.where(eq(todas.name, pilotTodaName))
				.limit(1)

			let pilotTodaId: number
			if (existingToda) {
				pilotTodaId = existingToda.id
			} else {
				const [insertedToda] = await tx
					.insert(todas)
					.values({
						name: pilotTodaName,
						description: "Pilot poblacion tricycle association for eTODA LGU deployment",
						contactEmail: "officer@etoda.local",
						contactPhone: "+639171234567",
						address: "Poblacion Public Market, Municipal Center",
						status: "approved",
						isPoblacion: true,
						settings: DEFAULT_TODA_SETTINGS,
						applicantUserId: "seed-user-alex",
						approvedById: "seed-user-admin",
						approvedAt: now,
						createdAt: now,
						updatedAt: now,
					})
					.returning({ id: todas.id })
				pilotTodaId = insertedToda!.id
			}

			const pilotTerminalName = "Poblacion Public Market Pilahan"
			const [existingTerminal] = await tx
				.select()
				.from(terminals)
				.where(and(eq(terminals.todaId, pilotTodaId), eq(terminals.name, pilotTerminalName)))
				.limit(1)

			if (!existingTerminal) {
				await tx.insert(terminals).values({
					todaId: pilotTodaId,
					name: pilotTerminalName,
					centerLat: "14.5995000",
					centerLng: "120.9842000",
					radiusM: 120,
					geofenceGeojson: {
						type: "Polygon",
						coordinates: [
							[
								[120.9835, 14.599],
								[120.9849, 14.599],
								[120.9849, 14.6],
								[120.9835, 14.6],
								[120.9835, 14.599],
							],
						],
					},
					isActive: true,
					createdAt: now,
					updatedAt: now,
				})
			}

			const [existingFare] = await tx
				.select()
				.from(fareConfigs)
				.where(eq(fareConfigs.todaId, pilotTodaId))
				.limit(1)

			if (!existingFare) {
				await tx.insert(fareConfigs).values({
					todaId: pilotTodaId,
					baseFare: "15.00",
					minimumDistanceKm: "1.00",
					perKmRate: "5.00",
					isActive: true,
					updatedById: "seed-user-alex",
					createdAt: now,
					updatedAt: now,
				})

				await tx.insert(zoneFares).values([
					{
						todaId: pilotTodaId,
						fromZone: "Poblacion Public Market",
						toZone: "Municipal Hall",
						flatFare: "20.00",
						isActive: true,
						createdAt: now,
						updatedAt: now,
					},
					{
						todaId: pilotTodaId,
						fromZone: "Poblacion Public Market",
						toZone: "Barangay San Isidro",
						flatFare: "35.00",
						isActive: true,
						createdAt: now,
						updatedAt: now,
					},
				])
			}

			await tx
				.insert(drivers)
				.values([
					{
						userId: "seed-user-driver-1",
						todaId: pilotTodaId,
						licenseNumber: "N01-23-000101",
						tricycleNumber: "TRI-001",
						membershipNumber: "PCT-2026-001",
						vehicleInfo: "Honda TMX 125 (Blue Sidecar)",
						status: "approved",
						isOnline: true,
						reviewedById: "seed-user-alex",
						reviewedAt: now,
						createdAt: now,
						updatedAt: now,
					},
					{
						userId: "seed-user-driver-2",
						todaId: pilotTodaId,
						licenseNumber: "N01-23-000102",
						tricycleNumber: "TRI-002",
						membershipNumber: "PCT-2026-002",
						vehicleInfo: "Kawasaki Barako 175 (Green Sidecar)",
						status: "pending",
						isOnline: false,
						createdAt: now,
						updatedAt: now,
					},
				])
				.onConflictDoNothing({ target: drivers.userId })

			const [existingDuesType] = await tx
				.select()
				.from(duesTypes)
				.where(eq(duesTypes.todaId, pilotTodaId))
				.limit(1)

			if (!existingDuesType) {
				await tx.insert(duesTypes).values({
					todaId: pilotTodaId,
					name: "Monthly TODA Membership Dues",
					amount: "150.00",
					dueDayOfMonth: 5,
					gracePeriodDays: 5,
					penaltyAmount: "25.00",
					isActive: true,
					createdAt: now,
					updatedAt: now,
				})
			}

			const [existingAnnouncement] = await tx
				.select()
				.from(announcements)
				.where(eq(announcements.todaId, pilotTodaId))
				.limit(1)

			if (!existingAnnouncement) {
				await tx.insert(announcements).values({
					todaId: pilotTodaId,
					authorId: "seed-user-alex",
					title: "Welcome to the eTODA Poblacion Pilot",
					body: "Drivers must check in inside the Poblacion Public Market pilahan geofence to join the fair FIFO queue.",
					isPinned: true,
					createdAt: now,
					updatedAt: now,
				})
			}
		})

		console.log(
			`Seeded ${seedUsers.length} users, ${seedCredentialAccounts.length} credential accounts, pilot TODA/terminal/fares/drivers, ${seedTodos.length} todos, and ${seedTickets.length} tickets.\n` +
				`RBAC: ${seedRoles.length} roles, ${seedPermissions.length} permissions, ${rolePermissionCount} role-permission mappings, ${userRoleCount} user-role assignments.\n` +
				`Default password: ${seedPassword}`
		)
	} finally {
		await pool.end()
	}
}

void seedDatabase().catch(error => {
	console.error("Database seeding failed.")
	console.error(error)
	process.exitCode = 1
})
