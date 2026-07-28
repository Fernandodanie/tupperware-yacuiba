console.log('before dotenv:', process.env.DATABASE_URL);
require('dotenv').config();
console.log('after dotenv:', process.env.DATABASE_URL);
const prisma = require('../src/config/database');
console.log('Prisma client required');
(async ()=>{ await prisma.$disconnect(); console.log('prisma disconnected'); })().catch(e=>console.error(e))
