# REPORTE DE CIERRE FUNCIONAL — 15/11/2026

## 1. Resumen de cambios

Sobre el ZIP **`tupperware-yacuiba-v2-historial-real-20261115.zip`** aprobado por el propietario:
- Protección del rol `ml_lectura` contra claves ausentes, vacías o de menos de 16 caracteres **antes de crear/alterar roles**.
- La contraseña se transmite por **stdin** codificada como base64 UTF-8; sin `docker compose exec --env` ni argumento `-v` con secreto.
- Verificación adicional de presencia del hash (`rolpassword IS NOT NULL`) sin mostrarlo.
- Página de predicción: tarjetas **"solo pedidos entregados"** y nota de `ML_DIAS_CIERRE` (**15 días** de forma predeterminada).
- Guía final de validación `docs/VALIDACION-FINAL.md`, PowerShell primero y Bash después, con 10 pasos y plantilla PASS/FAIL/NO EJECUTADO.

## 2. Archivos modificados / creados

**Modificados:** `scripts/crear-rol-lectura-ml.sql`, `.sh`, `.ps1`; `scripts/verificar-rol-ml.sql`; `tests/test_rol_ml_scripts.py`; `frontend/admin/predicciones.html`; `README.md`; `docs/DESPLIEGUE.md`, `docs/VERSION-INTEGRADA.md`, `docs/PENDIENTES-MEJORAS.md`, `docs/PROGRESO.md`.

**Creados:** `docs/VALIDACION-FINAL.md`, este reporte y su checklist. **No se modificaron** el esquema Prisma, contratos 7.4/7.5, endpoints, `backend/src/*` ni `frontend/js/*`. Las rutas históricas `/uploads/banner/` se conservan.

## 3. Decisiones y consideraciones

