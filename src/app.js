const express =require('express')
const authRouter = require('./routes/auth.route.js')
const cookieParser = require('cookie-parser')
const accountRouter = require('./routes/account.routes.js')
const transactionRoutes = require('./routes/transaction.routes.js')
const app = express();

app.use(express.json())
app.use(cookieParser())
app.use("/api/auth",authRouter)
app.use("/api/accounts",accountRouter)
app.use("/api/tansactions",transactionRoutes)



module.exports = app