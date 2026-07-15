module.exports = async (req,res)=>{
    const facturapi = require('../services/facturapi');

    let role = "viewer";
    let logged = false; 
    if(req.session?.passport?.user != undefined){
        role = req.session.passport.user.role;
        logged = true;
    }
    const idCustomer = req.params.id
    const customer = await facturapi.customers.retrieve(idCustomer);
console.log(customer)
    res.render('EditarCliente',{roles: role, loggedIn: logged,idCustomer,customer})
}