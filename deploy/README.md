# Probar en local y desplegar

## Probar en local

Windows, con XAMPP y Node 24.7 o posterior. En PowerShell, en la raíz del proyecto:

```powershell
npm install
npm run local
```

Abre <http://localhost:8080>. La orden:

- Arranca la MariaDB de XAMPP si está parada (se queda en marcha al salir). Usa las credenciales de `.env`, y solo una base de este equipo.
- Aplica las migraciones, pone las lecciones y, si hay `private-boards`, sube y publica sus placas en la base local. Una placa que retires desde el panel se queda retirada.
- Construye el sitio en `node_modules/.cache/curso-local` (git lo ignora; sin las placas privadas dentro: las sirve la API).
- Sirve sitio y API en la misma dirección, con las cabeceras de `apps/web/public/_headers`.

Los correos no se envían: quedan en `apps/api/buzon/` y su enlace sale en la consola. `Ctrl+C` apaga el servidor. Tras cambiar el código, vuelve a arrancarlo. Otro puerto: `npm run local -- --puerto 8090`.

**Administrador.** Crea una cuenta en el curso, confirma el correo con el enlace de la consola y, en otra terminal, `node tools/admin.mjs tu-correo@ejemplo.com`. El panel está en <http://localhost:8080/admin/>.

**Desde el móvil.** `npm run local -- --red` y abre en el móvil la dirección `http://192.168.…:8080` que muestra (misma wifi; si Windows pregunta, permite Node solo en redes privadas). Cualquiera en esa red puede entrar y las contraseñas viajan sin cifrar: usa una de prueba y apágalo al acabar. Sin https no hay app instalable ni service worker; eso solo se prueba en `localhost` o ya desplegado.

El service worker guarda el sitio en `localhost:8080`: tras reconstruir, la versión nueva se ve a la segunda carga.

## Desplegar (más adelante)

Nada de esto se ha ejecutado en un servidor real. Sitio en Cloudflare Pages (`www.`), API y MySQL en un VPS de Hetzner (`api.`). Contratar, crear cuentas y aceptar condiciones (incluidos los contratos de encargo del art. 28) lo hace el autor. Antes de abrir: `docs/FASE-4.md` (paso 6) y `docs/legal/README.md`.

| Archivo | Va a |
|---|---|
| `env.ejemplo` | `/srv/curso/app/.env` (lo crea `mysql/crear-usuarios.sh`) |
| `nginx-api.conf` | `/etc/nginx/sites-available/curso-api` |
| `ecosystem.config.cjs` | PM2, desde el propio repositorio |
| `mysql/curso.cnf`, `mysql/crear-usuarios.sh`, `mysql/permisos.sql` | MySQL |
| `copia.sh`, `restaurar.sh`, `actualizar.sh` | se usan desde el repositorio |
| `systemd/*`, `logrotate-curso` | `/etc/systemd/system/`, `/etc/logrotate.d/curso` |

### 1. Servidor y cortafuegos

Hetzner CX23 en la UE, Ubuntu 24.04, con tu clave SSH. En el panel, un Cloud Firewall que solo deje entrar 22, 80 y 443 (TCP). Como root:

```sh
apt update && apt full-upgrade -y
apt install -y nginx mysql-server certbot python3-certbot-nginx git ufw age rsync unattended-upgrades curl
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw enable
printf 'PasswordAuthentication no\n' > /etc/ssh/sshd_config.d/00-curso.conf && systemctl reload ssh
dpkg-reconfigure -plow unattended-upgrades
```

Comprueba que puedes abrir otra sesión SSH antes de cerrar esta. El puerto 3000 (API) y el de MySQL no se abren nunca.

