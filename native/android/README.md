# Notificações Android

O arquivo `google-services.json` é a configuração pública do aplicativo Android, não uma chave privada de conta de serviço. O envio continua usando a conexão Firebase existente.

A automação do GitHub gera o projeto Android, sincroniza o plugin e copia esta configuração antes do Gradle compilar. O modelo do Capacitor já inclui e aplica Google Services; a preparação confere isso e recusa outra identidade.

Para desenvolvimento local, atualize o projeto a partir do repositório conectado, execute `npx cap sync` e copie esta configuração para `android/app/google-services.json`. Para distribuição use a automação documentada: ela também aplica assinatura, ícones e a abertura inicial do App.

A permissão é solicitada pelo botão de ativação. O token é salvo com a sessão autenticada; ao reabrir o App ele é renovado quando a pessoa já ativou as notificações. Sair da conta desvincula o aparelho. O toque em ofertas abre o site oficial, mantendo código e atribuição.

A primeira compilação assinada e os testes em Android (receber fechado, tocar, entrar, negar/permitir, desativar e sair) ainda são necessários. iOS requer configuração e integração próprias; este arquivo não habilita notificações Apple.