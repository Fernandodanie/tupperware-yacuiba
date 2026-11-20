-- RedefineTables
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Banner" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "imagenUrl" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "subidoEn" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "subidoPor" INTEGER NOT NULL,
    CONSTRAINT "Banner_subidoPor_fkey" FOREIGN KEY ("subidoPor") REFERENCES "Usuario" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Banner" ("activo", "id", "imagenUrl", "subidoEn", "subidoPor") SELECT "activo", "id", "imagenUrl", "subidoEn", "subidoPor" FROM "Banner";
DROP TABLE "Banner";
ALTER TABLE "new_Banner" RENAME TO "Banner";
PRAGMA foreign_key_check;
PRAGMA foreign_keys=ON;
