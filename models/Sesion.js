const mongoose = require('mongoose');

const sesionSchema = new mongoose.Schema(
    {
        _id: { type: String, required: true },
        session: { type: String, required: true },
        expires: { type: Date, required: true },
    },
    {
        collection: 'sessions',
        versionKey: false,
    }
);

// MongoDB elimina cada documento cuando alcanza su fecha de expiración.
sesionSchema.index({ expires: 1 }, { expireAfterSeconds: 0 });

module.exports =
    mongoose.models.Sesion || mongoose.model('Sesion', sesionSchema);
