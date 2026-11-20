# GUÍA DE ARRANQUE LIMPIO Y MANTENIMIENTO — TUPPERWARE YACUIBA V3

Esta guía contiene los procedimientos estandarizados para iniciar, detener, respaldar y verificar el proyecto **Tupperware Yacuiba V3** en entornos locales o de pre-producción sin riesgo de pérdida de datos.

---

## ⚠️ REGLA DE ORO: CUÁNDO NUNCA USAR `docker compose down -v`

> [!CAUTION]
> **NUNCA ejecute `docker compose down -v` o `docker volume rm` en este proyecto.**
>
> La bandera `-v` (**volumes**) borra de manera permanente e irreversible:
> 1. `tupperware-yacuiba_pgdata`: Toda la base de datos PostgreSQL (usuarios, productos, ventas, pedidos, cupones, auditoría).
> 2. `tupperware-yacuiba_uploads`: Todas las imágenes de productos, banners y **la fotografía original de la propietaria en Sobre Nosotros**.
> 3. `tupperware-yacuiba_ml_models`: Modelos entrenados y métricas de Machine Learning.
>
> Para detener los contenedores de forma segura, use **únicamente**:
> ```bash
> docker compose down
> ```

---

## 1. Detección y Resolución de Conflictos en Puertos (8080 y 5432)

Antes de levantar el proyecto, asegúrese de que ninguna otra aplicación (u otra copia de Docker) esté utilizando el puerto 8080 o 5432.

### En Windows (PowerShell)
```powershell
# 1. Comprobar si hay procesos escuchando en los puertos
Get-NetTCPConnection -LocalPort 8080,5432 -State Listen -ErrorAction SilentlyContinue |
  Select-Object LocalAddress,LocalPort,OwningProcess

# 2. Si un PID aparece ocupando el puerto (ejemplo PID 1234), identificar quién es:
Get-CimInstance Win32_Process -Filter "ProcessId=1234" |
  Select-Object ProcessId,Name,CommandLine

# 3. Si es un contenedor Docker previo de este mismo proyecto, detenerlo ordenadamente:
docker compose down

# 4. Si es un proceso ajeno, NO lo termine a ciegas; libere el puerto cerrando la aplicación correspondiente.
```

### En Linux / macOS (Bash)
```bash
# 1. Comprobar procesos en puertos
sudo lsof -i :8080 -i :5432 || sudo ss -tulpn | grep -E '8080|5432'

# 2. Identificar el proceso y detener solo si es seguro
docker compose down
```

---

## 2. Respaldo de Seguridad Antes de Mantenimiento

Siempre genere una copia de seguridad física antes de cambios o demostraciones importantes:

### En Windows (PowerShell)
```powershell
# Usar el script de respaldo automatizado del proyecto
.\scripts\backup-db.ps1

# Los dumps se guardan en el directorio .\backups\ con timestamp:
# Ejemplo: backups\tupperware-YYYYMMDDTHHMMSSZ.dump
```

### En Linux / macOS (Bash)
```bash
# Otorgar permisos y ejecutar el script bash
chmod +x ./scripts/backup-db.sh
./scripts/backup-db.sh
```

---

## 3. Arranque Limpio del Proyecto

Para iniciar el sistema garantizando que las últimas modificaciones de código y configuración de Nginx se reflejen correctamente:

### En Windows (PowerShell)
```powershell
# 1. Posicionarse en la raíz del proyecto
cd d:\tupperware-yacuiba

# 2. Reconstruir imágenes si hubo cambios en frontend o backend y levantar servicios
docker compose up -d --build

# 3. Verificar estado de salud de los 4 contenedores
docker compose ps

# 4. Probar que la API responda saludablemente
curl.exe -i http://localhost:8080/api/health
```

### En Linux / macOS (Bash)
```bash
cd /ruta/al/proyecto/tupperware-yacuiba

# Reconstruir y levantar
docker compose up -d --build

# Verificar contenedores
docker compose ps

# Verificar healthcheck
curl -i http://localhost:8080/api/health
```

---

## 4. Verificación y Acceso al Sistema

Una vez arriba:
- **Tienda Pública:** `http://localhost:8080/`
- **Panel Administrativo:** `http://localhost:8080/admin/dashboard.html`
- **Login Administrativo:** `http://localhost:8080/login.html`
- **Credenciales Admin:**
  - Teléfono: `70000000`
  - Contraseña: `AdminYacuiba2026!`

### Para evitar problemas de caché en navegadores (como Opera/Chrome):
- Presione `Ctrl + F5` o `Ctrl + Shift + R` en su navegador para forzar la recarga de los estilos y scripts actualizados (`v3.1`).

---

## 5. Parada Segura del Proyecto

Cuando termine la jornada o finalice la defensa académica:

```bash
docker compose down
```

*(Esto apaga los contenedores y redes liberando los puertos 8080 y 5432, manteniendo el 100% de los datos intactos).*