Node 24, desde el repositorio apt de NodeSource siguiendo sus instrucciones actuales (<https://github.com/nodesource/distributions>); tiene que quedar en `/usr/bin/node`, versión 24.7 o posterior. Después:

```sh
npm install -g pm2
adduser --disabled-password --gecos "" curso
install -d -o curso -g curso /srv/curso
runuser -u curso -- git clone https://github.com/jotolmor/curso-electronica-multimedia.git /srv/curso/app
cd /srv/curso/app && runuser -u curso -- env HOME=/home/curso npm ci --omit=dev
```

### 2. DNS y certificado

El dominio, en Cloudflare. Registros `A` (y `AAAA`) de `api` a la IP del servidor, en **solo DNS** (nube gris). Cuando resuelva:

```sh
certbot certonly --nginx -d api.cursoelectronicamultimedia.com
cp /srv/curso/app/deploy/nginx-api.conf /etc/nginx/sites-available/curso-api
ln -s /etc/nginx/sites-available/curso-api /etc/nginx/sites-enabled/
rm /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx
certbot renew --dry-run
```

### 3. MySQL

```sh
cp /srv/curso/app/deploy/mysql/curso.cnf /etc/mysql/mysql.conf.d/zz-curso.cnf && systemctl restart mysql
cd /srv/curso/app
bash deploy/mysql/crear-usuarios.sh
(set -a; . /etc/curso/migraciones.env; set +a; runuser -u curso -- npm run db:crear && runuser -u curso -- npm run db:lecciones)
mysql < deploy/mysql/permisos.sql
```

Tres usuarios: `curso_migraciones` (esquema; su contraseña solo la lee root), `curso_api` (datos, tabla a tabla) y `curso_copia` (solo lectura, sin contraseña).

### 4. Correo (Brevo)

1. En Brevo, añade y autentica el dominio. Copia en el DNS de Cloudflare **exactamente** los registros que muestre (código de Brevo y DKIM), en solo DNS.
2. SPF: un único registro `TXT` en la raíz. Si solo envía Brevo, `v=spf1 include:spf.brevo.com ~all`; si el buzón de contacto es de otro proveedor, los dos `include` en el mismo registro.
3. DMARC: `TXT` en `_dmarc`, `v=DMARC1; p=none; rua=mailto:<tu buzón>`. Tras unas semanas sin fallos, `p=quarantine`.
4. Remitente `no-responder@cursoelectronicamultimedia.com`. Crea una clave de la API (v3) y ponla en `BREVO_API_KEY` (`/srv/curso/app/.env`).
5. Si Brevo restringe por IP autorizada, añade la IPv4 y la IPv6 del servidor.
6. Sin seguimiento de aperturas ni de clics. En el correo de prueba, el enlace tiene que apuntar a `www.cursoelectronicamultimedia.com/#cuenta/…`, sin redirecciones, y las cabeceras deben dar SPF, DKIM y DMARC correctos.

### 5. Arrancar la API

```sh
runuser -u curso -- env HOME=/home/curso pm2 start /srv/curso/app/deploy/ecosystem.config.cjs
runuser -u curso -- env HOME=/home/curso pm2 save
env PATH=$PATH:/usr/bin pm2 startup systemd -u curso --hp /home/curso
cp /srv/curso/app/deploy/logrotate-curso /etc/logrotate.d/curso && chmod 644 /etc/logrotate.d/curso
curl https://api.cursoelectronicamultimedia.com/api/v1/salud     # {"ok":true}
```

Un solo proceso: los límites de peticiones viven en memoria. Si no arranca, `pm2 logs curso-api` (como `curso`) dice qué variable falta.

### 6. Copias, restauración y limpieza

En **tu equipo**, `age-keygen -o copia-curso.key` (guarda la clave privada en dos sitios fuera del servidor: sin ella no hay copias). En el servidor:

```sh
echo 'age1…tu clave pública…' > /etc/curso/copia.pub
chmod 755 /etc/curso && chmod 644 /etc/curso/copia.pub    # migraciones.env sigue siendo solo de root
install -d -o curso_copia -g curso_copia -m 700 /var/backups/curso
cp /srv/curso/app/deploy/systemd/* /etc/systemd/system/ && systemctl daemon-reload
systemctl enable --now curso-copia.timer curso-limpieza.timer
systemctl start curso-copia.service curso-limpieza.service
journalctl -u curso-copia -u curso-limpieza -n 20
```

Una copia en el mismo servidor no basta. Opciones: las copias de Hetzner o un Storage Box en la UE, con `CURSO_DESTINO=usuario@host:carpeta/` en `/etc/curso/copia.conf` y una clave SSH para `curso_copia` (necesitará una carpeta personal: `usermod -d /var/lib/curso_copia curso_copia`). Se guardan 30 días (`CURSO_DIAS`); ese plazo y el de los registros (14 días) van en la política de privacidad y en el registro de actividades.

**Probar la restauración** (antes de abrir y de vez en cuando): sube la clave privada a `/root`, restaura y bórrala.

```sh
bash /srv/curso/app/deploy/restaurar.sh /var/backups/curso/<copia>.sql.gz.age /root/copia-curso.key
mysql -e "DROP DATABASE curso_restauracion"; shred -u /root/copia-curso.key
```

**Recuperar producción:** `pm2 stop curso-api`, `restaurar.sh <copia> <clave> curso_electronica --sustituir`, `pm2 start curso-api`. Las cuentas borradas después de la copia reaparecen: vuelve a borrarlas.

### 7. Sitio en Cloudflare Pages

Crea antes la rama `produccion` en GitHub y un proyecto de Pages conectado al repositorio:

| Ajuste | Valor |
|---|---|
| Rama de producción | `produccion` |
| Directorio raíz | la raíz del repositorio (vacío) |
| Comando de construcción | `npm run build` |
| Carpeta de salida | `apps/web/dist` |
| Variable `NODE_VERSION` | `24` |
| Variable `VITE_API_URL` (solo producción) | `https://api.cursoelectronicamultimedia.com/api/v1` |

- Dominio personalizado `www.cursoelectronicamultimedia.com`, y una regla de redirección del dominio sin `www` a `www`.
- No actives Web Analytics, Rocket Loader, ofuscación de correos, Zaraz ni retos contra bots: inyectan scripts o cookies.
- Las cabeceras salen de `apps/web/public/_headers` (`apps/web/test/cabeceras.test.mjs` las comprueba). La primera vez, puedes publicar con `Content-Security-Policy-Report-Only` en lugar de `Content-Security-Policy`, mirar la consola y volver a ponerla.
- Las vistas previas no tienen API (su origen no está en `API_ORIGENES`).

Después: crea tu cuenta, `cd /srv/curso/app && runuser -u curso -- node tools/admin.mjs <correo>`, y sube la placa Samsung desde `https://www.cursoelectronicamultimedia.com/admin/` (nunca por el repositorio).

### 8. Actualizar y volver atrás

Primero la API, después el sitio:

```sh
bash /srv/curso/app/deploy/actualizar.sh origin/main     # hace copia, instala, migra, reinicia y comprueba
```

y avanza la rama `produccion` (Pages construye sola).

- Sitio: en Pages, «Rollback» al despliegue anterior.
- API: `actualizar.sh <commit anterior>` (el actualizador muestra el que había). Las migraciones no se deshacen: si hubo alguna y la versión anterior no la admite, restaura además la copia hecha justo antes.
- Si cambian `nginx-api.conf`, `systemd/` o `logrotate-curso`, vuelve a copiarlos.
