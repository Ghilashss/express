const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();

app.use(cors());
app.use(express.json());

// REMPLACEZ CECI par votre propre URL de connexion MongoDB Atlas
const DB_URI = 'mongodb+srv://ghilashss:<db_password>@cluster0.aojdtw7.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0';

mongoose.connect(DB_URI, { useNewUrlParser: true, useUnifiedTopology: true })
    .then(() => console.log('Connecté à la base de données MongoDB !'))
    .catch(err => console.error('Erreur de connexion à MongoDB', err));

const tarifSchema = new mongoose.Schema({
    senderWilaya: String,
    deliveryWilaya: String,
    domicile: { base: Number, extra: Number },
    bureau: { base: Number, extra: Number }
});

const Tarif = mongoose.model('Tarif', tarifSchema);

app.get('/api/tarifs', async (req, res) => {
    try {
        const tarifsArray = await Tarif.find();
        const tarifsObject = tarifsArray.reduce((acc, tarif) => {
            if (!acc[tarif.senderWilaya]) {
                acc[tarif.senderWilaya] = {};
            }
            acc[tarif.senderWilaya][tarif.deliveryWilaya] = {
                domicile: tarif.domicile,
                bureau: tarif.bureau
            };
            return acc;
        }, {});
        res.json(tarifsObject);
    } catch (error) {
        res.status(500).send('Erreur lors du chargement des tarifs depuis la base de données.');
    }
});

app.post('/api/tarifs', async (req, res) => {
    try {
        const nouveauxTarifs = req.body;
        await Tarif.deleteMany({});
        const tarifsToSave = [];
        for (const senderWilaya in nouveauxTarifs) {
            for (const deliveryWilaya in nouveauxTarifs[senderWilaya]) {
                tarifsToSave.push({
                    senderWilaya: senderWilaya,
                    deliveryWilaya: deliveryWilaya,
                    domicile: nouveauxTarifs[senderWilaya][deliveryWilaya].domicile,
                    bureau: nouveauxTarifs[senderWilaya][deliveryWilaya].bureau
                });
            }
        }
        await Tarif.insertMany(tarifsToSave);
        res.status(200).send('Tarifs enregistrés avec succès dans la base de données !');
    } catch (error) {
        res.status(500).send('Erreur lors de la sauvegarde des tarifs.');
    }
});

// Ligne essentielle pour Vercel : exporte l'application Express
module.exports = app;