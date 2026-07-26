const transactionModel = require("../models/transaction.model.js")
const ledgerModel = require("../models/ledger.model.js")
const accountModel = require('../models/account.model.js')
const emailService = require("../services/email.service.js")
const mongoose = require('mongoose')
const { promises } = require("nodemailer/lib/xoauth2/index.js")



async function createTransaction(req,res) {
    const {fromAccount,toAccount,amount,idempotencyKey}= req.body

    if(!fromAccount||!toAccount||!amount||!idempotencyKey){
       return res.status(400).json({
            massage:"Fromaccount,toaccount,amount and idempotencyKey are required"
        })
    }
    
    const fromUserAccount = await accountModel.findOne({
        _id:fromAccount,
    })

    const toUserAccount = await accountModel.findOne({
        _id:toAccount,
    })

    if(!fromUserAccount||!toUserAccount){
        return res.status(400).json({
            massage:"Invalid fromAccount or toAccount"
        })
    }

    const isTransactionAlreadyExists = await transactionModel.findOne({
        idempotencyKey:idempotencyKey
    })
    
    if(isTransactionAlreadyExists){
        if(isTransactionAlreadyExists.status === "COMPLETED"){
           return res.status(200).json({
                message:"Transaction already processed",
                transaction: isTransactionAlreadyExists
            })
        }

        if(isTransactionAlreadyExists.status === "PENDING"){
            return res.status(200).json({
                message:"Transaction is still processing",
                
            })
        }

        if(isTransactionAlreadyExists.status === "FAILED"){
          return  res.status(500).json({
                massage:"Transaction processing failed previously,please retry"
            })
        }

         if(isTransactionAlreadyExists.status === "REVERSED"){
           return res.status(500).json({
                massage:"Transaction was reversed,please retry"
            })
        }
    }


    if(fromUserAccount.status !=="ACTIVE"||toUserAccount.status !=="ACTIVE"){
        return res.status(400).json({
            message:"Both fromAccount and toAccount must be ACTIVE to process transaction"
        })
    }


    const balance = await fromUserAccount.getBalance()

    if(balance<amount){
       return res.status(400).json({
            massage:`Insufficient balance. current balance is ${balance}.Requested amount is ${amount}`
        })
    }

    let transaction
    try{
    const session = await mongoose.startSession()
    session.startTransaction()

     transaction =( await transactionModel.create([{
        fromAccount,
        toAccount,
        amount,
        idempotencyKey,
        status:"PENDING"
    }],{session}))[0]

     const debitLedgerEntry = await ledgerModel.create([{
        account:fromAccount,
        amount:amount,
        transaction:transaction._id,
        type:"DEBIT"
    }],{session})

    await (()=>{
        return new Promise((resolve)=>{setTimeout(resolve,15*1000)})
    })()


    const creditLedgerEntry = await ledgerModel.create([{
        account:toAccount,
        amount:amount,
        transaction:transaction._id,
        type:"CREDIT"
    }],{session})

    await transactionModel.findOneAndUpdate(
        {_id:transaction._id},
        {status:"COMPLETE"},
        {session}
    )

    

    await session.commitTransaction()
    session.endSession()
    }catch(error){
       
        return res.status(400).json({
            message:"Transaction is pending due to some issue, please retry after sometime",
            
        })
    }

    await emailService.sendTransactionEmail(req.user.email,req.user.name,amount,toAccount)

    return res.status(201).json({
        message:"transaction completed successfully",
        transaction:transaction
    })
   

}


async function createInitialFundTransaction(req,res) {
    const {toAccount,amount,idempotencyKey} = req.body

    if(!toAccount||!amount||!idempotencyKey){
        return res.status(400).json({
            message:"toAccount,amount and idempotencyKey are required"
        })
    }

    const toUserAccount = await accountModel.findOne({
        _id:toAccount,
    })

    if(!toUserAccount){
        return res.status(400).json({
            massage:"Invalid toAccount"
        })
    }

    const fromUserAccount = await accountModel.findOne({
        
        user:req.user._id
    })

    if(!fromUserAccount){
        return res.status(400).json({
            massage:"System user account not found"
        })
    }

    const session = await mongoose.startSession()
    session.startTransaction()

    const transaction = new transactionModel({
        fromAccount:fromUserAccount._id,
        toAccount,
        amount,
        idempotencyKey,
        status:"PENDING"
    })

    const debitLedgerEntry = await ledgerModel.create([{
        account:fromUserAccount._id,
        amount:amount,
        transaction:transaction._id,
        type:"DEBIT",
    }],{session})

    const  creditLedgerEntry = await ledgerModel.create([{
        account:toAccount,
        amount:amount,
        transaction:transaction._id,
        type:"CREDIT",
    }],{session})

    transaction.status = "COMPLETE"
    await transaction.save({session})

    await session.commitTransaction()
    session.endSession()

    return res.status(201).json({
        massage:"Initial funds transaction completed successfully",
        transaction:transaction
    })
}


module.exports = {
    createTransaction,
 createInitialFundTransaction
}
