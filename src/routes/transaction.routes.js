const {Router} = require('express')
const authMidddleware = require('../middleware/auth.middleware')
const transactionController = require('../controllers/transaction.controller')

const transactionRoutes = Router();





transactionRoutes.post("/",authMidddleware.authMiddleware,transactionController.createTransaction)

transactionRoutes.post("/system/initial-funds",authMidddleware.authSystemUserMiddleware,transactionController.createInitialFundTransaction)

module.exports = transactionRoutes