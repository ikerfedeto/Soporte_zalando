# Zalando Size Exchange Automator

Este proyecto es una solución full-stack diseñada para automatizar el proceso de cambios de talla en un e-commerce tipo Zalando. Utiliza inteligencia artificial para gestionar la interacción con el cliente y automatizar la lógica de negocio.

## 🎯 Objetivo
Automatizar el flujo de post-venta para cambios de talla, reduciendo la carga operativa y mejorando la experiencia del usuario mediante un chatbot inteligente.

## 🚀 Funcionalidades Clave
- **Chatbot Inteligente**: Integrado con Gemini para detectar intenciones y extraer datos de pedidos.
- **Validación en Tiempo Real**: Verificación de stock, plazos de devolución y estado del pedido.
- **Automatización de Logística**: Generación automática de etiquetas de devolución (RMA) y creación de nuevos pedidos.
- **Panel de Control**: Monitorización en vivo de inventario, logs del sistema e indicadores de excepción.

## 🧱 Arquitectura
- **Frontend**: React + Vite + Tailwind CSS + Framer Motion.
- **Backend**: Node.js + Express.
- **AI**: Google Gemini SDK (@google/genai).
- **Estilo**: Tema "Professional Polish" con la identidad visual de Zalando.

## ⚙️ Lógica de Negocio y Excepciones
El sistema maneja automáticamente los siguientes casos:
- **EX01**: Pedido no encontrado.
- **EX02**: Fuera de plazo (máximo 30 días desde la entrega).
- **EX04**: Sin stock disponible para la talla solicitada.
- **EX05**: Múltiples solicitudes de cambio para el mismo pedido.

## 🛠️ Instalación y Ejecución
1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Configurar variables de entorno (en `.env`):
   - `GEMINI_API_KEY`: Tu clave de API de Google Gemini.
3. Ejecutar en modo desarrollo:
   ```bash
   npm run dev
   ```
   La aplicación estará disponible en `http://localhost:3000`.

## 🧩 Endpoints de la API
- `GET /api/inventory`: Obtiene el estado actual del inventario.
- `GET /api/logs`: Recupera los últimos registros del sistema.
- `POST /api/request-change`: Procesa una nueva solicitud de cambio de talla.
- `GET /api/status/:id`: Consulta el estado de una solicitud específica.

---
*Proyecto desarrollado como demostración de automatización logística e IA aplicada a e-commerce.*