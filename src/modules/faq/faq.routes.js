const express = require('express')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const { getFaqs, getFaqsAdmin, postFaq, putFaq, deleteFaq } = require('./faq.controller')

const router = express.Router()

router.get('/', getFaqs)
router.get('/admin', verifyToken, requireRole('ADMIN'), getFaqsAdmin)
router.post('/', verifyToken, requireRole('ADMIN'), postFaq)
router.put('/:id', verifyToken, requireRole('ADMIN'), putFaq)
router.delete('/:id', verifyToken, requireRole('ADMIN'), deleteFaq)

module.exports = router
