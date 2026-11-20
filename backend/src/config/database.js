// Import the generated Prisma client from the package entrypoint so it stays
// aligned with the schema and environment configuration used by the app.
const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

module.exports = prisma
