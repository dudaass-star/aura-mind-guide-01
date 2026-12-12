import { useEffect, useState } from "react";
import { Bell, BellOff, ExternalLink, Loader2, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { disablePushNotifications, enablePushNotifications, getPushPermission, isIosPushInstallRequired, refreshNativePushPermission, type PushActivationResult } from "@/lib/push-notifications";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { isNativeApp } from "@/lib/native-platform";
import { supabasePortal } from "@/integrations/supabase/portal-client";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onInstallNeeded: () => void;
};

const messages: Record<Exclude<PushActivationResult["status"], "registered">, string> = {
  "not-configured": "As notificações ainda não estão disponíveis. Tente novamente mais tarde.",
  unsupported: "Este navegador não aceita notificações. Abra o Olá Aura no Safari ou Chrome atualizado.",
  "open-in-new-tab": "Abra o Olá Aura em uma aba própria ou pelo aplicativo instalado para ativar.",
  denied: "A permissão está bloqueada. Abra as configurações deste site no navegador e permita notificações.",
  "install-first": "No iPhone, primeiro adicione o Olá Aura à Tela de Início. Depois, abra pelo ícone e volte aqui.",
  error: "Não foi possível ativar agora. Aguarde um instante e tente novamente.",
};

export function PushNotificationsDialog({ open, onOpenChange, onInstallNeeded }: Props) {
  const [promotional, setPromotional] = useState(true);
  const [preferenceBusy, setPreferenceBusy] = useState(false);
  const [preferenceError, setPreferenceError] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PushActivationResult | null>(null);
  const [, refresh] = useState(0);
  const permission = typeof window === "undefined" ? "unsupported" : getPushPermission();
  const enabled = permission === "granted" && localStorage.getItem("aura-push-enabled") === "true";

  useEffect(() => {
    if (open) {
      setResult(null);
      setPreferenceBusy(true); setPreferenceError('');
      void supabasePortal.functions.invoke('register-push-device', { body: { action: 'promotional_preference' } }).then(({data,error}) => {
        if (error || typeof data?.enabled !== 'boolean') setPreferenceError('Não foi possível carregar sua preferência. Tente novamente.');
        else setPromotional(data.enabled);
      }).catch(() => setPreferenceError('Não foi possível carregar sua preferência.')).finally(() => setPreferenceBusy(false));
      void refreshNativePushPermission().then(() => refresh((value) => value + 1)).catch(() => {});
      void supabasePortal.functions.invoke("register-push-device", { body: { action: "event", eventType: "invite_shown" } });
    }
  }, [open]);

  const activate = async () => {
    if (window.top !== window.self) {
      window.open(window.location.href, "_blank", "noopener,noreferrer");
      return;
    }
    setLoading(true);
    void supabasePortal.functions.invoke("register-push-device", { body: { action: "event", eventType: "activation_started" } });
    const next = await enablePushNotifications();
    setResult(next);
    setLoading(false);
  };

  const disable = async () => {
    setLoading(true);
    try {
      await disablePushNotifications();
      onOpenChange(false);
    } catch { setResult({ status: "error" }); }
    finally { setLoading(false); }
  };

  const status = result?.status;
  const embeddedPreview = typeof window !== "undefined" && window.top !== window.self;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-sm rounded-lg border-border bg-background p-6 shadow-card">
        <DialogHeader className="text-left">
          <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary">
            {enabled ? <Bell className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
          </span>
          <DialogTitle className="font-display text-2xl text-foreground">
            {enabled ? "Notificações ativadas" : "Não perca o que importa"}
          </DialogTitle>
          <DialogDescription className="pt-1 font-body leading-relaxed">
            {enabled
              ? "Este aparelho pode avisar sobre respostas, sessões e jornadas da AURA."
              : "Ative para receber respostas da AURA e lembretes importantes, mesmo com o aplicativo fechado."}
          </DialogDescription>
        </DialogHeader>

        {status && status !== "registered" && (
          <div className="rounded-lg border border-border bg-secondary/60 p-3 text-sm leading-relaxed text-foreground" role="status">
            {status === "denied" && isNativeApp() ? "A permissão está bloqueada. Nas configurações do celular, abra Olá Aura e permita notificações." : messages[status]}
          </div>
        )}
        {status === "registered" && (
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-foreground" role="status">
            Pronto. A AURA poderá avisar você neste aparelho.
          </div>
        )}

        <div className="space-y-2 border-y border-border py-4">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="promotional-push">Ofertas e novidades</Label>
            <Switch id="promotional-push" checked={promotional} disabled={preferenceBusy || !!preferenceError} onCheckedChange={async (enabled) => {
              setPreferenceBusy(true); setPreferenceError('');
              try {
                const {data,error} = await supabasePortal.functions.invoke('register-push-device',{body:{action:'promotional_preference',enabled}});
                if (error || data?.enabled !== enabled) throw new Error();
                setPromotional(enabled);
              } catch { setPreferenceError('Não foi possível guardar sua escolha. Feche e tente novamente.'); }
              finally { setPreferenceBusy(false); }
            }} />
          </div>
          <p className="text-xs text-muted-foreground">Convites de volta, plano anual e novidades por notificação. Não altera seus avisos de serviço nem mensagens de pagamento.</p>
          {preferenceError && <p role="alert" className="text-sm text-destructive">{preferenceError}</p>}
        </div>
        <div className="mt-2 space-y-2">
          {!enabled && status !== "registered" && (
            <Button type="button" className="h-11 w-full font-body" onClick={() => void activate()} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : embeddedPreview ? <ExternalLink className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
              {embeddedPreview ? "Abrir e ativar" : "Ativar notificações"}
            </Button>
          )}
          {status === "install-first" && isIosPushInstallRequired() && (
            <Button type="button" variant="outline" className="h-11 w-full font-body" onClick={onInstallNeeded}>
              <ExternalLink className="h-4 w-4" /> Ver como instalar
            </Button>
          )}
          {status === "denied" && (
            <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground"><Settings className="mt-0.5 h-3.5 w-3.5 shrink-0" />Depois de permitir nas configurações, volte e toque em ativar novamente.</p>
          )}
          {enabled && (
            <Button type="button" variant="ghost" className="h-10 w-full font-body text-muted-foreground" onClick={() => void disable()} disabled={loading}>
              Desativar neste aparelho
            </Button>
          )}
          <Button type="button" variant="ghost" className="h-10 w-full font-body text-muted-foreground" onClick={() => onOpenChange(false)}>
            {status === "registered" || enabled ? "Concluir" : "Agora não"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
