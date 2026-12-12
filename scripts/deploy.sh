#!/usr/bin/env bash
set -euo pipefail

deploy_path=${1:?Deploy directory required}
release=${2:?Release directory required}
current="$deploy_path/current"
unset BACKEND_IMAGE FRONTEND_IMAGE

exec 9>"$deploy_path/.deploy.lock"
flock -x 9

if [[ ! -f "$deploy_path/.env" ]]; then
  echo "Missing $deploy_path/.env" >&2
  exit 1
fi

previous=
if [[ -L "$current" ]]; then
  previous=$(readlink -f "$current")
  if [[ ! -f "$previous/images.env" || ! -f "$previous/compose.prod.yml" ]]; then
    echo 'The current release is missing its Compose file or image references.' >&2
    exit 1
  fi
fi

if [[ ! -f "$release/images.env" ]]; then
  backend_image=${3:?Backend image required for a new release}
  frontend_image=${4:?Frontend image required for a new release}
  printf 'BACKEND_IMAGE=%s\nFRONTEND_IMAGE=%s\n' "$backend_image" "$frontend_image" > "$release/images.env"
fi

compose() {
  local directory=$1
  shift
  docker compose --env-file "$deploy_path/.env" --env-file "$directory/images.env" \
    -f "$directory/compose.prod.yml" "$@"
}

check_health() {
  local domain body code attempt
  domain=$(compose "$1" exec -T caddy printenv APP_DOMAIN) || return 1
  if [[ ! "$domain" =~ ^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+$ ]]; then
    echo 'APP_DOMAIN must be a DNS hostname for production HTTPS.' >&2
    return 1
  fi

  # Verify the certificate and the routes on this VPS even during DNS propagation.
  local -a request=(curl --fail --silent --show-error --max-time 5 --noproxy '*' --resolve "$domain:443:127.0.0.1")
  for ((attempt = 1; attempt <= 24; attempt++)); do
    if body=$("${request[@]}" "https://$domain/api/health" 2>/dev/null) &&
      grep -Eq '"status"[[:space:]]*:[[:space:]]*"UP"' <<< "$body" &&
      code=$("${request[@]}" --output /dev/null --write-out '%{http_code}' "https://$domain/" 2>/dev/null) &&
      [[ "$code" == 200 ]]; then
      echo "HTTPS health and frontend checks passed for $domain."
      return 0
    fi
    sleep 5
  done
  "${request[@]}" "https://$domain/api/health" || true
  echo "HTTPS health or frontend check failed for $domain." >&2
  return 1
}

promote() {
  local pending="$deploy_path/.current-${release##*/}"
  ln -sfn "$release" "$pending" && mv -Tf "$pending" "$current"
}

compose "$release" config --quiet
compose "$release" pull backend frontend caddy
if compose "$release" up -d --wait --wait-timeout 120 && check_health "$release" && promote; then
  exit 0
fi

echo 'Deployment failed. Restoring the previous release.' >&2
if [[ -n "$previous" ]]; then
  if compose "$previous" up -d --pull never --wait --wait-timeout 120 && check_health "$previous"; then
    echo "Restored $previous."
  else
    echo "Rollback failed. Inspect the Compose services for $previous." >&2
  fi
else
  echo 'No previous release exists. Stopping the failed application containers.' >&2
  compose "$release" stop caddy frontend backend || true
fi
exit 1
