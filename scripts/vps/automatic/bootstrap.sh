#!/usr/bin/env bash
set -euo pipefail
umask 077
base=/var/lib/felix-backup/bootstrap
mkdir -p "$base"
cd "$base"
work=$(mktemp -d "$base/.make.XXXXXX")
trap 'rm -rf -- "$work"' EXIT
cd "$work"
for pkg in docker.io docker-compose-v2 runc containerd age zstd; do
  version=$(dpkg-query -W -f='${Version}' "$pkg")
  hash=$(apt-cache show "$pkg=$version" | awk '/^SHA256: /{if(!n++)print $2}')
  test "${#hash}" = 64
  file="/var/cache/apt/archives/${pkg}_${version}_amd64.deb"
  if ! test -f "$file"; then
    apt-get download "$pkg=$version" > /dev/null
    file="$work/${pkg}_${version}_amd64.deb"
  fi
  ln -s "$file" "$pkg.deb"
  echo "$hash  $pkg.deb" >> packages.sha256
done
sha256sum -c packages.sha256
id=$(sha256sum packages.sha256 |cut -d' ' -f1)
if ! test -f "$base/$id.tar.age"; then
  tar chf - *.deb packages.sha256 | age -R /etc/felix-backup/recipient -o bundle
  mv bundle "$base/$id.tar.age"
fi
cd "$base"
sha256sum "$id.tar.age" > "$work/bootstrap.lock"
mv "$work/bootstrap.lock" bootstrap.lock
