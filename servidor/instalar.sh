#!/bin/bash
# Prepara el servidor. Se puede repetir sin perder datos.
set -euo pipefail
R=/srv/ereal; W=$R/web
id ereal >/dev/null 2>&1 || useradd --system --home $R --shell /usr/sbin/nologin ereal
mkdir -p $R/{datos,archivos,privado,copias,estado} $R/node_modules/@vercel
ln -sfn $W/servidor/blob $R/node_modules/@vercel/blob
chown -R ereal:ereal $W; chown ereal:ereal $R/{datos,archivos,privado}; chmod 755 $R; chmod 750 $R/datos; chmod 700 $R/privado $R/copias
cat > $R/entorno <<E
EREAL_WEB=$W
EREAL_DATOS=$R/datos
EREAL_ARCHIVOS=$R/archivos
EREAL_PRIVADO=$R/privado
PORT=3000
E
cat > /etc/systemd/system/ereal-api.service <<E
[Unit]
Description=API de la web EReal PY
After=network-online.target
[Service]
User=ereal
EnvironmentFile=$R/entorno
ExecStart=/usr/bin/node --preserve-symlinks $W/servidor/servidor.mjs
Restart=always
RestartSec=3
UMask=0022
NoNewPrivileges=true
ProtectSystem=strict
ProtectHome=true
PrivateTmp=true
ReadWritePaths=$R/datos $R/archivos $R/privado
[Install]
WantedBy=multi-user.target
E
cat > /usr/local/sbin/ereal-actualizar <<'E'
#!/bin/bash
# Trae los cambios publicados en GitHub.
set -euo pipefail
W=/srv/ereal/web; g() { runuser -u ereal -- git -C $W "$@"; }
a=$(g rev-parse HEAD); g fetch -q origin main; b=$(g rev-parse origin/main)
if [ "$a" != "$b" ]; then
  g reset -q --hard origin/main
  runuser -u ereal -- /usr/local/sbin/ereal-dominio
  g diff --quiet "$a" "$b" -- api servidor || systemctl restart ereal-api
fi
if [ "$a" != "$b" ] && ! g diff --quiet "$a" "$b" -- servidor/instalar.sh; then
  exec bash $W/servidor/instalar.sh > /srv/ereal/estado/ultima-instalacion.txt 2>&1
fi
if ! cmp -s $W/servidor/Caddyfile /etc/caddy/Caddyfile && caddy validate --adapter caddyfile --config $W/servidor/Caddyfile >/dev/null 2>&1; then
  install -m 644 $W/servidor/Caddyfile /etc/caddy/Caddyfile; systemctl reload caddy
fi
E
cat > /usr/local/sbin/ereal-dominio <<'E'
#!/bin/bash
# Pone el dominio propio en las páginas publicadas y envía las reservas a través de este servidor.
cd /srv/ereal/web
grep -rlE 'ereal-py-web\.vercel\.app|erealpy-crm\.vercel\.app/api/public/booking' --include=*.html --include=*.js --include=robots.txt --exclude-dir=.git --exclude-dir=servidor --exclude-dir=api . \
 | xargs -r sed -i -e 's#ereal-py-web\.vercel\.app#www.erealpy.com#g' -e 's#https://erealpy-crm\.vercel\.app/api/public/booking#/api/agenda#g'
exit 0
E
cat > /usr/local/sbin/ereal-copia <<'E'
#!/bin/bash
# Copia diaria de proyectos y archivos; guarda 14 días.
set -euo pipefail
D=/srv/ereal/copias/$(date +%F); mkdir -p $D
tar -C /srv/ereal -czf $D/datos.tgz.parte datos; mv $D/datos.tgz.parte $D/datos.tgz
U=$(ls -d /srv/ereal/copias/*/archivos 2>/dev/null | grep -v "$D" | tail -1 || true)
rsync -a ${U:+--link-dest=$U} /srv/ereal/archivos/ $D/archivos/
ls -d /srv/ereal/copias/20* | head -n -14 | xargs -r rm -rf
E
chmod 755 /usr/local/sbin/ereal-*
for t in "actualizar|*:*:00" "copia|*-*-* 04:20:00"; do n=${t%%|*}
printf '[Unit]\nDescription=EReal PY %s\n[Service]\nType=oneshot\nExecStart=/usr/local/sbin/ereal-%s\n' $n $n > /etc/systemd/system/ereal-$n.service
printf '[Unit]\nDescription=EReal PY %s\n[Timer]\nOnCalendar=%s\nPersistent=true\n[Install]\nWantedBy=timers.target\n' $n "${t#*|}" > /etc/systemd/system/ereal-$n.timer; done
runuser -u ereal -- /usr/local/sbin/ereal-dominio
install -m 644 $W/servidor/Caddyfile /etc/caddy/Caddyfile
systemctl daemon-reload
[ -n "$(ls $R/datos/data 2>/dev/null)" ] || runuser -u ereal -- env $(cat $R/entorno) node $W/servidor/migrar.mjs
systemctl enable --now ereal-api ereal-actualizar.timer ereal-copia.timer
systemctl restart ereal-api; systemctl enable caddy; systemctl restart caddy
