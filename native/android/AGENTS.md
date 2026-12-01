# Native notifications

- Android push uses the Capacitor plugin and the existing authenticated device endpoint; browser push stays independent and APNs tokens must not be registered as FCM tokens.
- Notification taps accept only official-site destinations; recovery keeps its capability code and opens externally so native billing restrictions remain intact.