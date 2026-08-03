/*
  Warnings:

  - You are about to drop the `Faq` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropTable
PRAGMA foreign_keys=off;
DROP TABLE IF EXISTS "Faq";
PRAGMA foreign_keys=on;

-- CreateTable
CREATE TABLE "Pregunta" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "pregunta" TEXT NOT NULL,
    "respuesta" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "visible" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- RedefineTables
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_SobreNosotros" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "texto" TEXT NOT NULL,
    "imagenUrl" TEXT,
    "actualizadoEn" DATETIME NOT NULL
);
INSERT INTO "new_SobreNosotros" ("actualizadoEn", "id", "imagenUrl", "texto") SELECT "actualizadoEn", "id", "imagenUrl", "texto" FROM "SobreNosotros";
DROP TABLE "SobreNosotros";
ALTER TABLE "new_SobreNosotros" RENAME TO "SobreNosotros";
PRAGMA foreign_key_check;
PRAGMA foreign_keys=ON;
