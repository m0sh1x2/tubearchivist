#!/usr/bin/env bash
# Build the local Tube Archivist image and push it to the Zot registry.
# Usage:
#   make build
#   make image
#   ./deploy.sh
#   make build TAG=dev PLATFORM=linux/amd64

set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

REGISTRY="${REGISTRY:-192.168.0.9:5000}"
IMAGE_NAMESPACE="${IMAGE_NAMESPACE:-home}"
IMAGE_NAME="${IMAGE_NAME:-tubearchivist}"
PLATFORM="${PLATFORM:-linux/arm64}"
IMAGE="${REGISTRY}/${IMAGE_NAMESPACE}/${IMAGE_NAME}"
SETTINGS_PATH="backend/config/settings.py"

need_cmd() {
    if ! command -v "$1" >/dev/null 2>&1; then
        echo "missing required command: $1" >&2
        exit 1
    fi
}

base_version() {
    local version
    version="$(sed -n 's/^TA_VERSION = "\(.*\)"$/\1/p' "$SETTINGS_PATH")"
    if [[ -z "${version}" ]]; then
        echo "could not read TA_VERSION from ${SETTINGS_PATH}" >&2
        exit 1
    fi
    printf '%s\n' "${version}"
}

registry_tags() {
    curl -fsS "http://${REGISTRY}/v2/${IMAGE_NAMESPACE}/${IMAGE_NAME}/tags/list" \
        | python3 -c 'import json,sys
data=json.load(sys.stdin)
for tag in data.get("tags") or []:
    print(tag)'
}

next_version() {
    local base="$1"
    local max=0
    local tag
    local suffix

    if curl -fsS "http://${REGISTRY}/v2/${IMAGE_NAMESPACE}/${IMAGE_NAME}/tags/list" >/dev/null 2>&1; then
        while IFS= read -r tag; do
            if [[ "${tag}" =~ ^${base}-([0-9]+)$ ]]; then
                suffix="${BASH_REMATCH[1]}"
                if (( suffix > max )); then
                    max="${suffix}"
                fi
            fi
        done < <(registry_tags)
    fi

    printf '%s-%s\n' "${base}" "$((max + 1))"
}

need_cmd docker
need_cmd curl
need_cmd python3

if ! curl -fsS "http://${REGISTRY}/v2/" >/dev/null; then
    echo "Zot registry is not reachable at http://${REGISTRY}" >&2
    exit 1
fi

if ! docker info >/dev/null 2>&1; then
    echo "Docker is not available" >&2
    exit 1
fi

if ! docker info 2>/dev/null | grep -q "${REGISTRY}"; then
    echo "Docker does not list ${REGISTRY} as an insecure registry." >&2
    echo "This Zot instance is plain HTTP, so add it to the daemon config:" >&2
    echo '  {"insecure-registries":["192.168.0.9:5000"]}' >&2
    echo "Rootless Docker: ~/.config/docker/daemon.json" >&2
    echo "Then restart Docker and retry." >&2
    exit 1
fi

host_platform="linux/$(uname -m | sed 's/x86_64/amd64/;s/aarch64/arm64/')"
if [[ "${PLATFORM}" != "${host_platform}" ]]; then
    if ! docker run --rm --platform "${PLATFORM}" alpine:3.23 uname -m >/dev/null 2>&1; then
        echo "Cannot run ${PLATFORM} containers on this ${host_platform} host." >&2
        if [[ -e /proc/sys/fs/binfmt_misc/qemu-aarch64 ]]; then
            echo "QEMU is installed, but Docker has not picked it up yet." >&2
            echo "Restart Docker, then retry:" >&2
            echo "  systemctl --user restart docker" >&2
        else
            echo "exec format error means QEMU user-mode emulation is missing." >&2
            echo "Install it once with:" >&2
            echo "  sudo apt-get install -y qemu-user-binfmt binfmt-support" >&2
        fi
        echo "Then retry: make build" >&2
        exit 1
    fi
fi

BASE_VERSION="$(base_version)"
if [[ -n "${TAG:-}" ]]; then
    VERSION="${TAG}"
else
    VERSION="$(next_version "${BASE_VERSION}")"
fi

GIT_SHA="$(git rev-parse --short HEAD 2>/dev/null || true)"
if [[ -n "${GIT_SHA}" ]] && ! git diff --quiet --ignore-submodules HEAD 2>/dev/null; then
    GIT_SHA="${GIT_SHA}-dirty"
fi

tags=(-t "${IMAGE}:${VERSION}" -t "${IMAGE}:latest")
if [[ -n "${GIT_SHA}" && "${GIT_SHA}" != "${VERSION}" ]]; then
    tags+=(-t "${IMAGE}:${GIT_SHA}")
fi

echo "Building ${IMAGE}:${VERSION} for ${PLATFORM}"
docker buildx build \
    --platform "${PLATFORM}" \
    "${tags[@]}" \
    --push \
    .

echo "Pushed ${IMAGE}:${VERSION}"
echo "Pushed ${IMAGE}:latest"
if [[ -n "${GIT_SHA}" && "${GIT_SHA}" != "${VERSION}" ]]; then
    echo "Pushed ${IMAGE}:${GIT_SHA}"
fi
