#!/bin/bash
# Uma cópia do banco por dia em /backups. Roda no serviço "backup" do
# docker-compose.prod.yml. Pra voltar uma cópia: README, "Backup".
set -u
umask 077 # as cópias têm os dados de todo mundo: só o dono do servidor lê

# os Termos prometem descartar as cópias em até 30 dias
KEEP_DAYS=28 # apaga as que completaram 29

# "docker stop" interrompe na hora, sem esperar o sleep
trap 'exit 0' TERM INT

while true; do
  file="/backups/kanbular-$(date +%Y-%m-%d-%H%M%S).dump"

  # escreve com outro nome e só no fim troca: um .dump é sempre uma cópia inteira
  if pg_dump --format=custom --file="$file.part" && pg_restore --list "$file.part" > /dev/null; then
    mv "$file.part" "$file"
    echo "cópia pronta: $file ($(du -h "$file" | cut -f1))"
    wait_for=86400
  else
    rm -f "$file.part"
    echo "ERRO: a cópia do banco falhou; tento de novo em 10 minutos" >&2
    wait_for=600
  fi

  find /backups -name 'kanbular-*.dump*' -mtime +$KEEP_DAYS -delete

  sleep $wait_for &
  wait $!
done
