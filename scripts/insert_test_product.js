const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('prisma/dev.db');

db.serialize(() => {
  db.run("INSERT INTO Categoria (nombre, creadoEn) VALUES (?, datetime('now'))", ['Prueba'], function(err) {
    if (err) { console.error('Error insert categoria', err.message); db.close(); return }
    const categoriaId = this.lastID;
    // check for an existing usuario to assign creadoPor
    db.get('SELECT id FROM Usuario ORDER BY id LIMIT 1', (err2, row) => {
      const creadoPor = row ? row.id : 1;
      db.run(`INSERT INTO Producto (nombre, descripcion, precio, stock, estado, categoriaId, creadoPor, creadoEn, actualizadoEn) VALUES (?,?,?,?,?,?,?,datetime('now'),datetime('now'))`,
        ['Producto Prueba', 'Descripción prueba', 100.0, 10, 'PUBLICADO', categoriaId, creadoPor], function(err3){
          if (err3) { console.error('Error insert producto', err3.message); db.close(); return }
          console.log('Inserted producto id', this.lastID);
          db.close();
        })
    })
  })
})
