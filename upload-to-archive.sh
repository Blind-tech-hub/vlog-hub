#!/bin/sh
# Upload every mp4 in videos/ to one Internet Archive item.
# Needs IA keys in the vault, written out first with:
#   tools vault write-file --key password --name 'Internet Archive access key' ...
# Pass the two key files as $1 (access) and $2 (secret).
set -e
ACCESS=$(cat "$1" | tr -d '\n')
SECRET=$(cat "$2" | tr -d '\n')
ITEM="${3:-blind-tech-hub-ignoring-mom-24hrs}"
TITLE="${4:-Ignoring Mom 24hrs - Blind Tech Hub}"
DESC="${5:-Family challenge vlog series from Blind Tech Hub.}"

SIZE=$(du -sb videos | cut -f1)
for f in videos/*.mp4; do
  name=$(basename "$f")
  echo "uploading $name ($(stat -c%s "$f") bytes)"
  curl -sS --location --fail-with-body \
    --header "authorization: LOW ${ACCESS}:${SECRET}" \
    --header 'x-amz-auto-make-bucket: 1' \
    --header "x-archive-size-hint: ${SIZE}" \
    --header 'x-archive-meta01-collection: opensource_movies' \
    --header 'x-archive-meta-mediatype: movies' \
    --header "x-archive-meta-title: ${TITLE}" \
    --header 'x-archive-meta-creator: Blind Tech Hub' \
    --header 'x-archive-meta-language: hin' \
    --header "x-archive-meta-description: ${DESC}" \
    --upload-file "$f" \
    "https://s3.us.archive.org/${ITEM}/${name}" || { echo "FAILED $name"; exit 1; }
done
echo "== item metadata =="
curl -sS "https://archive.org/metadata/${ITEM}" | jq -c '{identifier:.metadata.identifier,title:.metadata.title,files:[.files[]?|{name,size}]}'
