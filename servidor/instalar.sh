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
E=/srv/ereal/estado/copia.txt; m="Web: $(find $D/archivos -type f | wc -l) archivos"
if [ -f /srv/crm/privado/crm.env ]; then
  T=/srv/crm/copia; rm -rf $T; install -d -o crm -g crm -m 700 $T
  if c=$(runuser -u crm -- env $(cat /srv/crm/privado/crm.env) node /srv/ereal/web/servidor/copia-crm.mjs $T/crm 2>&1); then
    rm -rf $D/crm; mv $T/crm $D/crm; chown -R root:root $D/crm; m="$m | $c"
  else m="$m | ERROR en la copia del CRM: $(echo "$c" | grep -m1 -o 'Error: .*' | cut -c1-120)"; fi
  rm -rf $T
fi
# Copia fuera del servidor: repositorio privado de GitHub. «main» es la última y hay una rama por día de la semana (7 días).
export GIT_SSH_COMMAND="ssh -i /root/.copias/copias_ed25519 -o IdentitiesOnly=yes -o UserKnownHostsFile=/root/.copias/known_hosts -o StrictHostKeyChecking=yes -o ConnectTimeout=20"
github() {
  set -e
  local G=/srv/ereal/copias-github
  install -d -m 700 $G; cd $G
  [ -d .git ] || git init -q -b main
  rm -rf datos crm; cp -a /srv/ereal/datos datos
  rsync -a --delete --max-size=95m $D/archivos/ archivos/
  if [ -d $D/crm ]; then cp -a $D/crm crm; gunzip -f crm/crm.json.gz; fi
  printf 'Copia automática de EReal PY (%s).\n\n- datos: contenido de la web\n- archivos: fotos, presentaciones y brochures\n- crm: tablas, usuarios y documentos del CRM\n\nLa rama main es la última copia; dia-1 (lunes) a dia-7 (domingo) guardan la última semana.\n' "$(date '+%F %T')" > LEEME.md
  git add -A
  local c; c=$(git -c user.name="Servidor EReal PY" -c user.email=servidor@erealpy.com commit-tree -m "Copia $(date +%F)" "$(git write-tree)")
  git update-ref refs/heads/main $c
  timeout 1500 git push -q -f git@github.com:asa-academy/ereal-copias.git $c:refs/heads/main $c:refs/heads/dia-$(date +%u)
  git ls-files | wc -l
}
set +e; g=$(set -e; github 2>&1); r=$?; set -e
if [ $r = 0 ]; then m="$m | GitHub: OK, $(echo "$g" | tail -1) archivos"; else m="$m | ERROR en la copia de GitHub: $(echo "$g" | grep -v '^$' | head -2 | tr '\n' ' ' | cut -c1-200)"; fi
echo "$(date '+%F %T') $m" > $E
ls -d /srv/ereal/copias/20* | head -n -14 | xargs -r rm -rf
E
chmod 755 /usr/local/sbin/ereal-*
# ---- CRM (código privado en GitHub; se lee con una llave de solo lectura) ----
C=/srv/crm
id crm >/dev/null 2>&1 || useradd --system --home $C --shell /usr/sbin/nologin crm
install -d -o crm -g crm -m 750 $C; install -d -o crm -g crm -m 700 $C/.ssh $C/privado
[ -f $C/.ssh/id_ed25519 ] || runuser -u crm -- ssh-keygen -q -t ed25519 -N "" -C "servidor-ovh-erealpy" -f $C/.ssh/id_ed25519
cat > $C/.ssh/known_hosts <<'E'
github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl
E
chown crm:crm $C/.ssh/known_hosts
install -m 644 $C/.ssh/id_ed25519.pub $R/estado/crm-llave-publica.txt
# Llave propia para escribir solo en el repositorio de copias
install -d -m 700 /root/.copias; cp $C/.ssh/known_hosts /root/.copias/known_hosts
[ -f /root/.copias/copias_ed25519 ] || ssh-keygen -q -t ed25519 -N "" -C "servidor-ovh-copias" -f /root/.copias/copias_ed25519
chmod 600 /root/.copias/copias_ed25519; install -m 644 /root/.copias/copias_ed25519.pub $R/estado/copias-llave-publica.txt
cat > /etc/systemd/system/ereal-crm.service <<E
[Unit]
Description=CRM de EReal PY
After=network-online.target
ConditionPathExists=$C/actual
[Service]
User=crm
WorkingDirectory=$C/actual
EnvironmentFile=$C/privado/crm.env
Environment=NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOME=$C
ExecStart=/usr/bin/node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3001
Restart=always
RestartSec=3
NoNewPrivileges=true
ProtectSystem=strict
PrivateTmp=true
ReadWritePaths=$C
[Install]
WantedBy=multi-user.target
E
cat > /usr/local/sbin/ereal-crm-actualizar <<'E'
#!/bin/bash
# Construye la última versión del CRM y la activa solo si la construcción sale bien.
set -uo pipefail
C=/srv/crm; L=/srv/ereal/estado/crm.txt; P=/srv/ereal/privado/crm.env
di() { echo "$(date '+%F %T') $*" > $L; }
u() { runuser -u crm -- env HOME=$C NEXT_TELEMETRY_DISABLED=1 "$@"; }
[ -f $P ] && ! cmp -s $P $C/privado/crm.env && install -o crm -g crm -m 600 $P $C/privado/crm.env
v=$(u git ls-remote git@github.com:asa-academy/5fc-crm.git refs/heads/main 2>/dev/null | cut -c1-40)
[ -n "$v" ] || { [ -e $C/actual ] || di "ESPERANDO la llave de lectura en GitHub"; exit 0; }
[ -f $C/privado/crm.env ] || { di "ESPERANDO las claves de conexión"; exit 0; }
id=${v:0:10}-$(sha256sum $C/privado/crm.env | cut -c1-8)
[ "$(readlink $C/actual 2>/dev/null)" = "$C/v-$id" ] && exit 0
[ -e $C/fallo-$id ] && exit 0
di "CONSTRUYENDO $id"; D=$C/v-$id; rm -rf $D
if u git clone -q --depth 1 git@github.com:asa-academy/5fc-crm.git $D 2>$C/registro.txt \
  && (cd $D && u env $(cat $C/privado/crm.env) bash -c "npm ci --no-audit --no-fund && npx next build") >> $C/registro.txt 2>&1; then
  ln -sfn $D $C/actual.n && mv -T $C/actual.n $C/actual; systemctl restart ereal-crm; di "OK $id"
  ls -dt $C/v-* | tail -n +4 | xargs -r rm -rf; rm -f $C/fallo-*
