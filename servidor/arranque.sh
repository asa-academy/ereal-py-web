#!/bin/bash
# Puesta en marcha del servidor de EReal PY
set -uo pipefail
export DEBIAN_FRONTEND=noninteractive NEEDRESTART_MODE=a
E=/srv/ereal/estado; mkdir -p $E; L=$E/instalacion.txt; : > $L; chmod 755 /srv/ereal $E
paso() { echo "$(date +%T) $*" >> $L; }
ok() { local n=$1; shift; if "$@" >> $L 2>&1; then paso "OK $n"; else paso "ERROR $n"; exit 1; fi; }
for i in $(seq 60); do getent hosts github.com >/dev/null && break; sleep 5; done
A="apt-get -o DPkg::Lock::Timeout=600 -y -q"
ok indices $A update
ok base $A install ca-certificates curl gnupg git rsync ufw unattended-upgrades fail2ban
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/caddy.gpg
echo "deb [signed-by=/usr/share/keyrings/caddy.gpg] https://dl.cloudsmith.io/public/caddy/stable/deb/debian any-version main" > /etc/apt/sources.list.d/caddy.list
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource.gpg.key | gpg --dearmor --yes -o /usr/share/keyrings/nodesource.gpg
echo "deb [signed-by=/usr/share/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" > /etc/apt/sources.list.d/nodesource.list
ok repositorios $A update
ok programas $A install caddy nodejs
ufw allow 22/tcp; ufw allow 80/tcp; ufw allow 443; ok cortafuegos ufw --force enable
printf 'APT::Periodic::Update-Package-Lists "1";\nAPT::Periodic::Unattended-Upgrade "1";\n' > /etc/apt/apt.conf.d/20auto-upgrades
printf 'Unattended-Upgrade::Origins-Pattern { "site=dl.cloudsmith.io"; "site=deb.nodesource.com"; };\nUnattended-Upgrade::Automatic-Reboot "true";\nUnattended-Upgrade::Automatic-Reboot-Time "08:30";\n' > /etc/apt/apt.conf.d/52ereal
printf 'http:// {\n\troot * /srv/ereal/estado\n\tfile_server browse\n}\n' > /etc/caddy/Caddyfile; ok estado systemctl restart caddy
id ereal >/dev/null 2>&1 || useradd --system --home /srv/ereal --shell /usr/sbin/nologin ereal
mkdir -p /srv/ereal/web /srv/ereal/privado; chown ereal:ereal /srv/ereal/web /srv/ereal/privado; chmod 700 /srv/ereal/privado
[ -d /srv/ereal/web/.git ] || ok codigo runuser -u ereal -- env HOME=/srv/ereal git clone -q https://github.com/asa-academy/ereal-py-web.git /srv/ereal/web
[ -e /srv/ereal/privado/clave-intranet ] || { printf %s "$1" > /srv/ereal/privado/codigo-alta; chown ereal:ereal /srv/ereal/privado/codigo-alta; chmod 600 /srv/ereal/privado/codigo-alta; }
ok web bash /srv/ereal/web/servidor/instalar.sh
paso "TERMINADO"
