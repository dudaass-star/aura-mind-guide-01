# Android no GitHub

A automação gera um AAB assinado para envio manual ao Google Play. Não publica nem altera o site. Usa arquivos locais compilados, nunca a prévia. A primeira execução e o teste em aparelho ainda estão pendentes.

## Assinatura — uma única vez

Abra o repositório conectado em **Code → Codespaces → Create codespace**. O serviço pode consumir sua franquia ou gerar cobranças: encerre-o ao terminar. No terminal:

```bash
sudo apt-get update && sudo apt-get install -y openjdk-21-jdk
bash scripts/android-signing-setup.sh
```

A senha é digitada em campo oculto. O script gera a chave e configura os quatro segredos ANDROID em **Settings → Secrets and variables → Actions → Secrets**. Se o token do Codespaces não permitir gerenciar segredos, entre com `gh auth login` usando uma conta administradora. Nunca compartilhe tokens ou senhas no chat.

Baixe `upload-key.enc` e `upload-certificate.pem` da pasta `~/ola-aura-signing-backup` usando **File → Open Folder** no Codespaces e o explorador de arquivos. A chave está criptografada; guarde sua senha separadamente em um gerenciador de senhas. Nunca gere uma chave nova para cada versão. Se houver falha parcial ao salvar segredos, preserve o backup e restaure os segredos faltantes a partir da mesma chave, sem repetir a geração.

## Configuração pública

Em **Settings → Secrets and variables → Actions → Variables**, cadastre `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` e `VITE_SUPABASE_PROJECT_ID` com os valores públicos atuais da configuração do aplicativo. Consulte-os pelo Codespaces, sem compartilhar o arquivo de configuração. Não use chave administrativa nem senha do banco. A geração interrompe quando faltam os dois parâmetros de conexão obrigatórios.

## Gerar

Abra **Actions → Android — gerar arquivo para Google Play → Run workflow**. Na primeira versão, código `1` e nome `1.0.0`. Depois use sempre um código maior que todos os enviados ao Google Play. A automação valida o formato, mas não consulta o histórico do Console.

Quando finalizar com sucesso, baixe o ZIP em **Artifacts** na execução. Extraia `app-release.aab` e envie primeiro para **Teste interno**. O download fica disponível por sete dias. A chave temporária é apagada e não integra o download.

## Validações pendentes

O fluxo usa Java 21 e Android SDK 36 e cria o projeto Android no executor. A entrada abre diretamente o App. O ícone vem do arquivo existente aprovado; suas máscaras precisam de conferência em aparelho.

Antes de produção: validar entrada, Google, código por e-mail, conversa, gravação/reprodução, teclado e navegação em Android real. OAuth, notificações, cobrança e exclusão de conta exigem validação própria da versão nativa. Compilar não garante aprovação nem confirma as declarações já preenchidas na loja.

Referência: [Aplicativos móveis e Capacitor](https://docs.lovable.dev/features/publish#can-i-publish-my-project-as-a-native-ios-or-android-app-to-the-app-store-or-play-store).
