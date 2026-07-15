const mongoose = require('mongoose');
const Schema = mongoose.Schema;
const mongoosePaginate = require('mongoose-paginate-v2');

// Un artículo fabricado. Su precio NO se captura: se calcula a partir del
// BOM (MaterialesProductos) + porcentajes en services/precios.js.
// Nota: strict:false porque los documentos viejos traen campos del modelo
// anterior (ManoObMaterial/Pintura/Instalacion, etc.) que ya no se usan.
const ProductoSchema = new Schema(
    {
        IdProducto: { type: String },
        MaterialesProductos: [{
            material: { type: Schema.Types.ObjectId, ref: 'Material', required: true },
            cantidad: { type: Number, required: true, default: 1 } // Cantidad de este material en el producto
        }],

        familia: Array,
        precio: { type: Number },
        image: { type: String, default: '' },
        image2: Array,
        nombre: { type: String },
        descripcion: { type: String },
        unidad: { type: String },
        ManoObGeneral: { type: Number },
        HerramientaMenor: { type: Number },
        PorcentajeGeneral: { type: Number },
        especificacionesNombre: Array,
        especificacionesDesc: Array,
        Codigo: { type: String },
        iva: { type: Number, default: 0 },
        Activo: { type: Boolean },
    },
    {
        timestamps: true,
        strict: false,
    }
);

// Consultas reales de la tienda: catálogo activo por fecha y por familia.
ProductoSchema.index({ Activo: 1, createdAt: -1 });
ProductoSchema.index({ Activo: 1, familia: 1, createdAt: -1 });

ProductoSchema.plugin(mongoosePaginate);
const Producto = mongoose.model('Producto', ProductoSchema);
module.exports = Producto;