- **Salida 3 de psql:** la orden `\quit 3` no proporciona un código 3 portable en las versiones estándar de `psql`. Se emplea el equivalente comprobable según su manual: **`\set ON_ERROR_STOP on` y `RAISE EXCEPTION` antes de los comandos que alteran el rol**; `psql` no interactivo devuelve 3. Fuente: [documentación oficial de PostgreSQL, ON_ERROR_STOP](https://www.postgresql.org/docs/current/app-psql.html). **Esto está implementado, pero la comprobación real con `psql` aún está pendiente.**
- Se emplea `\set ml_password_b64 ...` por **stdin**; el SQL decodifica a una variable privada `ml_password` y escapa la contraseña con `:'ml_password'` en las sentencias SQL. `\getenv` queda como alternativa manual si no se envía base64. El contenido de stdin no se guarda en el repositorio, pero base64 **no es cifrado** y los terminales con trazas de I/O deben evitarse.
- Los envoltorios validan previamente longitud; la validación SQL es la última barrera. Los errores de contraseña ausente, vacía o corta se producen **antes de `CREATE ROLE` o `ALTER ROLE`**. Ningún secreto se imprime ni aparece en argumentos de `docker`.
- La verificación de `pg_authid.rolpassword` presupone que el usuario de PostgreSQL configurado por `POSTGRES_USER` tiene permisos para inspeccionarlo. En el contenedor Postgres inicial, la cuenta creada por `POSTGRES_USER` es superusuaria; **no se verificó en otro entorno real**.
- El texto del cierre de mes es **estático**: muestra el valor predeterminado `15`, más el nombre de variable `ML_DIAS_CIERRE`. Con otros valores configurados debe editarse la nota en HTML; mostrar el valor dinámico real requeriría actualizar la API o el JS de predicciones, fuera del alcance de cambios autorizado (solo HTML). Esto se registra como limitación explícita.
- `docker compose down -v` en la guía aparece **solo bajo advertencia de instalación desechable con `COMPOSE_PROJECT_NAME` distinto del negocio**. No se ejecutó. No sobrescribir `.env` existente ni eliminar volúmenes reales.

## 4. Pruebas realmente ejecutadas

Desde la raíz de un árbol extraído del ZIP de partida:

| Comando / verificación | Resultado |
|---|---|
| `bash -n scripts/crear-rol-lectura-ml.sh` | Código 0; sintaxis Bash válida |
| `python -m pytest -q tests/test_rol_ml_scripts.py` | **6 passed, 1 skipped**. Secreto solo en stdin, sin argv, longitudes inválidas y análisis de guardia SQL. |
| `PYTHONPATH=ml-service python -m pytest -q tests/test_rol_ml_scripts.py ml-service/tests/test_historial.py tests/test_revision_real_ml.py` | **17 passed, 1 skipped** |
| `PYTHONPATH=ml-service python -m pytest -q tests/browser/test_historial_predicciones_playwright.py` | **6 passed**; panel con JS real y API simulada |
| `PYTHONPATH=ml-service python -m pytest -q tests/test_cierre_documentacion.py tests/test_rol_ml_scripts.py ml-service/tests/test_historial.py tests/test_revision_real_ml.py tests/browser/test_historial_predicciones_playwright.py` | **26 passed, 1 skipped** (verificación documental y regresiones) |
| Comparación de bytes respecto al ZIP de partida | `frontend/js/*` y `backend/src/*` **sin cambios**; solo los archivos autorizados fueron modificados |
| Prueba local con Docker simulado que captura argv/stdin | Dentro de `test_rol_ml_scripts.py`, **aprobada**; no equivale a `ps` real en Docker |

**Nota:** una primera ejecución conjunta sin `PYTHONPATH=ml-service` terminó con `ModuleNotFoundError: app` durante la colección de pruebas. Se corrigió el comando de ejecución y la siguiente pasó. No se cuenta el intento inicial como aprobado.

| Repetición desde extracción limpia del ZIP final | **26 passed, 1 skipped** con el mismo comando de la batería conjunta; ZIP íntegro comprobado por CRC |

## 5. NO EJECUTADO — no considerado aprobado

- **`psql` y PostgreSQL no están instalados en este entorno**: no se ejecutaron los rechazos de variable ausente, vacía o corta contra un rol existente; la conservación del hash entre intentos es **prueba preparada, no ejecutada**. La nueva prueba condicional comprueba esos tres casos (exit 3, hash intacto), cambio válido del hash, y exige `TUPPERWARE_TEST_PG_DSN`, sufijo `_ml_test`, `TUPPERWARE_TEST_PG_ISOLATED_CLUSTER=CONFIRMO_AISLADO`, `psql` y psycopg. **Usar un clúster desechable independiente.**
- **PowerShell no está disponible localmente:** no se ejecutó el `.ps1`; se inspeccionó estáticamente, con comprobaciones de stdin, argumentos y base64.
- **Docker real no está disponible:** no se compiló esta revisión ni se validaron servicios, WOFF2, sesiones, persistencia, backups o TLS. La validación que el propietario informó de una revisión anterior no valida estos cambios.
- **No se ejecutó `docker compose down -v`**, importación de productos, borrado de archivos de clientes, restauración ni despliegue. No se tocaron bases ni archivos privados.

### Comandos para el propietario

Leer `docs/VALIDACION-FINAL.md` y ejecutar sus 10 pasos en la versión extraída, registrando resultados. Para comprobación aislada del rol:

```powershell
# Sólo en CLÚSTER PostgreSQL de prueba separado, BD terminada en _ml_test.
$env:TUPPERWARE_TEST_PG_DSN = 'postgresql://USUARIO:CLAVE@HOST_AISLADO:5432/tupperware_ml_test'
$env:TUPPERWARE_TEST_PG_ISOLATED_CLUSTER = 'CONFIRMO_AISLADO'
python -m pytest -v tests/test_rol_ml_scripts.py
Remove-Item Env:TUPPERWARE_TEST_PG_DSN,Env:TUPPERWARE_TEST_PG_ISOLATED_CLUSTER
```

No ejecutar contra el clúster comercial: los roles PostgreSQL son globales y la prueba cambia la clave de prueba.

## 6. Privacidad, seguridad y exclusiones

No se copiaron bases SQLite/PostgreSQL, respaldos, `.env`, teléfonos, datos de clientes ni credenciales. El test usa contraseñas **exclusivamente ficticias**, sin escribir valores reales. El ZIP fue comprobado con **336 archivos**, sin errores CRC; en él se excluyen `.env`, `.db`, `.bak`, `.dump`, `node_modules`, `__pycache__`, `.pytest_cache`, `.git` y archivos temporales. El `package-lock.json` original sigue intacto (SHA-256 `61a9fe564d0a1fcf14faf529fd1ee730f16b04ae0bc3b11fd76e472fe1ed4ef5`).

## 7. Pendientes / cierre

El **desarrollo funcional queda cerrado** tras esta entrega, pero la **aceptación operativa depende de los resultados del propietario**. Pendientes: prueba `psql` de hash intacto y clave válida, ejecución PowerShell, Docker real completo, catálogo real, imágenes definitivas, contraste en equipo físico, copia/restauración y HTTPS si se publica. Se registran en `docs/PENDIENTES-MEJORAS.md` y la checklist de cierre. No se realizaron más cambios funcionales.


## Anexo — revisión final 17/11/2026

Se añadió Paso 0 (PowerShell/Bash), se corrigió el contador de intentos en PowerShell, se especificó UTF-8 en lectores de SQL `.ps1` y el test de rol se omite con causa explícita si faltan tablas Prisma en `_ml_test`. **Resultado local:** 29 passed, 2 skipped; PostgreSQL y PowerShell real no ejecutados. Ver `REPORTE-AJUSTE-FINAL-20261117.md` para comandos y detalle.
