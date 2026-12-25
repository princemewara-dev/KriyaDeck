"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const prisma = new client_1.PrismaClient();
async function main() {
    console.log('Seeding initial AutoPilot AI database...');
    // Create default owner user
    const user = await prisma.user.upsert({
        where: { email: 'admin@autopilot.local' },
        update: {},
        create: {
            email: 'admin@autopilot.local',
            name: 'Admin User',
            passwordHash: '$2b$10$epG7S0dK3bB1fL.hG9r2.Ohk78i49v/sA1Hwz0M.fB0Zl9t5B6N8y', // 'admin123456'
        },
    });
    // Create default workspace
    const workspace = await prisma.workspace.upsert({
        where: { slug: 'default-workspace' },
        update: {},
        create: {
            name: 'Default Workspace',
            slug: 'default-workspace',
            description: 'Your primary local workspace for AI workflows and automations',
            members: {
                create: {
                    userId: user.id,
                    role: 'OWNER',
                },
            },
        },
    });
    console.log(`Database seeded: User (${user.email}), Workspace (${workspace.name})`);
}
main()
    .catch((e) => {
    console.error('Error seeding database:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed.js.map