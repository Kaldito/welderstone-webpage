const mongoose = require('mongoose');
const Schema = mongoose.Schema;

// Un renglón de carrito por (producto, usuario). El _id es el automático de
// Mongo; antes era el _id del Producto, lo que impedía que dos usuarios
// tuvieran el mismo producto en el carrito a la vez.
const CartSchema = new Schema({
    idProducto: { type: String, required: true },
    UsuarioId: { type: String, required: true },
    nombre: { type: String },
    image: { type: String },
    amount: { type: Number, default: 1 },
    precio: { type: Number },
    inCart: { type: Boolean, default: true },
});

CartSchema.index({ idProducto: 1, UsuarioId: 1 }, { unique: true });

const Cart = mongoose.model('Cart', CartSchema);
module.exports = Cart;