else touch $C/fallo-$id; di "ERROR al construir $id"; fi
E
cat > /usr/local/sbin/ereal-crm-tarea <<'E'
#!/bin/bash
# Tareas diarias del CRM. Solo cuando el CRM de este servidor es el oficial (archivo servidor/crm-activo).
[ -e /srv/ereal/web/servidor/crm-activo ] || exit 0
r=$(curl -sS -m 300 -A "vercel-cron/1.0" -o /dev/null -w '%{http_code}' http://127.0.0.1:3001/api/cron/$1)
echo "$(date '+%F %T') $1 $r" > /srv/ereal/estado/tarea-$1.txt; [ "$r" = 200 ]
E
chmod 755 /usr/local/sbin/ereal-crm-*
printf '[Unit]\nDescription=Tarea del CRM %%i\n[Service]\nType=oneshot\nExecStart=/usr/local/sbin/ereal-crm-tarea %%i\n' > /etc/systemd/system/ereal-crm-tarea@.service
systemctl disable --now ereal-crm-task-due-reminders.timer >/dev/null 2>&1 || true; rm -f /etc/systemd/system/ereal-crm-task-due-reminders.timer
for t in "seguimiento-ventas|11:05" "task-automations|13:00"; do n=${t%%|*}
printf '[Timer]\nOnCalendar=*-*-* %s:00 UTC\nUnit=ereal-crm-tarea@%s.service\n[Install]\nWantedBy=timers.target\n' "${t#*|}" $n > /etc/systemd/system/ereal-crm-$n.timer; done
printf '[Unit]\nDescription=Actualizar el CRM\n[Service]\nType=oneshot\nTimeoutStartSec=1800\nExecStart=/usr/local/sbin/ereal-crm-actualizar\n' > /etc/systemd/system/ereal-crm-actualizar.service
printf '[Timer]\nOnBootSec=60\nOnUnitInactiveSec=60\n[Install]\nWantedBy=timers.target\n' > /etc/systemd/system/ereal-crm-actualizar.timer
# ---- fin CRM ----
for t in "actualizar|*:*:00" "copia|*-*-* 04:20:00"; do n=${t%%|*}
printf '[Unit]\nDescription=EReal PY %s\n[Service]\nType=oneshot\nExecStart=/usr/local/sbin/ereal-%s\n' $n $n > /etc/systemd/system/ereal-$n.service
printf '[Unit]\nDescription=EReal PY %s\n[Timer]\nOnCalendar=%s\nPersistent=true\n[Install]\nWantedBy=timers.target\n' $n "${t#*|}" > /etc/systemd/system/ereal-$n.timer; done
runuser -u ereal -- /usr/local/sbin/ereal-dominio
install -m 644 $W/servidor/Caddyfile /etc/caddy/Caddyfile
systemctl daemon-reload
[ -n "$(ls $R/datos/data 2>/dev/null)" ] || runuser -u ereal -- env $(cat $R/entorno) node $W/servidor/migrar.mjs
systemctl enable --now ereal-api ereal-actualizar.timer ereal-copia.timer
systemctl enable ereal-crm; systemctl enable --now ereal-crm-actualizar.timer ereal-crm-seguimiento-ventas.timer ereal-crm-task-automations.timer
systemctl restart ereal-api; systemctl enable caddy; systemctl restart caddy
systemctl start --no-block ereal-copia.service
# revisión de copias: 4
