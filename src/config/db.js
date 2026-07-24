const mongoose = require('mongoose')
const dns = require('dns')


dns.setServers([
    '1.1.1.1',
    '8.8.8.8'
])

async function connectDB() {
    await mongoose.connect(process.env.MONGO_URI)
    .then(()=>{
        console.log("server is connected to DB")
    })
    .catch(err=>{
        console.log("Error connecting to DB")
        process.exit(1)
    })
}


module.exports = connectDB;