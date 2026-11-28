#!/usr/bin/env bash
# Executar uma única vez no GitHub Codespaces; nunca enviar a chave ao Git.
set -euo pipefail
command -v gh >/dev/null || { echo 'Abra este projeto no GitHub Codespaces com GitHub CLI.'; exit 1; }
command -v keytool >/dev/null || { echo 'Instale Java 21 antes de continuar.'; exit 1; }
gh auth status >/dev/null 2>&1 || { echo 'Entre com gh auth login.'; exit 1; }
repo=$(gh repo view --json nameWithOwner --jq .nameWithOwner)
backup="$HOME/ola-aura-signing-backup"
test ! -e "$backup/upload-key.enc" || { echo 'Já existe um backup: preserve a mesma chave.'; exit 1; }
# Falhas de permissão devem interromper antes de criar uma chave.
existing=$(gh secret list --repo "$repo")
if printf '%s' "$existing" | grep -q '^ANDROID_KEYSTORE_BASE64'; then
  echo 'A assinatura já existe no GitHub. Não a substitua.'
  exit 1
fi
umask 077
temp=$(mktemp -d)
trap 'rm -rf "$temp"; unset SIGNING_PASSWORD' EXIT
read -r -s -p 'Defina uma senha forte para assinatura e backup (mínimo 16 caracteres): ' SIGNING_PASSWORD
printf '\n'
test "${#SIGNING_PASSWORD}" -ge 16 || { echo 'Senha muito curta.'; exit 1; }
export SIGNING_PASSWORD
keytool -genkeypair -keystore "$temp/upload.jks" -storepass:env SIGNING_PASSWORD -keypass:env SIGNING_PASSWORD -alias upload -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Ola Aura, C=BR' >/dev/null 2>&1
mkdir -p "$backup"
openssl enc -aes-256-cbc -salt -pbkdf2 -iter 200000 -in "$temp/upload.jks" -out "$backup/upload-key.enc" -pass env:SIGNING_PASSWORD
keytool -exportcert -rfc -keystore "$temp/upload.jks" -storepass:env SIGNING_PASSWORD -alias upload -file "$backup/upload-certificate.pem" >/dev/null 2>&1
base64 -w 0 "$temp/upload.jks" | gh secret set ANDROID_KEYSTORE_BASE64 --repo "$repo"
printf '%s' "$SIGNING_PASSWORD" | gh secret set ANDROID_KEYSTORE_PASSWORD --repo "$repo"
printf '%s' "$SIGNING_PASSWORD" | gh secret set ANDROID_KEY_PASSWORD --repo "$repo"
printf 'upload' | gh secret set ANDROID_KEY_ALIAS --repo "$repo"
echo 'Assinatura salva. Baixe os dois arquivos em ~/ola-aura-signing-backup e guarde a senha separadamente.'
