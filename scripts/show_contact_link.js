const WA_NUMBER = '59172424383';
const nombre = 'Juan Pérez';
const telefono = '71234567';
const mensaje = 'Quiero consultar sobre productos';
const texto = [
  'Hola, quiero consultar sobre un producto.',
  '',
  '*Datos del contacto*',
  `Nombre: ${nombre}`,
  `Teléfono: ${telefono}`,
  '',
  '*Mensaje*',
  mensaje.trim()
].join('\n');
const url = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(texto)}`;
console.log(url);
