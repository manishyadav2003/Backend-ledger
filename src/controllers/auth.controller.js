const userModel = require("../models/user.model")
const jwt = require('jsonwebtoken')
const bcrypt = require('bcryptjs')
const emailService  = require('../services/email.service.js')
const tokenBlackListModel = require('../models/blackList.model.js')

async function userRegisterController(req,res) {
    const{email,password,name} = req.body

    const isExists = await userModel.findOne({
        email:email
    })

    if(isExists){
        return res.status(422).json({
            message:"user already exist with email",
            status:"failed"
        })
    }

    const user = await userModel.create({
        email,password,name
    })



    const token = jwt.sign({userId:user._id},process.env.JWT_SECRET,{expiresIn:"3d"})
    res.cookie("token",token)

    res.status(201).json({
        meassage:"user registered successfully",
        user:{
            _id:user._id,
            name:user.name,
            email:user.email
        },
        token
    })

    await emailService.sendRegistrationEmail(user.email,user.name)
}

async function userLoginController(req,res) {
    const {email,password} = req.body

    const user = await userModel.findOne({email}).select("+password")

    if(!user){
        return res.status(401).json({
            message:"Email or Password is INVALID"
        })
    }

    const isValidPassword = await user.comparePassword(password);



    if(!isValidPassword){
        return res.status(401).json({
            message:"Email or Password is INVALID"
        })
    }

    const token = jwt.sign({userId:user._id},process.env.JWT_SECRET,{expiresIn:"3d"})
    res.cookie("token",token)

    
    

    res.status(200).json({
        meassage:"user loggined successfully",
        user:{
            _id:user._id,
            name:user.name,
        },
        token
    })

}


async function userLogoutController(req,res) {
    const token = req.cookies.token || req.headers.authorization?.split(" ")[1]

    if(!token){
        return res.status(400).json({
            message:"user logout successfully"
        })
    }


    res.cookie("token","")

    await tokenBlackListModel.create({
        token:token
    })

    res.status(200).json({
        message:"user logout successfully"
    })
}



module.exports = {
    userRegisterController,
    userLoginController,
    userLogoutController
}