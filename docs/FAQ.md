# FAQ

## Descripción

La funcionalidad de FAQ permite mostrar preguntas y respuestas frecuentes en la tienda pública y administrarlas desde el panel de administración.

## Endpoints

- GET /api/faqs: devuelve las preguntas visibles y ordenadas para la tienda pública.
- GET /api/faqs/admin: devuelve todas las preguntas para el panel de administración.
- POST /api/faqs: crea una pregunta nueva (solo administradores).
- PUT /api/faqs/:id: actualiza una pregunta existente (solo administradores).
- DELETE /api/faqs/:id: elimina una pregunta (solo administradores).

## Campos

- pregunta: texto de la pregunta.
- respuesta: texto de la respuesta.
- orden: número para definir el orden de aparición.
- visible: indica si se muestra en la tienda pública.
