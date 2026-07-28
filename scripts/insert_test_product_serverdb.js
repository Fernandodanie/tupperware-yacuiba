const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('prisma/prisma/dev.db');

const categoriaNombre = 'Prueba';

db.serialize(() => {
  db.get(`SELECT id FROM Categoria WHERE nombre = ? LIMIT 1`, [categoriaNombre], (err, row) => {
    if (err) { console.error('Error select categoria', err.message); db.close(); return }
    const existingCategoriaId = row ? row.id : null;
    function doInsert(categoriaId) {
      db.get('SELECT id FROM Usuario ORDER BY id LIMIT 1', (err2, row2) => {
        const creadoPor = row2 ? row2.id : 1;
        db.run(`INSERT INTO Producto (nombre, descripcion, precio, stock, estado, categoriaId, creadoPor, creadoEn, actualizadoEn) VALUES (?,?,?,?,?,?,?,datetime('now'),datetime('now'))`,
          ['Producto Cupón Test', 'Producto para pruebas de cupón', 100.0, 10, 'ACTIVO', categoriaId, creadoPor], function(err3){
            if (err3) { console.error('Error insert producto', err3.message); db.close(); return }
            console.log('Inserted producto id', this.lastID);
            db.close();
        })
      })
    }

    if (existingCategoriaId) {
      doInsert(existingCategoriaId)
    } else {
      db.run(`INSERT INTO Categoria (nombre, creadoEn) VALUES (?, datetime('now'))`, [categoriaNombre], function(err4) {
        if (err4) { console.error('Error insert categoria', err4.message); db.close(); return }
        doInsert(this.lastID)
      })
    }
  })
})
