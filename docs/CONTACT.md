# Contacto

La página de contacto se implementó como una vista dedicada en [public/contacto.html](public/contacto.html) para que sea más clara que un bloque dentro del home y quede alineada con el diseño del catálogo actual.

## Comportamiento
- El formulario solicita nombre, teléfono y mensaje.
- La validación del cliente verifica campos obligatorios y un rango razonable de teléfono.
- Al enviar, el formulario arma un enlace de WhatsApp con el mensaje formateado y lo abre en una nueva ventana.
- Se muestra una confirmación visual clara cuando el mensaje quedó preparado para enviar.

## Uso
- Accedé a la página desde la ruta /contacto.html o mediante el enlace de navegación del header.
- El número de WhatsApp utilizado es +591 72424383.
