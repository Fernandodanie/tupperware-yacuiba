-- CreateTable
CREATE TABLE "SobreNosotros" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "texto" TEXT NOT NULL,
    "imagenUrl" TEXT,
    "actualizadoEn" DATETIME NOT NULL
);

-- Insert default record
INSERT INTO "SobreNosotros" ("id", "texto", "imagenUrl", "actualizadoEn")
VALUES (1, 'TupperWare Yacuiba nació para acercar productos originales y de calidad a los hogares de Yacuiba, ofreciendo asesoramiento cercano, confianza y una experiencia de compra simple y personalizada.', NULL, CURRENT_TIMESTAMP);
