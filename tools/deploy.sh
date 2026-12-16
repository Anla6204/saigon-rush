#!/bin/sh
# Run on the Jenkins Docker host. No host ports or source mounts are needed.
set -eu
: "${GIT_COMMIT:?Missing Git revision}"
name=saigonrush-web
image=saigon-rush:$GIT_COMMIT
candidate=$name-candidate
network=nginx-proxy-manager_default
probe() {
  for attempt in 1 2 3 4 5; do
    if docker exec "$1" wget -qO- http://127.0.0.1/ | grep -q 'game-canvas' &&
       docker exec "$1" wget -qO- http://127.0.0.1/levels/manifest.json | grep -q '"levels"'; then
      return 0
    fi
    sleep 2
  done
  return 1
}

docker network inspect "$network" >/dev/null
docker rm -f "$candidate" >/dev/null 2>&1 || true
docker run -d --name "$candidate" --network "$network" --restart unless-stopped   --memory=128m --cpus=1 --log-opt max-size=5m --log-opt max-file=2 "$image"
if ! probe "$candidate"; then
  docker logs --tail 30 "$candidate"
  docker rm -f "$candidate"
  exit 1
fi
docker rm -f "$name-previous" >/dev/null 2>&1 || true
if docker inspect "$name" >/dev/null 2>&1; then
  docker rename "$name" "$name-previous"
fi
rollback() {
  docker rm -f "$candidate" >/dev/null 2>&1 || true
  if docker inspect "$name-previous" >/dev/null 2>&1; then
    docker rename "$name-previous" "$name"
  fi
}
if ! docker rename "$candidate" "$name"; then rollback; exit 1; fi
# Let the proxy refresh Docker DNS before retiring the prior instance.
sleep 12
if ! probe "$name"; then
  docker rename "$name" "$candidate"
  rollback
  exit 1
fi
if docker inspect "$name-previous" >/dev/null 2>&1; then
  docker stop "$name-previous"
fi
