const mongoose = require('mongoose');
const Schema = mongoose.Schema;
const mongoosePaginate = require('mongoose-paginate-v2');

// Sin _id en los subdocumentos: con _id autogenerado cada { año } era
// "distinto" para $addToSet y el mismo año se insertaba en cada visita.
const AñoSchema = new Schema({
    años: [new Schema({ año: { type: Number } }, { _id: false })],
    valor: { type: String },
});

AñoSchema.plugin(mongoosePaginate);
const Año = mongoose.model('Año', AñoSchema);
module.exports = Año;
