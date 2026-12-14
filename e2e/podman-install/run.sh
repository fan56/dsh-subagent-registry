#!/usr/bin/env bash
# Podman install-integration suite for the #2 packaging class (registry#2
# and the three sibling fixes) plus dcp#1's schema default semantics.
#
# Why this exists: every gate these fixes shipped through (npm-ci unit
# chains, tarball installs on the host, boot smokes) missed the original
# breakage because none of them combined [published tarball] x [npm-class
# client with lifecycle scripts] x [real dsh host] in one place. This suite
# is exactly that intersection, in a container.
#
# Coverage: the five plugins listed in entry.sh (at their LIVE @latest, with
# fix-version floors). Not covered: dsh-feishu / dsh-web-search-anysearch
# surfaces (other repos), live-session materialization observability.
#
# Run from the repo root on the macOS host (podman machine must be up):
#   e2e/podman-install/run.sh
# The weekly scheduled workflow (.github/workflows/e2e-install.yml) runs the
# same assertions bare on ubuntu-24.04 (no podman needed on Linux).
set -euo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"
REPO_ROOT="$(cd "$DIR/../.." && pwd)"
IMAGE="localhost/dsh-podman-install:latest"
REGISTRY="https://registry.npmjs.org"

# The supported dsh host is an explicit constant, NOT floated across
# dist-tags (policy 2026-12-12: rolling is retired). BUMP RULE: raising
# this version must land in the SAME PR that adapts the source to the new
# host closure (matches e2e-install.yml).
DSH_VERSION='0.3.0-rc.1'
echo "==> host dsh for the image: ${DSH_VERSION}"

echo "==> building the image"
podman build -f "$DIR/Containerfile" -t "$IMAGE" --build-arg "DSH_VERSION=$DSH_VERSION" "$DIR"

echo "==> running the install-integration suite"
# --replace: a hard-killed earlier run leaves the name behind and would fail
# the next run on a name conflict. No volume on /work — fresh probes per run.
podman run --rm --replace --name dsh-podman-install \
  -v "$DIR:/e2e:ro" \
  "$IMAGE"

echo "==> podman install-integration finished OK"
