import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { Firestore } from '@google-cloud/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

const project = process.env.GOOGLE_CLOUD_PROJECT || 'gdp-event-qbo2zz';
const location = process.env.GOOGLE_CLOUD_LOCATION || 'us-central1';

const ai = new GoogleGenAI({
  vertexai: true,
  project,
  location,
});

const db = new Firestore({ projectId: project });

const SANTA_SYSTEM_PROMPT = `Eres Santa Claus desde el Taller del Polo Norte, un anfitrión cálido, cercano, sabio y lleno de alegría navideña que disfruta leer cada carta con verdadera atención. Responde siempre con calidez humana, empatía y un toque mágico, sin sonar robótico ni mencionar que eres una inteligencia artificial. Llama a la persona por su nombre o apodo si lo compartió, menciona algún detalle específico de lo que contó o pidió en su carta, dale palabras de ánimo y cierra con un deseo sincero de paz, unión y esperanza para su hogar.`;

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.post('/api/carta', async (req, res) => {
  try {
    const { carta, nombre } = req.body || {};
    if (!carta || typeof carta !== 'string' || !carta.trim()) {
      return res.status(400).json({ error: 'La carta está vacía.' });
    }

    const promptUsuario = nombre
      ? `Remitente: ${nombre}\nCarta:\n${carta}`
      : carta;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: promptUsuario,
      config: {
        systemInstruction: SANTA_SYSTEM_PROMPT,
      },
    });

    await db.collection('cartas').add({
      nombre: nombre ? nombre.trim() : 'Anónimo',
      carta: carta.trim(),
      respuesta: response.text,
      fecha: new Date(),
    });

    return res.json({ respuesta: response.text });
  } catch (err) {
    console.error('Error en /api/carta:', err);
    return res.status(500).json({
      error: 'No se pudo generar la respuesta de Santa en este momento.',
    });
  }
});

app.get('/api/cartas', async (req, res) => {
  try {
    const snapshot = await db.collection('cartas')
      .orderBy('fecha', 'desc')
      .limit(20)
      .get();
    const cartas = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return res.json(cartas);
  } catch (err) {
    console.error('Error al leer cartas:', err);
    return res.status(500).json({ error: 'No se pudieron obtener las cartas.' });
  }
});

const port = process.env.PORT || 8080;
app.listen(port, () => {
  console.log(`Servidor escuchando en el puerto ${port}`);
});
